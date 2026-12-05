begin;

alter table public.payment_sessions
  add column payment_method text check (payment_method in ('upi', 'card', 'cod')),
  add column checkout_request jsonb,
  add column restaurant_name text,
  add column zone_name text;
alter table public.payment_sessions drop constraint payment_sessions_payment_status_check;
alter table public.payment_sessions add constraint payment_sessions_payment_status_check
  check (payment_status in ('pending', 'approved', 'declined', 'expired', 'cancelled'));

alter table public.orders
  add column payment_method text check (payment_method in ('upi', 'card', 'cod')),
  add column payment_status text not null default 'paid' check (payment_status in ('paid', 'cash_due')),
  add column stage_seconds integer check (stage_seconds between 1 and 3600);

-- Existing receipts retain their original totals when the new charges are zero.
alter table public.payment_sessions
  add column discount_paise integer not null default 0 check (discount_paise between 0 and subtotal_paise),
  add column packaging_fee_paise integer not null default 0 check (packaging_fee_paise between 0 and 10000000),
  add column platform_fee_paise integer not null default 0 check (platform_fee_paise between 0 and 10000000),
  add column tax_paise integer not null default 0 check (tax_paise between 0 and 1000000000),
  drop column total_paise;
alter table public.payment_sessions
  add column total_paise integer generated always as
    (subtotal_paise - discount_paise + delivery_fee_paise + packaging_fee_paise + platform_fee_paise + tax_paise) stored;

alter table public.orders
  add column discount_paise integer not null default 0 check (discount_paise between 0 and subtotal_paise),
  add column packaging_fee_paise integer not null default 0 check (packaging_fee_paise between 0 and 10000000),
  add column platform_fee_paise integer not null default 0 check (platform_fee_paise between 0 and 10000000),
  add column tax_paise integer not null default 0 check (tax_paise between 0 and 1000000000),
  drop column total_paise;
alter table public.orders
  add column total_paise integer generated always as
    (subtotal_paise - discount_paise + delivery_fee_paise + packaging_fee_paise + platform_fee_paise + tax_paise) stored;

alter table public.order_events drop constraint order_events_check;
alter table public.order_events add constraint order_events_stage_check check (
  (stage = 0 and status = 'cancelled') or (stage = 1 and status = 'placed')
  or (stage = 2 and status in ('confirmed', 'preparing'))
  or (stage = 3 and status in ('preparing', 'out_for_delivery'))
  or (stage = 4 and status in ('picked_up', 'delivered'))
  or (stage = 5 and status = 'out_for_delivery') or (stage = 6 and status = 'delivered')
);

create or replace function public.cravzo_check_order_payment()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.payment_sessions p
    where p.id = new.payment_session_id and p.user_id = new.user_id
      and p.restaurant_id = new.restaurant_id and p.zone_id = new.zone_id
      and p.payment_status = 'approved'
      and new.placed_at >= p.created_at and new.placed_at <= p.expires_at
      and p.subtotal_paise = new.subtotal_paise and p.delivery_fee_paise = new.delivery_fee_paise
      and p.discount_paise = new.discount_paise and p.packaging_fee_paise = new.packaging_fee_paise
      and p.platform_fee_paise = new.platform_fee_paise and p.tax_paise = new.tax_paise
      and p.payment_method is not distinct from new.payment_method
      and new.payment_status = case when p.payment_method = 'cod' then 'cash_due' else 'paid' end
      and p.address_snapshot = new.address_snapshot
  ) then
    raise exception 'An order requires the matching approved payment snapshot' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.cravzo_check_order_append()
returns trigger language plpgsql set search_path = '' as $$
declare
  previous_time timestamptz;
  delivery_stages integer;
  expected_status text;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.order_id::text, 0));

  if tg_table_name = 'order_items' then
    if exists (select 1 from public.order_events where order_id = new.order_id) then
      raise exception 'This purchase snapshot is finalized' using errcode = '23514';
    end if;
    return new;
  end if;

  if exists (select 1 from public.order_events where order_id = new.order_id and status = 'cancelled') then
    raise exception 'Cancelled orders cannot advance' using errcode = '23514';
  end if;

  select o.stage_seconds into delivery_stages from public.orders o where o.id = new.order_id;
  if new.stage = 0 then
    select max(occurred_at) into previous_time from public.order_events where order_id = new.order_id;
    if exists (select 1 from public.order_events where order_id = new.order_id and stage >=
      (case when delivery_stages is null then 2 else 3 end)) then
      raise exception 'A preparing order cannot be cancelled' using errcode = '23514';
    end if;
  else
    expected_status := case when delivery_stages is null then
      (array['placed','preparing','out_for_delivery','delivered'])[new.stage]
    else (array['placed','confirmed','preparing','picked_up','out_for_delivery','delivered'])[new.stage] end;
    if new.status is distinct from expected_status then
      raise exception 'Status does not match timeline stage' using errcode = '23514';
    end if;
    if new.stage = 1 then
      select o.placed_at into previous_time from public.orders o
      where o.id = new.order_id
        and o.subtotal_paise = (select sum(line_total_paise) from public.order_items where order_id = o.id);
    else
      select occurred_at into previous_time from public.order_events
      where order_id = new.order_id and stage = new.stage - 1;
    end if;
  end if;

  if previous_time is null or new.occurred_at < previous_time then
    raise exception 'Order timeline must follow the purchase snapshot and prior stages' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Read and lock the menu, zone and fee rules for one authoritative transaction.
create function public.cravzo_checkout_quote(p_location text, p_items jsonb, p_coupon text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  item record;
  requested_count integer;
  distinct_count integer;
  valid_count integer := 0;
  lines jsonb := '[]'::jsonb;
  kitchen uuid;
  kitchen_name text;
  area uuid;
  area_name text;
  subtotal bigint := 0;
  discount bigint := 0;
  delivery bigint;
  packaging bigint;
  platform bigint;
  tax bigint;
  rules jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or p_location is null
    or length(p_location) > 80 or length(coalesce(p_coupon, '')) > 32 then
    raise exception 'INVALID_CART' using errcode = 'P0001';
  end if;

  requested_count := jsonb_array_length(p_items);
  if requested_count < 1 or requested_count > 500 or exists (
    select 1 from jsonb_array_elements(p_items) as e(value)
    where jsonb_typeof(value) <> 'object' or jsonb_typeof(value->'quantity') is distinct from 'number'
      or coalesce(value->>'quantity','') !~ '^[1-9]$'
      or coalesce(value->>'itemId','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  ) then
    raise exception 'INVALID_CART' using errcode = 'P0001';
  end if;

  select count(distinct lower(value->>'itemId')) into distinct_count from jsonb_array_elements(p_items) as e(value);
  if distinct_count <> requested_count then raise exception 'INVALID_CART' using errcode = 'P0001'; end if;

  for item in
    select m.id, m.name, m.price_paise, m.restaurant_id, r.name as restaurant_name,
      z.id as zone_id, z.name as zone_name, (e.value->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) e(value)
    join public.menu_items m on m.id = (e.value->>'itemId')::uuid
    join public.restaurants r on r.id = m.restaurant_id
    join public.categories c on c.id = m.category_id
    join public.restaurant_delivery_zones rz on rz.restaurant_id = r.id
    join public.delivery_zones z on z.id = rz.zone_id and z.slug = p_location
    where m.is_active and m.is_available and r.is_active and r.is_open and c.is_active and rz.is_active and z.is_active
    order by m.id
    for share of m, r, c, rz, z
  loop
    if kitchen is not null and kitchen <> item.restaurant_id then
      raise exception 'MULTIPLE_RESTAURANTS' using errcode = 'P0001';
    end if;
    kitchen := item.restaurant_id;
    kitchen_name := item.restaurant_name;
    area := item.zone_id;
    area_name := item.zone_name;
    valid_count := valid_count + 1;
    subtotal := subtotal + item.price_paise * item.quantity;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'itemId', item.id, 'name', item.name, 'quantity', item.quantity,
      'unitPricePaise', item.price_paise, 'lineTotalPaise', item.price_paise * item.quantity
    ));
  end loop;
  if valid_count <> requested_count then raise exception 'ITEM_UNAVAILABLE' using errcode = 'P0001'; end if;
  if subtotal > 1000000000 then raise exception 'INVALID_CART' using errcode = 'P0001'; end if;

  select jsonb_object_agg(code, amount) into rules from (
    select code, coalesce(rate_basis_points, amount_paise) as amount
    from public.pricing_rules where is_active and code in (
      'cart-delivery', 'cart-free-delivery-minimum', 'cart-packaging', 'cart-platform',
      'cart-simulated-tax', 'cart-first50-minimum', 'cart-first50-discount'
    ) order by code for share
  ) locked_rules;
  if rules is null or (select count(*) from jsonb_object_keys(rules)) <> 7 then
    raise exception 'PRICING_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if nullif(p_coupon, '') is not null then
    if p_coupon <> 'FIRST50' or subtotal < (rules->>'cart-first50-minimum')::bigint then
      raise exception 'INVALID_COUPON' using errcode = 'P0001';
    end if;
    discount := least(subtotal, (rules->>'cart-first50-discount')::bigint);
  end if;
  delivery := case when subtotal >= (rules->>'cart-free-delivery-minimum')::bigint then 0
    else (rules->>'cart-delivery')::bigint end;
  packaging := (rules->>'cart-packaging')::bigint;
  platform := (rules->>'cart-platform')::bigint;
  tax := ((subtotal - discount) * (rules->>'cart-simulated-tax')::bigint + 5000) / 10000;

  return jsonb_build_object(
    'restaurantId', kitchen, 'restaurantName', kitchen_name, 'zoneId', area, 'zoneName', area_name,
    'review', jsonb_build_object('items', lines, 'totals', jsonb_build_object(
      'subtotalPaise', subtotal, 'discountPaise', discount, 'deliveryChargePaise', delivery,
      'packagingChargePaise', packaging, 'platformChargePaise', platform, 'simulatedTaxPaise', tax,
      'grandTotalPaise', subtotal - discount + delivery + packaging + platform + tax
    ))
  );
end;
$$;

create function public.cravzo_checkout_address(p_address uuid, p_owner uuid, p_zone uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object('label', a.label, 'line1', a.line1, 'line2', a.line2, 'postalCode', a.postal_code)
  into result from public.addresses a
  where a.id = p_address and a.user_id = p_owner and a.zone_id = p_zone
  for share;
  if result is null then raise exception 'ADDRESS_UNAVAILABLE' using errcode = 'P0001'; end if;
  return result;
end;
$$;

create function public.cravzo_start_payment(
  p_owner uuid, p_key text, p_method text, p_address uuid, p_location text, p_items jsonb, p_coupon text, p_review jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := p_owner;
  existing public.payment_sessions%rowtype;
  request_snapshot jsonb;
  current_quote jsonb;
  totals jsonb;
  address_data jsonb;
  payment_id uuid;
  created_time timestamptz;
begin
  if owner_id is null then raise exception 'AUTH_REQUIRED' using errcode = 'P0001'; end if;
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{8,100}$'
    or p_method is null or p_method not in ('upi','card','cod') or p_address is null then
    raise exception 'INVALID_CHECKOUT' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || ':' || p_key, 1));
  request_snapshot := jsonb_build_object('addressId', p_address, 'location', p_location,
    'items', p_items, 'coupon', p_coupon, 'review', p_review);
  select * into existing from public.payment_sessions where user_id = owner_id and idempotency_key = p_key;
  if found then
    if existing.payment_method is distinct from p_method or existing.checkout_request is distinct from request_snapshot then
      raise exception 'REQUEST_CHANGED' using errcode = 'P0001';
    end if;
    return jsonb_build_object('id', existing.id);
  end if;

  current_quote := public.cravzo_checkout_quote(p_location, p_items, p_coupon);
  if current_quote->'review' is distinct from p_review then raise exception 'PRICE_CHANGED' using errcode = 'P0001'; end if;
  address_data := public.cravzo_checkout_address(p_address, owner_id, (current_quote->>'zoneId')::uuid);
  totals := current_quote->'review'->'totals';

  -- Persist only the IDs and quantities from validated, locked menu rows.
  select jsonb_agg(jsonb_build_object('itemId', value->'itemId', 'quantity', value->'quantity') order by value->>'itemId')
  into p_items from jsonb_array_elements(current_quote->'review'->'items') e(value);
  if request_snapshot->'items' is distinct from p_items then raise exception 'INVALID_CART' using errcode = 'P0001'; end if;

  created_time := clock_timestamp();
  insert into public.payment_sessions (
    user_id, restaurant_id, zone_id, idempotency_key, payment_method, checkout_request, restaurant_name, zone_name,
    address_snapshot, items_snapshot, subtotal_paise, discount_paise, delivery_fee_paise, packaging_fee_paise,
    platform_fee_paise, tax_paise, created_at, expires_at
  ) values (
    owner_id, (current_quote->>'restaurantId')::uuid, (current_quote->>'zoneId')::uuid, p_key, p_method,
    request_snapshot, current_quote->>'restaurantName', current_quote->>'zoneName',
    address_data, current_quote->'review'->'items', (totals->>'subtotalPaise')::integer, (totals->>'discountPaise')::integer,
    (totals->>'deliveryChargePaise')::integer, (totals->>'packagingChargePaise')::integer,
    (totals->>'platformChargePaise')::integer, (totals->>'simulatedTaxPaise')::integer, created_time, created_time + interval '15 minutes'
  ) returning id into payment_id;
  return jsonb_build_object('id', payment_id);
end;
$$;

create function public.cravzo_payment_view(p_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'restaurant_id', p.restaurant_id, 'restaurant_name', p.restaurant_name, 'zone_name', p.zone_name,
    'location', p.checkout_request->>'location', 'coupon', p.checkout_request->>'coupon',
    'address_snapshot', p.address_snapshot, 'items_snapshot', p.items_snapshot,
    'total_paise', p.total_paise, 'expires_at', p.expires_at, 'payment_method', p.payment_method,
    'status', case when p.payment_status in ('pending','declined') and clock_timestamp() >= p.expires_at
      then 'expired' else p.payment_status end, 'orderId', o.id
  )
  from public.payment_sessions p left join public.orders o on o.payment_session_id = p.id
  where p.id = p_id and p.user_id = auth.uid() and p.checkout_request is not null;
$$;

create function public.cravzo_confirm_payment(p_owner uuid, p_id uuid, p_action text, p_stage_seconds integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := p_owner;
  payment public.payment_sessions%rowtype;
  current_quote jsonb;
  purchase_id uuid;
  placed_time timestamptz;
  next_status text;
begin
  if owner_id is null then raise exception 'AUTH_REQUIRED' using errcode = 'P0001'; end if;
  if p_action is null or p_action not in ('approve','decline','confirm_cod','retry','cancel')
    or p_stage_seconds is null or p_stage_seconds not between 1 and 3600 then
    raise exception 'INVALID_PAYMENT' using errcode = 'P0001';
  end if;

  select * into payment from public.payment_sessions
  where id = p_id and user_id = owner_id and checkout_request is not null for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  select id into purchase_id from public.orders where payment_session_id = p_id;
  if purchase_id is not null then return jsonb_build_object('status', 'approved', 'orderId', purchase_id); end if;
  if payment.payment_status in ('cancelled','expired') then return jsonb_build_object('status', payment.payment_status); end if;

  if clock_timestamp() >= payment.expires_at then
    next_status := 'expired';
  elsif p_action = 'cancel' and payment.payment_status in ('pending','declined') then
    next_status := 'cancelled';
  elsif p_action = 'retry' and payment.payment_status in ('pending','declined') then
    next_status := 'pending';
  elsif p_action = 'decline' and payment.payment_status in ('pending','declined') and payment.payment_method in ('upi','card') then
    next_status := 'declined';
  end if;
  if next_status is not null then
    update public.payment_sessions set payment_status = next_status where id = p_id;
    return jsonb_build_object('status', next_status);
  end if;
  if payment.payment_status <> 'pending' or not (
    (payment.payment_method in ('upi','card') and p_action = 'approve')
    or (payment.payment_method = 'cod' and p_action = 'confirm_cod')
  ) then raise exception 'INVALID_PAYMENT' using errcode = 'P0001'; end if;

  current_quote := public.cravzo_checkout_quote(payment.checkout_request->>'location',
    payment.checkout_request->'items', payment.checkout_request->>'coupon');
  if current_quote->'review' <> payment.checkout_request->'review'
    or (current_quote->>'restaurantId')::uuid <> payment.restaurant_id
    or (current_quote->>'zoneId')::uuid <> payment.zone_id then
    raise exception 'PRICE_CHANGED' using errcode = 'P0001';
  end if;

  if public.cravzo_checkout_address((payment.checkout_request->>'addressId')::uuid, owner_id, payment.zone_id)
    is distinct from payment.address_snapshot then
    raise exception 'ADDRESS_CHANGED' using errcode = 'P0001';
  end if;

  placed_time := clock_timestamp();
  if placed_time >= payment.expires_at then
    update public.payment_sessions set payment_status = 'expired' where id = p_id;
    return jsonb_build_object('status', 'expired');
  end if;

  update public.payment_sessions set payment_status = 'approved' where id = p_id;
  insert into public.orders (
    user_id, restaurant_id, zone_id, payment_session_id, restaurant_name, zone_name, address_snapshot,
    subtotal_paise, discount_paise, delivery_fee_paise, packaging_fee_paise, platform_fee_paise, tax_paise,
    payment_method, payment_status, stage_seconds, placed_at
  ) values (
    owner_id, payment.restaurant_id, payment.zone_id, p_id, payment.restaurant_name, payment.zone_name, payment.address_snapshot,
    payment.subtotal_paise, payment.discount_paise, payment.delivery_fee_paise, payment.packaging_fee_paise,
    payment.platform_fee_paise, payment.tax_paise, payment.payment_method,
    case when payment.payment_method = 'cod' then 'cash_due' else 'paid' end, p_stage_seconds, placed_time
  ) returning id into purchase_id;

  insert into public.order_items (order_id, restaurant_id, menu_item_id, item_name, quantity, unit_price_paise)
  select purchase_id, payment.restaurant_id, i."itemId", i.name, i.quantity, i."unitPricePaise"
  from jsonb_to_recordset(payment.items_snapshot) as i("itemId" uuid, name text, quantity smallint, "unitPricePaise" integer);
  insert into public.order_events (order_id, stage, status, occurred_at) values (purchase_id, 1, 'placed', placed_time);
  return jsonb_build_object('status', 'approved', 'orderId', purchase_id);
end;
$$;

create function public.cravzo_sync_order(p_order public.orders, p_at timestamptz)
returns void language plpgsql set search_path = '' as $$
declare
  last_stage integer;
  due_stage integer;
  statuses text[] := array['placed','confirmed','preparing','picked_up','out_for_delivery','delivered'];
begin
  if p_order.stage_seconds is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_order.id::text, 0));
  if exists (select 1 from public.order_events where order_id = p_order.id and (stage = 0 or stage = 6)) then return; end if;
  select max(stage) into last_stage from public.order_events where order_id = p_order.id;
  due_stage := least(6, 1 + floor(extract(epoch from (p_at - p_order.placed_at)) / p_order.stage_seconds));
  if last_stage is null or due_stage <= last_stage then return; end if;
  for step in last_stage + 1..due_stage loop
    insert into public.order_events (order_id, stage, status, occurred_at)
    values (p_order.id, step, statuses[step], p_order.placed_at + make_interval(secs => (step - 1) * p_order.stage_seconds));
  end loop;
end;
$$;

create function public.cravzo_order_views(p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  entry public.orders%rowtype;
begin
  if owner_id is null then raise exception 'AUTH_REQUIRED' using errcode = 'P0001'; end if;
  for entry in select * from public.orders where user_id = owner_id and (p_id is null or id = p_id) order by id loop
    perform public.cravzo_sync_order(entry, clock_timestamp());
  end loop;
  return coalesce((
    select jsonb_agg(to_jsonb(o) || jsonb_build_object(
      'items', (select jsonb_agg(jsonb_build_object('itemId', i.menu_item_id, 'name', i.item_name,
        'quantity', i.quantity, 'unitPricePaise', i.unit_price_paise, 'lineTotalPaise', i.line_total_paise) order by i.menu_item_id)
        from public.order_items i where i.order_id = o.id),
      'events', (select jsonb_agg(jsonb_build_object('status', e.status, 'occurredAt', e.occurred_at)
        order by e.occurred_at, (e.stage = 0), e.stage) from public.order_events e where e.order_id = o.id)
    ) order by o.placed_at desc, o.id)
    from public.orders o where o.user_id = owner_id and (p_id is null or o.id = p_id)
  ), '[]'::jsonb);
end;
$$;

create function public.cravzo_cancel_order(p_owner uuid, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := p_owner;
  entry public.orders%rowtype;
  cancel_time timestamptz;
begin
  if owner_id is null then raise exception 'AUTH_REQUIRED' using errcode = 'P0001'; end if;
  select * into entry from public.orders where id = p_id and user_id = owner_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;

  perform pg_advisory_xact_lock(hashtextextended(entry.id::text, 0));
  if exists (select 1 from public.order_events where order_id = entry.id and stage = 0) then return; end if;
  cancel_time := clock_timestamp();
  perform public.cravzo_sync_order(entry, cancel_time);
  if cancel_time >= entry.placed_at + make_interval(secs => 2 * coalesce(entry.stage_seconds, 30))
    or exists (select 1 from public.order_events where order_id = entry.id
      and status in ('preparing','picked_up','out_for_delivery','delivered')) then
    raise exception 'CANCELLATION_CLOSED' using errcode = 'P0001';
  end if;
  insert into public.order_events (order_id, stage, status, occurred_at) values (entry.id, 0, 'cancelled', cancel_time);
end;
$$;

revoke all on function public.cravzo_checkout_quote(text,jsonb,text),
  public.cravzo_checkout_address(uuid,uuid,uuid), public.cravzo_sync_order(public.orders,timestamptz),
  public.cravzo_start_payment(uuid,text,text,uuid,text,jsonb,text,jsonb), public.cravzo_payment_view(uuid),
  public.cravzo_confirm_payment(uuid,uuid,text,integer), public.cravzo_order_views(uuid), public.cravzo_cancel_order(uuid,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.cravzo_start_payment(uuid,text,text,uuid,text,jsonb,text,jsonb),
  public.cravzo_confirm_payment(uuid,uuid,text,integer), public.cravzo_cancel_order(uuid,uuid) to service_role;
grant execute on function public.cravzo_payment_view(uuid), public.cravzo_order_views(uuid) to authenticated;

commit;
