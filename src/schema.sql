CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  description TEXT NOT NULL,
  art TEXT NOT NULL,
  eta_minutes INTEGER NOT NULL CHECK (eta_minutes > 0),
  rating REAL NOT NULL CHECK (rating BETWEEN 1 AND 5)
) STRICT;

CREATE TABLE IF NOT EXISTS restaurant_locations (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  PRIMARY KEY (restaurant_id, location_id)
) STRICT;

CREATE INDEX IF NOT EXISTS restaurants_by_location
ON restaurant_locations(location_id, restaurant_id);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY NOT NULL,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  available INTEGER NOT NULL CHECK (available IN (0, 1))
) STRICT;

CREATE INDEX IF NOT EXISTS menu_by_restaurant ON menu_items(restaurant_id, category);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0)
) STRICT;

CREATE TABLE IF NOT EXISTS cart_items (
  session_id TEXT NOT NULL REFERENCES sessions(id),
  item_id TEXT NOT NULL REFERENCES menu_items(id),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 9),
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  PRIMARY KEY (session_id, item_id)
) STRICT;

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  idempotency_key TEXT NOT NULL,
  request_fingerprint TEXT NOT NULL,
  restaurant_name TEXT NOT NULL,
  location_name TEXT NOT NULL,
  address TEXT NOT NULL,
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  delivery_fee_paise INTEGER NOT NULL CHECK (delivery_fee_paise >= 0),
  total_paise INTEGER NOT NULL CHECK (total_paise = subtotal_paise + delivery_fee_paise),
  created_ms INTEGER NOT NULL CHECK (created_ms >= 0),
  stage_ms INTEGER NOT NULL CHECK (stage_ms > 0),
  UNIQUE (session_id, idempotency_key)
) STRICT;

CREATE INDEX IF NOT EXISTS orders_by_session ON orders(session_id, created_ms DESC, id DESC);

CREATE TABLE IF NOT EXISTS order_items (
  order_id TEXT NOT NULL REFERENCES orders(id),
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 9),
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  PRIMARY KEY (order_id, item_id)
) STRICT;
