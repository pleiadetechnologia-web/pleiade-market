create extension if not exists pgcrypto;

create type public.account_role as enum ('customer', 'merchant', 'admin');
create type public.shop_status as enum ('pending', 'active', 'suspended');
create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled');
create type public.ledger_kind as enum ('purchase', 'expense', 'income', 'depreciation', 'discount');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text,
  role public.account_role not null default 'customer',
  active boolean not null default true,
  terms_accepted_at timestamptz,
  terms_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  logo_url text,
  status public.shop_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_private (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  owner_id uuid not null unique references public.profiles (id) on delete restrict,
  owner_name text not null,
  phone text not null,
  email text,
  address text not null default '',
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  subscription_until timestamptz,
  monthly_fee_fc integer not null default 10000 check (monthly_fee_fc > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops (id) on delete cascade,
  name text not null unique,
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.categories (name) values
  ('Mode'), ('Électronique'), ('Accessoires'), ('Chaussures'), ('Beauté'), ('Maison')
on conflict (name) do nothing;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'CDF',
  photos text[] not null default '{}',
  video_url text,
  stock integer not null default 0 check (stock >= 0),
  available boolean not null default true,
  is_new boolean not null default false,
  discount_percent numeric(5, 2) not null default 0 check (discount_percent between 0 and 100),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index products_shop_name_unique on public.products (shop_id, lower(name));
create index products_public_catalogue on public.products (available, published_at desc);
create index products_shop_id on public.products (shop_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('PL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  customer_id uuid not null references public.profiles (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  customer_name text not null,
  customer_phone text not null,
  delivery_method text not null check (delivery_method in ('home', 'pickup')),
  delivery_address text not null default '',
  comment text not null default '',
  status public.order_status not null default 'pending',
  total numeric(12, 2) not null check (total >= 0),
  client_request_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, client_request_id),
  check (delivery_method <> 'home' or length(trim(delivery_address)) > 0)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  subtotal numeric(12, 2) not null check (subtotal >= 0)
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid references public.products (id),
  created_by uuid not null references public.profiles (id) on delete restrict,
  client_entry_id uuid not null,
  kind public.ledger_kind not null,
  label text not null,
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  amount numeric(12, 2) generated always as (round(quantity * unit_price, 2)) stored,
  occurred_on date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, client_entry_id)
);

create index ledger_shop_date on public.ledger_entries (shop_id, occurred_on desc);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_normalized text generated always as (lower(trim(email))) stored unique,
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  shop_id uuid references public.shops (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and active
  );
$$;

create or replace function public.record_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  old_data jsonb;
  target_id text;
  target_shop uuid;
  changed_fields text[];
begin
  row_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if tg_op = 'INSERT' then
    changed_fields := array(select object_key from jsonb_object_keys(row_data) as keys(object_key));
  else
    old_data := to_jsonb(old);
    select array_agg(current_row.key order by current_row.key)
    into changed_fields
    from jsonb_each(row_data) as current_row
    where row_data -> current_row.key is distinct from old_data -> current_row.key;
  end if;
  target_id := coalesce(row_data ->> 'id', row_data ->> 'shop_id');
  target_shop := case
    when tg_table_name = 'shops' then nullif(target_id, '')::uuid
    when tg_table_name = 'order_items' then (
      select order_row.shop_id from public.orders order_row
      where order_row.id = nullif(row_data ->> 'order_id', '')::uuid
    )
    else nullif(row_data ->> 'shop_id', '')::uuid
  end;
  insert into public.audit_events (actor_id, shop_id, action, entity, entity_id, details)
  values (
    (select auth.uid()), target_shop, lower(tg_op), tg_table_name, target_id,
    jsonb_build_object(
      'changed_fields', coalesce(to_jsonb(changed_fields), '[]'::jsonb),
      'status', row_data -> 'status'
    )
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.apply_ledger_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  stock_change boolean := tg_op <> 'UPDATE';
begin
  if tg_op = 'UPDATE' then
    stock_change :=
      old.shop_id is distinct from new.shop_id
      or old.product_id is distinct from new.product_id
      or old.kind is distinct from new.kind
      or old.quantity is distinct from new.quantity;
  end if;

  if stock_change then
    if tg_op in ('UPDATE', 'DELETE') then
      if old.kind = 'purchase' and old.product_id is not null then
        if old.quantity <> trunc(old.quantity) then
          raise exception 'Un achat lié au stock doit avoir une quantité entière';
        end if;
        update public.products
        set stock = stock - old.quantity::integer
        where id = old.product_id and shop_id = old.shop_id and stock >= old.quantity::integer;
        if not found then
          raise exception 'Stock insuffisant pour annuler ou modifier cet achat';
        end if;
      end if;
    end if;

    if tg_op <> 'DELETE' then
      if new.kind = 'purchase' and new.product_id is not null then
        if new.quantity <> trunc(new.quantity) then
          raise exception 'Un achat lié au stock doit avoir une quantité entière';
        end if;
        update public.products
        set stock = stock + new.quantity::integer
        where id = new.product_id and shop_id = new.shop_id;
        if not found then
          raise exception 'Le produit sélectionné ne fait pas partie de cette boutique';
        end if;
      end if;
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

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
      quantity, unit_price, occurred_on, notes
    ) values (
      new.shop_id, null, coalesce((select auth.uid()), new.customer_id), new.id,
      'income', 'Vente ' || new.reference, 1, new.total, current_date,
      'Généré automatiquement à la clôture de la commande.'
    )
    on conflict (shop_id, client_entry_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.owns_shop(target_shop uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shop_private
    where shop_id = target_shop and owner_id = (select auth.uid())
  );
$$;

create or replace function public.shop_can_sell(target_shop uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shops s
    join public.shop_private sp on sp.shop_id = s.id
    join public.profiles owner_profile on owner_profile.id = sp.owner_id
    where s.id = target_shop
      and s.status = 'active'
      and owner_profile.active
      and (sp.trial_ends_at > now() or sp.subscription_until > now())
  );
$$;

create or replace function public.current_profile_role()
returns public.account_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid()) and active;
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
    computed_total := computed_total + current_product.price * item.quantity;
  end loop;

  insert into public.orders (
    customer_id, shop_id, customer_name, customer_phone, delivery_method,
    delivery_address, comment, total, client_request_id
  ) values (
    (select auth.uid()), p_shop_id, trim(p_customer_name), trim(p_customer_phone),
    p_delivery_method, coalesce(trim(p_delivery_address), ''), coalesce(trim(p_comment), ''),
    computed_total, p_client_request_id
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

create or replace function public.update_shop_order_status(p_order_id uuid, p_status public.order_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status public.order_status;
  target_shop uuid;
begin
  select status, shop_id into current_status, target_shop
  from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Commande introuvable';
  end if;
  if not (select public.is_admin()) and not (select public.owns_shop(target_shop)) then
    raise exception 'Accès refusé';
  end if;
  if current_status in ('completed', 'cancelled')
    or p_status not in (
      case current_status
        when 'pending' then 'confirmed'::public.order_status
        when 'confirmed' then 'preparing'::public.order_status
        when 'preparing' then 'ready'::public.order_status
        when 'ready' then 'completed'::public.order_status
        else current_status
      end,
      'cancelled'::public.order_status
    ) then
    raise exception 'Transition de statut invalide';
  end if;
  update public.orders set status = p_status where id = p_order_id;
  if p_status = 'cancelled' then
    update public.products p
    set stock = p.stock + items.quantity
    from public.order_items items
    where items.order_id = p_order_id and items.product_id = p.id;
  end if;
end;
$$;

create or replace function public.admin_create_shop(
  p_owner_id uuid,
  p_name text,
  p_owner_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_shop_id uuid;
begin
  if not (select public.is_admin()) then
    raise exception 'Accès réservé à l’administration';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = p_owner_id and role = 'merchant' and active
  ) then
    raise exception 'Le propriétaire doit avoir un compte boutiquier actif';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0
    or length(trim(coalesce(p_owner_name, ''))) = 0
    or length(trim(coalesce(p_phone, ''))) = 0 then
    raise exception 'Nom de boutique, propriétaire et téléphone obligatoires';
  end if;

  insert into public.shops (name, description)
  values (trim(p_name), coalesce(trim(p_description), ''))
  returning id into created_shop_id;
  insert into public.shop_private (shop_id, owner_id, owner_name, phone, email, address)
  values (
    created_shop_id, p_owner_id, trim(p_owner_name), trim(p_phone),
    nullif(trim(coalesce(p_email, '')), ''), coalesce(trim(p_address), '')
  );
  return created_shop_id;
end;
$$;

create or replace function public.admin_set_shop_status(p_shop_id uuid, p_status public.shop_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Accès réservé à l’administration';
  end if;
  update public.shops
  set status = p_status
  where id = p_shop_id;
  if not found then
    raise exception 'Boutique introuvable';
  end if;
  if p_status = 'active' and exists (
    select 1 from public.shop_private where shop_id = p_shop_id and trial_started_at = created_at
  ) then
    update public.shop_private
    set trial_started_at = now(), trial_ends_at = now() + interval '30 days'
    where shop_id = p_shop_id;
  end if;
end;
$$;

create or replace function public.admin_extend_shop_subscription(p_shop_id uuid, p_days integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_end timestamptz;
begin
  if not (select public.is_admin()) then
    raise exception 'Accès réservé à l’administration';
  end if;
  if p_days < 1 or p_days > 366 then
    raise exception 'La durée doit être comprise entre 1 et 366 jours';
  end if;
  update public.shop_private
  set subscription_until = greatest(coalesce(subscription_until, trial_ends_at, now()), now()) + make_interval(days => p_days)
  where shop_id = p_shop_id
  returning subscription_until into new_end;
  if not found then
    raise exception 'Boutique introuvable';
  end if;
  return new_end;
end;
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, terms_accepted_at, terms_version)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then now() else null end,
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then new.raw_user_meta_data ->> 'terms_version' else null end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

create trigger shops_audit after insert or update or delete on public.shops
for each row execute procedure public.record_audit_event();
create trigger shop_private_audit after insert or update or delete on public.shop_private
for each row execute procedure public.record_audit_event();
create trigger profiles_audit after insert or update or delete on public.profiles
for each row execute procedure public.record_audit_event();
create trigger categories_audit after insert or update or delete on public.categories
for each row execute procedure public.record_audit_event();
create trigger products_audit after insert or update or delete on public.products
for each row execute procedure public.record_audit_event();
create trigger orders_audit after insert or update or delete on public.orders
for each row execute procedure public.record_audit_event();
create trigger order_items_audit after insert or update or delete on public.order_items
for each row execute procedure public.record_audit_event();
create trigger ledger_audit after insert or update or delete on public.ledger_entries
for each row execute procedure public.record_audit_event();
create trigger ledger_stock_change before insert or update or delete on public.ledger_entries
for each row execute procedure public.apply_ledger_stock_change();
create trigger order_completion_income after update on public.orders
for each row execute procedure public.record_completed_order_as_income();
create trigger newsletter_audit after insert or update or delete on public.newsletter_subscribers
for each row execute procedure public.record_audit_event();

do $$
declare
  target_table text;
begin
  foreach target_table in array array['profiles', 'shops', 'shop_private', 'products', 'orders', 'ledger_entries'] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute procedure public.touch_updated_at()',
      target_table || '_touch_updated_at',
      target_table
    );
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_private enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.audit_events enable row level security;

create policy "Profiles are visible to their owner and admins"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Users can update their own contact details"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()) and role = (select public.current_profile_role()));

create policy "Admins manage profiles"
on public.profiles for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Public can view active shops"
on public.shops for select to anon, authenticated
using (status = 'active' or (select public.owns_shop(id)) or (select public.is_admin()));

create policy "Shop owners update their public details"
on public.shops for update to authenticated
using ((select public.owns_shop(id)))
with check ((select public.owns_shop(id)));

create policy "Admins manage shops"
on public.shops for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Shop owners and admins read private shop profiles"
on public.shop_private for select to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "Shop owners update their contact details"
on public.shop_private for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Admins manage private shop profiles"
on public.shop_private for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Public can view active categories"
on public.categories for select to anon, authenticated
using (active or (shop_id is not null and (select public.owns_shop(shop_id))) or (select public.is_admin()));

create policy "Admins manage categories"
on public.categories for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Shop owners manage their categories"
on public.categories for all to authenticated
using (shop_id is not null and (select public.owns_shop(shop_id)))
with check (shop_id is not null and (select public.owns_shop(shop_id)));

create policy "Public can view available products from active shops"
on public.products for select to anon, authenticated
using (
  (available and (select public.shop_can_sell(shop_id)))
  or (select public.owns_shop(shop_id))
  or (select public.is_admin())
);

create policy "Shop owners and admins manage products"
on public.products for all to authenticated
using ((select public.owns_shop(shop_id)) or (select public.is_admin()))
with check ((select public.owns_shop(shop_id)) or (select public.is_admin()));

create policy "Customers and relevant shop owners view orders"
on public.orders for select to authenticated
using (
  customer_id = (select auth.uid())
  or (select public.owns_shop(shop_id))
  or (select public.is_admin())
);

create policy "Order items visible to order participants"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        o.customer_id = (select auth.uid())
        or (select public.owns_shop(o.shop_id))
        or (select public.is_admin())
      )
  )
);

create policy "Shops and admins read their ledger"
on public.ledger_entries for select to authenticated
using ((select public.owns_shop(shop_id)) or (select public.is_admin()));

create policy "Shops and admins create ledger entries"
on public.ledger_entries for insert to authenticated
with check (
  created_by = (select auth.uid())
  and ((select public.owns_shop(shop_id)) or (select public.is_admin()))
);

create policy "Shops and admins update ledger entries"
on public.ledger_entries for update to authenticated
using ((select public.owns_shop(shop_id)) or (select public.is_admin()))
with check ((select public.owns_shop(shop_id)) or (select public.is_admin()));

create policy "Shops and admins delete ledger entries"
on public.ledger_entries for delete to authenticated
using ((select public.owns_shop(shop_id)) or (select public.is_admin()));

create policy "Newsletter signup is public"
on public.newsletter_subscribers for insert to anon, authenticated
with check (length(trim(email)) between 5 and 254);

create policy "Admins manage newsletter subscribers"
on public.newsletter_subscribers for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Admins read audit events"
on public.audit_events for select to authenticated
using ((select public.is_admin()));

grant usage on schema public to anon, authenticated;
grant usage on type public.account_role, public.shop_status, public.order_status, public.ledger_kind to anon, authenticated;
grant select on public.shops, public.categories, public.products to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.shops to authenticated;
grant select, insert, update, delete on public.categories, public.products to authenticated;
grant update (name, description, logo_url) on public.shops to authenticated;
grant select on public.shop_private to authenticated;
grant update (owner_name, phone, email, address) on public.shop_private to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant select, insert, update, delete on public.ledger_entries to authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on public.newsletter_subscribers to authenticated;
grant select on public.audit_events to authenticated;
grant execute on function public.is_admin(), public.owns_shop(uuid), public.current_profile_role(), public.shop_can_sell(uuid) to anon, authenticated;
grant execute on function public.submit_shop_order(uuid, text, text, text, text, text, uuid, jsonb) to authenticated;
grant execute on function public.update_shop_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.admin_set_shop_status(uuid, public.shop_status) to authenticated;
grant execute on function public.admin_extend_shop_subscription(uuid, integer) to authenticated;
grant execute on function public.admin_create_shop(uuid, text, text, text, text, text, text) to authenticated;
revoke execute on function public.submit_shop_order(uuid, text, text, text, text, text, uuid, jsonb) from public, anon;
revoke execute on function public.update_shop_order_status(uuid, public.order_status) from public, anon;
revoke execute on function public.admin_set_shop_status(uuid, public.shop_status) from public, anon;
revoke execute on function public.admin_extend_shop_subscription(uuid, integer) from public, anon;
revoke execute on function public.admin_create_shop(uuid, text, text, text, text, text, text) from public, anon;
