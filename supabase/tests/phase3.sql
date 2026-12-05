-- Run only on a disposable database that has the Phase 3 demo seed.
-- All test data is rolled back. No Auth or email API is called.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('50000000-0000-4000-8000-000000000001', 'phase3-first@example.invalid', '{"display_name":"Phase Three"}'),
  ('50000000-0000-4000-8000-000000000002', 'phase3-second@example.invalid', '{}');

do $$
begin
  assert (select display_name from public.profiles where id = '50000000-0000-4000-8000-000000000001') = 'Phase Three',
    'New auth users should receive a profile';
  assert (select count(*) from pg_tables where schemaname = 'public' and rowsecurity and tablename in (
    'profiles', 'delivery_zones', 'restaurants', 'restaurant_delivery_zones', 'categories', 'menu_items',
    'addresses', 'pricing_rules', 'payment_sessions', 'orders', 'order_items', 'order_events'
  )) = 12, 'All application tables should use RLS';
end;
$$;

update public.restaurants set is_active = false where slug = 'urban-slice';
set local role anon;
do $$
begin
  assert (select count(*) from public.restaurants) >= 7;
  assert not exists (select 1 from public.restaurants where slug = 'urban-slice');
  assert not exists (select 1 from public.menu_items where slug = 'basil-margherita');
  begin
    perform id from public.addresses;
    raise exception 'Anonymous callers could read addresses';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.seed_demo_catalog('{}'::jsonb);
    raise exception 'Anonymous callers could seed the catalog';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into public.addresses (zone_id, label, line1, postal_code)
select id, 'Fictional home', '42 Mock Address Lane', '575001' from public.delivery_zones where slug = 'bejai';
do $$
begin
  assert (select count(*) from public.profiles) = 1, 'A user should only see their own profile';
  assert (select count(*) from public.addresses) = 1, 'Owner should see the saved address';
  begin
    insert into public.addresses (user_id, zone_id, label, line1, postal_code)
    select '50000000-0000-4000-8000-000000000002', id, 'Other', '42 Fake Lane', '575001'
      from public.delivery_zones where slug = 'bejai';
    raise exception 'Address ownership was writable';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role service_role;
do $$
begin
  begin
    insert into public.payment_sessions (user_id, restaurant_id, zone_id, idempotency_key,
      address_snapshot, items_snapshot, subtotal_paise, delivery_fee_paise)
    select '50000000-0000-4000-8000-000000000001', r.id, z.id, 'phase3_unsupported',
      '{"label":"Fictional home"}', '[{"quantity":1}]', 28900, 3500
    from public.restaurants r cross join public.delivery_zones z
    where r.slug = 'spice-junction' and z.slug = 'surathkal';
    raise exception 'A payment session accepted an unsupported zone';
  exception when foreign_key_violation then null;
  end;
end;
$$;

insert into public.payment_sessions (id, user_id, restaurant_id, zone_id, idempotency_key,
  address_snapshot, items_snapshot, subtotal_paise, delivery_fee_paise)
select '50100000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
  r.id, z.id, 'phase3_test_1', '{"label":"Fictional home"}', '[{"quantity":1}]', 28900, 3500
from public.restaurants r cross join public.delivery_zones z
where r.slug = 'spice-junction' and z.slug = 'bejai';

do $$
begin
  begin
    insert into public.orders (user_id, restaurant_id, zone_id, payment_session_id,
      restaurant_name, zone_name, address_snapshot, subtotal_paise, delivery_fee_paise)
    select user_id, restaurant_id, zone_id, id, 'Spice Junction', 'Bejai',
      address_snapshot, subtotal_paise, delivery_fee_paise
    from public.payment_sessions where id = '50100000-0000-4000-8000-000000000001';
    raise exception 'A pending payment was accepted';
  exception when check_violation then null;
  end;
end;
$$;

update public.payment_sessions set payment_status = 'approved' where id = '50100000-0000-4000-8000-000000000001';
insert into public.orders (id, user_id, restaurant_id, zone_id, payment_session_id,
  restaurant_name, zone_name, address_snapshot, subtotal_paise, delivery_fee_paise)
select '50200000-0000-4000-8000-000000000001', user_id, restaurant_id, zone_id, id,
  'Spice Junction', 'Bejai', address_snapshot, subtotal_paise, delivery_fee_paise
from public.payment_sessions where id = '50100000-0000-4000-8000-000000000001';

insert into public.order_items (order_id, restaurant_id, menu_item_id, item_name, quantity, unit_price_paise)
select '50200000-0000-4000-8000-000000000001', restaurant_id, id, name, 1, price_paise
from public.menu_items where slug = 'saffron-chicken-biryani';
insert into public.order_events (order_id, stage, status) values
  ('50200000-0000-4000-8000-000000000001', 1, 'placed'),
  ('50200000-0000-4000-8000-000000000001', 2, 'preparing');

do $$
begin
  assert (select total_paise from public.orders where id = '50200000-0000-4000-8000-000000000001') = 32400;
  begin
    insert into public.order_events (order_id, stage, status)
    values ('50200000-0000-4000-8000-000000000001', 4, 'delivered');
    raise exception 'Timeline skipped a stage';
  exception when check_violation then null;
  end;
  begin
    insert into public.order_items (order_id, restaurant_id, menu_item_id, item_name, quantity, unit_price_paise)
    select '50200000-0000-4000-8000-000000000001', restaurant_id, id, name, 1, price_paise
      from public.menu_items where slug = 'garden-biryani';
    raise exception 'Placed order accepted another line item';
  exception when check_violation then null;
  end;
end;
$$;
reset role;

do $$
begin
  begin
    update public.orders set restaurant_name = 'Unexpected change' where id = '50200000-0000-4000-8000-000000000001';
    raise exception 'An order snapshot was mutable';
  exception when check_violation then null;
  end;
end;
$$;

set local role authenticated;
do $$
begin
  assert (select count(*) from public.payment_sessions) = 1;
  assert (select count(*) from public.orders) = 1;
  assert (select count(*) from public.order_items) = 1;
  assert (select count(*) from public.order_events) = 2;
  begin
    update public.payment_sessions set payment_status = 'declined';
    raise exception 'A client could update payment status';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.order_events (order_id, stage, status)
    values ('50200000-0000-4000-8000-000000000001', 3, 'out_for_delivery');
    raise exception 'A client could advance an order status';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$
begin
  assert not exists (select 1 from public.addresses);
  assert not exists (select 1 from public.payment_sessions);
  assert not exists (select 1 from public.orders);
  assert not exists (select 1 from public.order_items);
  assert not exists (select 1 from public.order_events);
end;
$$;

rollback;
