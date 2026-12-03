alter table public.profiles add column email text not null default '';
update public.profiles p set email = u.email from auth.users u where p.id = u.id;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone, terms_accepted_at, terms_version)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then now() else null end,
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then new.raw_user_meta_data ->> 'terms_version' else null end
  );
  return new;
end;
$$;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;

create trigger auth_user_email_sync
after update of email on auth.users
for each row execute procedure public.sync_profile_email();

revoke update on public.profiles from authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

create or replace function public.admin_update_profile(
  p_profile_id uuid,
  p_role public.account_role,
  p_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Action réservée à l’administration';
  end if;
  if p_profile_id is null or p_role is null or p_active is null then
    raise exception 'Informations de compte invalides';
  end if;
  if p_profile_id = (select auth.uid()) and (p_role <> 'admin' or not p_active) then
    raise exception 'Vous ne pouvez pas désactiver ou rétrograder votre propre compte administrateur';
  end if;

  update public.profiles set role = p_role, active = p_active where id = p_profile_id;
  if not found then
    raise exception 'Compte introuvable';
  end if;
end;
$$;

revoke all on function public.admin_update_profile(uuid, public.account_role, boolean) from public, anon;
grant execute on function public.admin_update_profile(uuid, public.account_role, boolean) to authenticated;

alter table public.products
  add constraint products_currency_supported check (currency in ('CDF', 'USD'));

alter table public.orders
  add column currency text not null default 'CDF',
  add constraint orders_currency_supported check (currency in ('CDF', 'USD'));

alter table public.ledger_entries
  add column currency text not null default 'CDF',
  add constraint ledger_entries_currency_supported check (currency in ('CDF', 'USD'));

delete from public.categories category
where category.shop_id is null
  and category.name in ('Mode', 'Électronique', 'Accessoires', 'Chaussures', 'Beauté', 'Maison')
  and not exists (
    select 1 from public.products product where product.category_id = category.id
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'market-media',
  'market-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can view marketplace media"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'market-media');

create policy "Users upload media to their own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'market-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
);

create policy "Users update media in their own folder"
on storage.objects for update
to authenticated
using (
  bucket_id = 'market-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
)
with check (
  bucket_id = 'market-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
);

create policy "Users delete media in their own folder"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'market-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
);

create or replace function public.record_completed_order_as_income()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed' and old.status is distinct from new.status then
    insert into public.ledger_entries (
      shop_id, product_id, created_by, client_entry_id, kind, label,
      quantity, unit_price, currency, occurred_on, notes
    ) values (
      new.shop_id, null, coalesce((select auth.uid()), new.customer_id), new.id,
      'income', 'Vente ' || new.reference, 1, new.total, new.currency, current_date,
      'Généré automatiquement à la clôture de la commande.'
    )
    on conflict (shop_id, client_entry_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.submit_shop_order(
  p_shop_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_method text,
  p_delivery_address text,
  p_comment text,
  p_client_request_id uuid,
  p_items jsonb
)
returns table (order_id uuid, order_reference text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  item record;
  saved_order public.orders%rowtype;
  current_product public.products%rowtype;
  computed_total numeric(12, 2) := 0;
  computed_currency text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentification requise';
  end if;
  if p_delivery_method not in ('home', 'pickup')
    or (p_delivery_method = 'home' and length(trim(coalesce(p_delivery_address, ''))) = 0)
    or length(trim(coalesce(p_customer_name, ''))) = 0
    or length(trim(coalesce(p_customer_phone, ''))) = 0 then
    raise exception 'Informations de commande invalides';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Le panier est vide';
  end if;
  if p_client_request_id is null then
    raise exception 'Référence de demande requise';
  end if;

  perform pg_advisory_xact_lock(hashtextextended((select auth.uid())::text || p_client_request_id::text, 0));
  select * into saved_order from public.orders
  where customer_id = (select auth.uid()) and client_request_id = p_client_request_id;
  if found then
    if saved_order.shop_id <> p_shop_id then
      raise exception 'Cette référence appartient à une autre boutique';
    end if;
    return query select saved_order.id, saved_order.reference;
    return;
  end if;

  if not (select public.shop_can_sell(p_shop_id)) then
    raise exception 'Cette boutique ne peut pas recevoir de commandes actuellement';
  end if;

  for item in
    select parsed.product_id, sum(parsed.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as parsed(product_id uuid, quantity integer)
    group by parsed.product_id
    order by parsed.product_id
  loop
    if item.quantity <= 0 then
      raise exception 'Quantité invalide';
    end if;
    select * into current_product
    from public.products p
    where p.id = item.product_id
      and p.shop_id = p_shop_id
      and p.available
    for update;
    if not found or current_product.stock < item.quantity then
      raise exception 'Un produit est indisponible ou en quantité insuffisante';
    end if;
    if computed_currency is null then
      computed_currency := current_product.currency;
    elsif computed_currency is distinct from current_product.currency then
      raise exception 'Une commande ne peut pas mélanger CDF et USD';
    end if;
    computed_total := computed_total + current_product.price * item.quantity;
  end loop;

  insert into public.orders (
    customer_id, shop_id, customer_name, customer_phone, delivery_method,
    delivery_address, comment, total, currency, client_request_id
  ) values (
    (select auth.uid()), p_shop_id, trim(p_customer_name), trim(p_customer_phone),
    p_delivery_method, coalesce(trim(p_delivery_address), ''), coalesce(trim(p_comment), ''),
    computed_total, coalesce(computed_currency, 'CDF'), p_client_request_id
  ) returning * into saved_order;

  for item in
    select parsed.product_id, sum(parsed.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as parsed(product_id uuid, quantity integer)
    group by parsed.product_id
    order by parsed.product_id
  loop
    select * into current_product from public.products where id = item.product_id for update;
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
    values (
      saved_order.id, current_product.id, current_product.name, item.quantity,
      current_product.price, current_product.price * item.quantity
    );
    update public.products set stock = stock - item.quantity where id = current_product.id;
  end loop;

  return query select saved_order.id, saved_order.reference;
end;
$$;
