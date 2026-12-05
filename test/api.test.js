import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createCravzo } from '../src/server.js';

const firstItem = '/api/cart/items/saffron-biryani';
const secondItem = '/api/cart/items/basil-pizza';
const fakeAddress = 'Apartment 2, Mango Lane';
const paymentKey = 'fake-checkout-1';

async function listen(options) {
  const server = createCravzo(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    base: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

async function setup(t, { persistent = false } = {}) {
  const folder = persistent ? mkdtempSync(join(tmpdir(), 'cravzo-test-')) : null;
  const filename = folder ? join(folder, 'test.sqlite') : ':memory:';
  let now = Date.UTC(2026, 11, 4, 12);
  const options = { filename, clock: () => now, stageMs: 1000 };
  let service = await listen(options);
  t.after(async () => {
    try {
      await service.close();
    } finally {
      if (folder) rmSync(folder, { recursive: true, force: true });
    }
  });
  return {
    client: () => client(() => service.base),
    advance: (ms) => { now += ms; },
    restart: async () => {
      await service.close();
      service = await listen(options);
    },
    editCatalog: (query) => {
      const db = new DatabaseSync(filename);
      try {
        db.exec(query);
      } finally {
        db.close();
      }
    },
  };
}

function client(base) {
  let cookie;
  return async (path, { method = 'GET', body, key, raw, headers = {} } = {}) => {
    const response = await fetch(base() + path, {
      method,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
        ...headers,
      },
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = response.headers.get('content-type')?.includes('application/json')
      ? await response.json() : await response.text();
    return { status: response.status, headers: response.headers, data };
  };
}

function put(shop, path, body) {
  return shop(path, { method: 'PUT', body });
}

function checkout(shop, revision, { address = fakeAddress, paymentOutcome = 'approved', key = paymentKey } = {}) {
  return shop('/api/checkout', { method: 'POST', key, body: { revision, address, paymentOutcome } });
}

async function addBiryani(shop) {
  await shop('/api/session');
  const added = await put(shop, firstItem, { revision: 0, quantity: 1 });
  assert.equal(added.status, 200);
  return added.data.cart.revision;
}

test('T-01 delivery zones scope discovery and changes are confirmed', async (t) => {
  const { client: newClient } = await setup(t);
  const shop = newClient();
  const revision = await addBiryani(shop);
  const locations = await shop('/api/locations');
  assert.equal(locations.data.locations.length, 3);
  assert.equal((await shop('/api/restaurants')).data.restaurants.length, 4);

  const unknown = await put(shop, '/api/location', { locationId: 'unknown', revision });
  assert.equal(unknown.data.error.code, 'INVALID_INPUT');
  const same = await put(shop, '/api/location', { locationId: 'jubilee-hills', revision });
  assert.equal(same.data.cart.revision, revision);
  assert.equal(same.data.cart.items.length, 1);
  const conflict = await put(shop, '/api/location', { locationId: 'gachibowli', revision });
  assert.equal(conflict.data.error.code, 'CONFIRM_LOCATION_CHANGE');
  assert.equal(conflict.data.state.cart.items.length, 1);

  const changed = await put(shop, '/api/location', { locationId: 'gachibowli', revision, confirmClear: true });
  assert.equal(changed.data.cart.items.length, 0);
  assert.equal((await shop('/api/session')).data.location.id, 'gachibowli');
  assert.equal((await shop('/api/restaurants/saffron-steam')).status, 404);
  assert.deepEqual((await shop('/api/restaurants')).data.restaurants.map((item) => item.id),
    ['dough-dusk', 'golden-stack', 'copper-leaf']);
});

test('T-02 menu and search are local, case-insensitive and serviceable', async (t) => {
  const { client: newClient } = await setup(t);
  const shop = newClient();
  const menu = await shop('/api/restaurants/saffron-steam');
  assert.equal(menu.data.items.find((item) => item.id === 'pepper-kebab').available, false);
  assert.equal(menu.data.items[0].category, 'Mains');
  assert.equal(menu.data.items[0].pricePaise, 28900);

  const result = await shop('/api/search?q=%20BIrYani%20');
  assert.equal(result.data.restaurants[0].id, 'saffron-steam');
  assert.equal(result.data.dishes.length, 2);
  assert.ok(result.data.dishes.every((item) => item.restaurantId === 'saffron-steam'));
  assert.deepEqual((await shop('/api/search?q=pepper%20kebab')).data.dishes, []);
  assert.deepEqual((await shop('/api/search?q=%20')).data, { restaurants: [], dishes: [] });
  assert.deepEqual((await shop('/api/search?q=unlikely-food')).data, { restaurants: [], dishes: [] });
  assert.equal((await shop('/api/search?q=' + 'q'.repeat(81))).status, 400);
  await put(shop, '/api/location', { locationId: 'gachibowli', revision: 0 });
  assert.deepEqual((await shop('/api/search?q=biryani')).data.dishes, []);
});

test('T-03 cart pricing, quantity limits and replacement are authoritative', async (t) => {
  const { client: newClient } = await setup(t);
  const shop = newClient();
  let revision = await addBiryani(shop);
  const updated = await put(shop, firstItem, { quantity: 2, revision, unitPricePaise: 1 });
  assert.equal(updated.data.cart.subtotalPaise, 57800);
  assert.equal(updated.data.cart.deliveryFeePaise, 3500);
  assert.equal(updated.data.cart.totalPaise, 61300);
  revision = updated.data.cart.revision;
  for (const quantity of [-1, 10, 1.2, '2']) {
    assert.equal((await put(shop, firstItem, { quantity, revision })).status, 400);
  }
  assert.equal((await put(shop, '/api/cart/items/pepper-kebab', { quantity: 1, revision })).data.error.code, 'ITEM_UNAVAILABLE');
  const conflict = await put(shop, secondItem, { quantity: 1, revision });
  assert.equal(conflict.data.error.code, 'CONFIRM_CART_REPLACEMENT');
  assert.equal(conflict.data.state.cart.items[0].id, 'saffron-biryani');
  const replaced = await put(shop, secondItem, { quantity: 1, revision, replaceCart: true });
  assert.equal(replaced.data.cart.restaurantId, 'dough-dusk');
  const cleared = await put(shop, secondItem, { quantity: 0, revision: replaced.data.cart.revision });
  assert.equal(cleared.data.cart.totalPaise, 0);
});

test('T-04 stale requests and catalog changes force a fresh review', async (t) => {
  const { client: newClient, editCatalog } = await setup(t, { persistent: true });
  const shop = newClient();
  const revision = await addBiryani(shop);
  const stale = await put(shop, firstItem, { revision: 0, quantity: 3 });
  assert.equal(stale.data.error.code, 'STALE_CART');
  assert.equal(stale.data.state.cart.items[0].quantity, 1);

  editCatalog("UPDATE menu_items SET price_paise = 30000 WHERE id = 'saffron-biryani'");
  const repriced = await checkout(shop, revision);
  assert.equal(repriced.data.error.code, 'PRICE_CHANGED');
  assert.equal(repriced.data.state.cart.totalPaise, 33500);
  assert.equal(repriced.data.state.cart.revision, revision + 1);
  assert.equal((await checkout(shop, revision)).data.error.code, 'STALE_CART');
  editCatalog("UPDATE menu_items SET available = 0 WHERE id = 'saffron-biryani'");
  const failed = await checkout(shop, revision + 1);
  assert.equal(failed.data.error.code, 'ITEM_UNAVAILABLE');
  assert.equal(failed.data.state.cart.items[0].available, false);
  assert.equal((await shop('/api/orders')).data.orders.length, 0);
  const removed = await put(shop, firstItem, { revision: revision + 1, quantity: 0 });
  assert.equal(removed.data.cart.items.length, 0);
});

test('T-05 checkout handles declines, validation and duplicate requests', async (t) => {
  const { client: newClient } = await setup(t);
  const shop = newClient();
  await shop('/api/session');
  assert.equal((await checkout(shop, 0)).data.error.code, 'EMPTY_CART');
  const revision = await addBiryani(shop);
  assert.equal((await checkout(shop, revision, { address: '  abc ' })).status, 400);
  const decline = await checkout(shop, revision, { paymentOutcome: 'declined' });
  assert.equal(decline.status, 422);
  assert.equal(decline.data.state.cart.revision, revision);
  assert.equal(decline.data.state.cart.items.length, 1);
  assert.equal((await shop('/api/orders')).data.orders.length, 0);

  const complete = await Promise.all([checkout(shop, revision), checkout(shop, revision)]);
  assert.deepEqual(complete.map((result) => result.status).sort(), [200, 201]);
  assert.equal(complete[0].data.order.id, complete[1].data.order.id);
  assert.equal(complete[0].data.state.cart.items.length, 0);
  assert.equal(complete[0].data.order.totalPaise, 32400);
  const mutated = await checkout(shop, revision, { address: 'House 8, Lemon Lane' });
  assert.equal(mutated.data.error.code, 'IDEMPOTENCY_CONFLICT');
  assert.equal((await shop('/api/orders')).data.orders.length, 1);
});

test('T-06 orders are session-owned, immutable and durable with derived tracking', async (t) => {
  const { client: newClient, advance, editCatalog, restart } = await setup(t, { persistent: true });
  const shop = newClient();
  const visitor = newClient();
  const revision = await addBiryani(shop);
  const placed = await checkout(shop, revision);
  const path = '/api/orders/' + placed.data.order.id;
  assert.equal(placed.data.order.status, 'PLACED');
  assert.equal((await visitor(path)).status, 404);
  assert.equal((await visitor('/api/orders')).data.orders.length, 0);

  advance(1000);
  assert.equal((await shop(path)).data.order.status, 'PREPARING');
  advance(1000);
  assert.equal((await shop(path)).data.order.status, 'OUT_FOR_DELIVERY');
  editCatalog("UPDATE menu_items SET name = 'New recipe', price_paise = 50000 WHERE id = 'saffron-biryani'");
  const nextZone = await put(shop, '/api/location', { revision: revision + 1, locationId: 'hitech-city' });
  await put(shop, '/api/cart/items/copper-paneer', { revision: nextZone.data.cart.revision, quantity: 1 });
  await restart();
  advance(1000);
  const delivered = (await shop(path)).data.order;
  assert.equal(delivered.status, 'DELIVERED');
  assert.equal(delivered.refreshAfterMs, null);
  assert.equal(delivered.items[0].name, 'Saffron Chicken Biryani');
  assert.equal(delivered.totalPaise, 32400);
  assert.equal(delivered.address, fakeAddress);
  assert.equal((await shop('/api/session')).data.location.id, 'hitech-city');
  assert.equal((await shop('/api/session')).data.cart.items[0].id, 'copper-paneer');
  assert.equal((await checkout(shop, revision)).data.order.id, delivered.id);
});

test('T-07 static assets and API request boundaries', async (t) => {
  const { client: newClient } = await setup(t);
  const shop = newClient();
  const home = await shop('/');
  assert.match(home.data, /Cravzo/);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.equal((await shop('/app.js', { method: 'HEAD' })).status, 200);
  assert.match((await shop('/food.png', { method: 'HEAD' })).headers.get('content-type'), /image\/png/);
  assert.equal((await shop('/src/schema.sql')).status, 404);

  const session = await shop('/api/session');
  assert.match(session.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal(session.headers.get('cache-control'), 'no-store');
  assert.equal((await shop('/api/session', { method: 'DELETE' })).headers.get('allow'), 'GET');
  assert.equal((await shop('/api/location', { method: 'PUT', body: {}, headers: { Origin: 'https://example.com' } })).status, 403);
  assert.equal((await shop('/api/location', { method: 'PUT', raw: '{}' })).status, 415);
  const headers = { 'Content-Type': 'application/json' };
  assert.equal((await shop('/api/location', { method: 'PUT', raw: '{', headers })).data.error.code, 'INVALID_JSON');
  assert.equal((await shop('/api/location', { method: 'PUT', raw: 'null', headers })).data.error.code, 'INVALID_INPUT');
  assert.equal((await shop('/api/location', { method: 'PUT', raw: ' '.repeat(8193), headers })).status, 413);
});
