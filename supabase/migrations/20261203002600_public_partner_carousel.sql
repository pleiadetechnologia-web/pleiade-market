create or replace function public.list_public_partner_shops()
returns table (
  shop_id uuid,
  shop_name text,
  owner_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name, coalesce(nullif(btrim(p.full_name), ''), sp.owner_name), p.avatar_url
  from public.shops s
  join public.shop_private sp on sp.shop_id = s.id
  join public.profiles p on p.id = sp.owner_id
  where s.status = 'active'::public.shop_status
    and p.active
  order by s.created_at desc, s.name asc;
$$;

revoke all on function public.list_public_partner_shops() from public, anon, authenticated;
grant execute on function public.list_public_partner_shops() to anon, authenticated;

notify pgrst, 'reload schema';
