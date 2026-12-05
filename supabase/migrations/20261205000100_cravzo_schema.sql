begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  description text not null,
  cuisine text not null,
  locality text not null,
  rating numeric(2,1) not null check (rating between 1 and 5),
  eta_minutes smallint not null check (eta_minutes between 1 and 180),
  image_path text not null default '/food/fallback.webp'
    check (image_path ~ '^/food/[a-z0-9-]+[.]webp$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.restaurant_delivery_zones (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  created_at timestamptz not null default now(),
  is_active boolean not null default true,
  primary key (restaurant_id, zone_id)
);
create index restaurant_delivery_zones_by_zone on public.restaurant_delivery_zones (zone_id, restaurant_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  sort_order smallint not null default 0 check (sort_order >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_active_order on public.categories (sort_order, name) where is_active;

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id),
  category_id uuid not null references public.categories(id),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  description text not null,
  price_paise integer not null check (price_paise between 0 and 10000000),
  image_path text not null default '/food/fallback.webp'
    check (image_path ~ '^/food/[a-z0-9-]+[.]webp$'),
  is_active boolean not null default true,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, slug),
  unique (id, restaurant_id)
);
create index menu_items_by_category on public.menu_items (category_id, restaurant_id);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  zone_id uuid not null references public.delivery_zones(id),
  label text not null check (char_length(btrim(label)) between 1 and 40),
  line1 text not null check (char_length(btrim(line1)) between 5 and 160),
  line2 text check (char_length(line2) <= 120),
  postal_code text not null check (postal_code ~ '^[1-9][0-9]{5}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_by_user on public.addresses (user_id, created_at desc);
create index addresses_by_zone on public.addresses (zone_id);

create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  amount_paise integer not null check (amount_paise between 0 and 10000000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payment_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  restaurant_id uuid not null references public.restaurants(id),
  zone_id uuid not null references public.delivery_zones(id),
  idempotency_key text not null check (idempotency_key ~ '^[A-Za-z0-9_-]{8,100}$'),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'approved', 'declined', 'expired')),
  address_snapshot jsonb not null check (jsonb_typeof(address_snapshot) = 'object'),
  items_snapshot jsonb not null check (
    case when jsonb_typeof(items_snapshot) = 'array' then jsonb_array_length(items_snapshot) > 0 else false end
  ),
  subtotal_paise integer not null check (subtotal_paise between 0 and 1000000000),
  delivery_fee_paise integer not null check (delivery_fee_paise between 0 and 10000000),
  total_paise integer generated always as (subtotal_paise + delivery_fee_paise) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  check (expires_at > created_at),
  unique (user_id, idempotency_key),
  unique (id, user_id, restaurant_id, zone_id),
  foreign key (restaurant_id, zone_id) references public.restaurant_delivery_zones (restaurant_id, zone_id)
);
create index payment_sessions_due on public.payment_sessions (expires_at) where payment_status = 'pending';
create index payment_sessions_by_restaurant on public.payment_sessions (restaurant_id);
create index payment_sessions_by_zone on public.payment_sessions (zone_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  restaurant_id uuid not null references public.restaurants(id),
  zone_id uuid not null references public.delivery_zones(id),
  payment_session_id uuid not null unique,
  restaurant_name text not null check (btrim(restaurant_name) <> ''),
  zone_name text not null check (btrim(zone_name) <> ''),
  address_snapshot jsonb not null check (jsonb_typeof(address_snapshot) = 'object'),
  subtotal_paise integer not null check (subtotal_paise between 0 and 1000000000),
  delivery_fee_paise integer not null check (delivery_fee_paise between 0 and 10000000),
  total_paise integer generated always as (subtotal_paise + delivery_fee_paise) stored,
  placed_at timestamptz not null default now(),
  unique (id, restaurant_id),
  foreign key (payment_session_id, user_id, restaurant_id, zone_id)
    references public.payment_sessions (id, user_id, restaurant_id, zone_id)
);
create index orders_by_user on public.orders (user_id, placed_at desc, id);
create index orders_by_restaurant on public.orders (restaurant_id);
create index orders_by_zone on public.orders (zone_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  restaurant_id uuid not null,
  menu_item_id uuid not null,
  item_name text not null check (btrim(item_name) <> ''),
  quantity smallint not null check (quantity between 1 and 9),
  unit_price_paise integer not null check (unit_price_paise between 0 and 10000000),
  line_total_paise integer generated always as (quantity * unit_price_paise) stored,
  created_at timestamptz not null default now(),
  unique (order_id, menu_item_id),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id),
  foreign key (menu_item_id, restaurant_id) references public.menu_items (id, restaurant_id)
);
create index order_items_by_menu_item on public.order_items (menu_item_id, restaurant_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  stage smallint not null,
  status text not null,
  occurred_at timestamptz not null default now(),
  unique (order_id, stage),
  check (
    (stage = 1 and status = 'placed') or (stage = 2 and status = 'preparing')
    or (stage = 3 and status = 'out_for_delivery') or (stage = 4 and status = 'delivered')
  )
);

commit;
