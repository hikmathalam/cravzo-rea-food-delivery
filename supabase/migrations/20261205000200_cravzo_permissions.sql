begin;

create function public.cravzo_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'delivery_zones', 'restaurants', 'categories', 'menu_items',
    'addresses', 'pricing_rules', 'payment_sessions'
  ] loop
    execute format(
      'create trigger cravzo_touch_updated_at before update on public.%I
       for each row execute function public.cravzo_touch_updated_at()', table_name
    );
  end loop;
end;
$$;

create function public.cravzo_create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 80), ''), 'Cravzo customer'))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger cravzo_auth_profile after insert on auth.users
for each row execute function public.cravzo_create_profile();

insert into public.profiles (id, display_name)
select id, coalesce(nullif(left(btrim(raw_user_meta_data ->> 'display_name'), 80), ''), 'Cravzo customer')
from auth.users
on conflict (id) do nothing;

create function public.cravzo_check_order_payment()
returns trigger language plpgsql set search_path = '' as $func$
begin
  if not exists (
    select 1 from public.payment_sessions p
    where p.id = new.payment_session_id and p.user_id = new.user_id
      and p.restaurant_id = new.restaurant_id and p.zone_id = new.zone_id
      and p.payment_status = 'approved'
      and new.placed_at >= p.created_at and new.placed_at <= p.expires_at
      and p.subtotal_paise = new.subtotal_paise and p.delivery_fee_paise = new.delivery_fee_paise
      and p.address_snapshot = new.address_snapshot
  ) then
    raise exception 'An order requires the matching approved payment snapshot' using errcode = '23514';
  end if;
  return new;
end;
$func$;

create trigger orders_check_payment before insert on public.orders
for each row execute function public.cravzo_check_order_payment();

create function public.cravzo_immutable_order_record()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Order snapshots and timeline entries cannot be changed' using errcode = '23514';
end;
$$;

create trigger orders_immutable before update or delete on public.orders
for each row execute function public.cravzo_immutable_order_record();
create trigger order_items_immutable before update or delete on public.order_items
for each row execute function public.cravzo_immutable_order_record();
create trigger order_events_immutable before update or delete on public.order_events
for each row execute function public.cravzo_immutable_order_record();

-- Serialize line insertion and timeline advancement for one order.
create function public.cravzo_check_order_append()
returns trigger language plpgsql set search_path = '' as $$
declare previous_time timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.order_id::text, 0));

  if tg_table_name = 'order_items' then
    if exists (select 1 from public.order_events where order_id = new.order_id) then
      raise exception 'This purchase snapshot is finalized' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.stage = 1 then
    select o.placed_at into previous_time
    from public.orders o
    where o.id = new.order_id
      and o.subtotal_paise = (select sum(line_total_paise) from public.order_items where order_id = o.id);
  else
    select occurred_at into previous_time from public.order_events
    where order_id = new.order_id and stage = new.stage - 1;
  end if;

  if previous_time is null or new.occurred_at < previous_time then
    raise exception 'Order timeline must follow the purchase snapshot and prior stages' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger order_items_append before insert on public.order_items
for each row execute function public.cravzo_check_order_append();
create trigger order_events_append before insert on public.order_events
for each row execute function public.cravzo_check_order_append();

revoke all on function public.cravzo_touch_updated_at(),
  public.cravzo_create_profile(), public.cravzo_immutable_order_record(),
  public.cravzo_check_order_append(), public.cravzo_check_order_payment() from public, anon, authenticated, service_role;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'delivery_zones', 'restaurants', 'restaurant_delivery_zones', 'categories',
    'menu_items', 'addresses', 'pricing_rules', 'payment_sessions', 'orders', 'order_items', 'order_events'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', table_name);
  end loop;
end;
$$;

grant select on public.delivery_zones, public.restaurants, public.restaurant_delivery_zones,
  public.categories, public.menu_items to anon, authenticated;
grant select on public.profiles, public.addresses, public.payment_sessions, public.orders,
  public.order_items, public.order_events to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (zone_id, label, line1, line2, postal_code),
  update (zone_id, label, line1, line2, postal_code), delete on public.addresses to authenticated;

grant select, insert, update on public.delivery_zones, public.restaurants,
  public.categories, public.menu_items, public.pricing_rules, public.payment_sessions to service_role;
grant select, insert, delete on public.restaurant_delivery_zones to service_role;
grant update (is_active) on public.restaurant_delivery_zones to service_role;
grant select on public.profiles, public.addresses to service_role;
grant select, insert on public.orders, public.order_items, public.order_events to service_role;

create policy delivery_zones_public on public.delivery_zones for select to anon, authenticated using (is_active);
create policy restaurants_public on public.restaurants for select to anon, authenticated using (is_active);
create policy categories_public on public.categories for select to anon, authenticated using (is_active);
create policy restaurant_delivery_zones_public on public.restaurant_delivery_zones for select to anon, authenticated
using (
  is_active and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_active)
  and exists (select 1 from public.delivery_zones z where z.id = zone_id and z.is_active)
);
create policy menu_items_public on public.menu_items for select to anon, authenticated
using (
  is_active and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_active)
  and exists (select 1 from public.categories c where c.id = category_id and c.is_active)
);

create policy profiles_read_owner on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_owner on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy addresses_read_owner on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy addresses_insert_owner on public.addresses for insert to authenticated
with check (
  user_id = (select auth.uid()) and
  exists (select 1 from public.delivery_zones z where z.id = zone_id and z.is_active)
);
create policy addresses_update_owner on public.addresses for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid()) and
  exists (select 1 from public.delivery_zones z where z.id = zone_id and z.is_active)
);
create policy addresses_delete_owner on public.addresses for delete to authenticated using (user_id = (select auth.uid()));

create policy payment_sessions_read_owner on public.payment_sessions for select to authenticated
using (user_id = (select auth.uid()));
create policy orders_read_owner on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy order_items_read_owner on public.order_items for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy order_events_read_owner on public.order_events for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

commit;
