begin;

-- One transaction for all catalog rows. The caller receives no private records.
create function public.seed_demo_catalog(catalog jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.delivery_zones (id, slug, name)
  select id, slug, name
  from jsonb_to_recordset(catalog -> 'zones') as x(id uuid, slug text, name text)
  on conflict (id) do nothing;

  insert into public.categories (id, slug, name, sort_order)
  select id, slug, name, sort_order
  from jsonb_to_recordset(catalog -> 'categories') as x(id uuid, slug text, name text, sort_order smallint)
  on conflict (id) do nothing;

  insert into public.restaurants (id, slug, name, description, cuisine, locality, rating, eta_minutes, image_path)
  select id, slug, name, description, cuisine, locality, rating, eta_minutes, image_path
  from jsonb_to_recordset(catalog -> 'restaurants') as x(
    id uuid, slug text, name text, description text, cuisine text, locality text,
    rating numeric(2,1), eta_minutes smallint, image_path text
  )
  on conflict (id) do nothing;

  insert into public.restaurant_delivery_zones (restaurant_id, zone_id)
  select restaurant_id, zone_id
  from jsonb_to_recordset(catalog -> 'restaurant_zones') as x(restaurant_id uuid, zone_id uuid)
  on conflict (restaurant_id, zone_id) do nothing;

  insert into public.menu_items (
    id, restaurant_id, category_id, slug, name, description, price_paise, image_path, is_available
  )
  select id, restaurant_id, category_id, slug, name, description, price_paise, image_path, is_available
  from jsonb_to_recordset(catalog -> 'menu_items') as x(
    id uuid, restaurant_id uuid, category_id uuid, slug text, name text, description text,
    price_paise integer, image_path text, is_available boolean
  )
  on conflict (id) do nothing;

  insert into public.pricing_rules (id, code, name, amount_paise)
  select id, code, name, amount_paise
  from jsonb_to_recordset(catalog -> 'pricing_rules') as x(id uuid, code text, name text, amount_paise integer)
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.seed_demo_catalog(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.seed_demo_catalog(jsonb) to service_role;
commit;
