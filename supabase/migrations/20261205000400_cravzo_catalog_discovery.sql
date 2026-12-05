begin;

alter table public.restaurants
  add column is_pure_veg boolean,
  add column is_open boolean,
  add column price_for_two_paise integer check (price_for_two_paise between 0 and 10000000),
  add column offer_text text check (char_length(btrim(offer_text)) between 1 and 120);

alter table public.menu_items add column is_vegetarian boolean;

alter table public.categories
  add column image_path text check (image_path ~ '^/food/[a-z0-9-]+[.]webp$');

-- Keep the Phase 3 seed contract intact. Fill only missing discovery metadata.
create function public.seed_demo_discovery(catalog jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform public.seed_demo_catalog(catalog);

  update public.restaurants as r set
    is_pure_veg = coalesce(r.is_pure_veg, x.is_pure_veg),
    is_open = coalesce(r.is_open, x.is_open),
    price_for_two_paise = coalesce(r.price_for_two_paise, x.price_for_two_paise),
    offer_text = case when r.is_pure_veg is null and r.is_open is null and r.price_for_two_paise is null
      then coalesce(r.offer_text, x.offer_text) else r.offer_text end
  from jsonb_to_recordset(catalog -> 'restaurants') as x(
    id uuid, slug text, is_pure_veg boolean, is_open boolean, price_for_two_paise integer, offer_text text
  )
  where r.id = x.id and r.slug = x.slug and (
    r.is_pure_veg is null or r.is_open is null or r.price_for_two_paise is null
  );

  update public.menu_items as m set is_vegetarian = x.is_vegetarian
  from jsonb_to_recordset(catalog -> 'menu_items') as x(
    id uuid, restaurant_id uuid, slug text, is_vegetarian boolean
  )
  where m.id = x.id and m.restaurant_id = x.restaurant_id and m.slug = x.slug
    and m.is_vegetarian is null and x.is_vegetarian is not null;

  update public.categories as c set image_path = x.image_path
  from jsonb_to_recordset(catalog -> 'categories') as x(id uuid, slug text, image_path text)
  where c.id = x.id and c.slug = x.slug and c.image_path is null and x.image_path is not null;
end;
$$;

revoke all on function public.seed_demo_discovery(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.seed_demo_discovery(jsonb) to service_role;

commit;
