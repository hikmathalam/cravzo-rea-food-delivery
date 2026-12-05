import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { defaultLocation, seed } from './seed.js';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const deliveryFee = 3500;
const stages = ['PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export class ApiError extends Error {
  constructor(status, code, message, state) {
    super(message);
    this.status = status;
    this.code = code;
    this.state = state;
  }
}

function invalid(message) {
  throw new ApiError(400, 'INVALID_INPUT', message);
}

function notFound(message) {
  throw new ApiError(404, 'NOT_FOUND', message);
}

export function openStore({ filename, clock = Date.now, stageMs = 15000 }) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename, { enableForeignKeyConstraints: true });
  db.exec('PRAGMA busy_timeout = 3000');
  db.exec(schema);
  seed(db);

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function session(cookie) {
    if (cookie && db.prepare('SELECT id FROM sessions WHERE id = ?').get(cookie)) {
      return { id: cookie, fresh: false };
    }
    const id = randomUUID();
    db.prepare('INSERT INTO sessions (id, location_id) VALUES (?, ?)').run(id, defaultLocation);
    return { id, fresh: true };
  }

  function locations() {
    return db.prepare('SELECT id, name FROM locations ORDER BY name').all();
  }

  function restaurants(sessionId) {
    return db.prepare(`
      SELECT r.id, r.name, r.cuisine, r.description, r.art, r.eta_minutes AS etaMinutes, r.rating
      FROM restaurants r JOIN restaurant_locations z ON z.restaurant_id = r.id
      JOIN sessions s ON s.location_id = z.location_id
      WHERE s.id = ? ORDER BY r.rowid
    `).all(sessionId);
  }

  function restaurantMenu(sessionId, restaurantId) {
    const restaurant = restaurants(sessionId).find((entry) => entry.id === restaurantId);
    if (!restaurant) notFound('This kitchen does not deliver to your selected zone.');
    const items = db.prepare(`
      SELECT id, category, name, description, price_paise AS pricePaise, available
      FROM menu_items WHERE restaurant_id = ? ORDER BY rowid
    `).all(restaurantId).map((item) => ({ ...item, available: Boolean(item.available) }));
    return { restaurant, items };
  }

  function search(sessionId, query) {
    const term = query.trim().toLowerCase();
    if (query.trim().length > 80) invalid('Use 80 characters or fewer to search.');
    if (!term) return { restaurants: [], dishes: [] };

    const restaurantMatches = restaurants(sessionId).filter((restaurant) =>
      restaurant.name.toLowerCase().includes(term) || restaurant.cuisine.toLowerCase().includes(term));
    const dishes = db.prepare(`
      SELECT m.id, m.name, m.price_paise AS pricePaise, r.id AS restaurantId,
             r.name AS restaurantName, r.art
      FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id
      JOIN restaurant_locations z ON z.restaurant_id = r.id
      JOIN sessions s ON s.location_id = z.location_id
      WHERE s.id = ? AND m.available = 1 ORDER BY m.name
    `).all(sessionId).filter((dish) => dish.name.toLowerCase().includes(term));
    return { restaurants: restaurantMatches, dishes };
  }

  function state(sessionId) {
    const active = db.prepare(`
      SELECT l.id, l.name, s.revision FROM sessions s JOIN locations l ON l.id = s.location_id
      WHERE s.id = ?
    `).get(sessionId);
    const rows = db.prepare(`
      SELECT m.id, m.name, m.available, m.restaurant_id AS restaurantId, r.name AS restaurantName,
             c.quantity, c.unit_price_paise AS unitPricePaise
      FROM cart_items c JOIN menu_items m ON m.id = c.item_id
      JOIN restaurants r ON r.id = m.restaurant_id WHERE c.session_id = ? ORDER BY m.rowid
    `).all(sessionId);
    const items = rows.map(({ id, name, available, quantity, unitPricePaise }) =>
      ({ id, name, available: Boolean(available), quantity, unitPricePaise,
        lineTotalPaise: quantity * unitPricePaise }));
    const subtotalPaise = items.reduce((total, item) => total + item.lineTotalPaise, 0);
    const deliveryFeePaise = items.length ? deliveryFee : 0;
    return {
      location: { id: active.id, name: active.name },
      cart: {
        revision: active.revision, restaurantId: rows[0]?.restaurantId ?? null,
        restaurantName: rows[0]?.restaurantName ?? null,
        items, subtotalPaise, deliveryFeePaise, totalPaise: subtotalPaise + deliveryFeePaise,
      },
    };
  }

  function validateRevision(revision) {
    if (!Number.isSafeInteger(revision) || revision < 0) invalid('A valid cart revision is required.');
  }

  function requireCurrent(current, revision) {
    if (current.cart.revision !== revision) {
      throw new ApiError(409, 'STALE_CART', 'Your cart changed. Review the latest cart and try again.', current);
    }
  }

  function clearCart(sessionId) {
    db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(sessionId);
  }

  function changeLocation(sessionId, { locationId, revision, confirmClear }) {
    validateRevision(revision);
    if (typeof locationId !== 'string' || (confirmClear !== undefined && typeof confirmClear !== 'boolean')) {
      invalid('Select a valid delivery zone.');
    }
    return transaction(() => {
      const current = state(sessionId);
      requireCurrent(current, revision);
      if (!db.prepare('SELECT id FROM locations WHERE id = ?').get(locationId)) invalid('Unknown delivery zone.');
      if (current.location.id === locationId) return current;
      if (current.cart.items.length && !confirmClear) {
        throw new ApiError(409, 'CONFIRM_LOCATION_CHANGE', 'Changing zones clears your current cart.', current);
      }
      clearCart(sessionId);
      db.prepare('UPDATE sessions SET location_id = ?, revision = revision + 1 WHERE id = ?')
        .run(locationId, sessionId);
      return state(sessionId);
    });
  }

  function setCartItem(sessionId, itemId, { quantity, revision, replaceCart }) {
    validateRevision(revision);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 9 ||
      (replaceCart !== undefined && typeof replaceCart !== 'boolean')) {
      invalid('Choose a whole quantity from 0 to 9.');
    }
    return transaction(() => {
      const current = state(sessionId);
      requireCurrent(current, revision);
      const item = db.prepare(`
        SELECT id, restaurant_id AS restaurantId, price_paise AS pricePaise, available
        FROM menu_items WHERE id = ?
      `).get(itemId);
      if (!item) notFound('Menu item not found.');
      const previous = current.cart.items.find((line) => line.id === itemId);
      if (quantity === 0) {
        if (!previous) return current;
        db.prepare('DELETE FROM cart_items WHERE session_id = ? AND item_id = ?').run(sessionId, itemId);
      } else {
        const served = db.prepare(`
          SELECT 1 FROM restaurant_locations WHERE restaurant_id = ? AND location_id = ?
        `).get(item.restaurantId, current.location.id);
        if (!item.available || !served) {
          throw new ApiError(409, 'ITEM_UNAVAILABLE', 'This item is unavailable in your delivery zone.', current);
        }
        if (current.cart.restaurantId && current.cart.restaurantId !== item.restaurantId) {
          if (!replaceCart) {
            throw new ApiError(409, 'CONFIRM_CART_REPLACEMENT', 'This item is from a different kitchen. Replace your cart?', current);
          }
          clearCart(sessionId);
        }
        if (previous?.quantity === quantity && previous.unitPricePaise === item.pricePaise) return current;
        db.prepare(`
          INSERT INTO cart_items VALUES (?, ?, ?, ?)
          ON CONFLICT (session_id, item_id) DO UPDATE SET quantity = excluded.quantity,
            unit_price_paise = excluded.unit_price_paise
        `).run(sessionId, itemId, quantity, item.pricePaise);
      }
      db.prepare('UPDATE sessions SET revision = revision + 1 WHERE id = ?').run(sessionId);
      return state(sessionId);
    });
  }

  function orderSummary(row) {
    const elapsed = Math.max(0, clock() - row.created_ms);
    const stage = Math.min(stages.length - 1, Math.floor(elapsed / row.stage_ms));
    return {
      id: row.id, restaurantName: row.restaurant_name, locationName: row.location_name,
      address: row.address, subtotalPaise: row.subtotal_paise, deliveryFeePaise: row.delivery_fee_paise,
      totalPaise: row.total_paise, createdAt: new Date(row.created_ms).toISOString(),
      status: stages[stage], refreshAfterMs: stage === stages.length - 1 ? null : Math.min(3000, row.stage_ms - elapsed % row.stage_ms),
    };
  }

  function order(sessionId, id) {
    const row = db.prepare('SELECT * FROM orders WHERE id = ? AND session_id = ?').get(id, sessionId);
    if (!row) notFound('Order not found in this browser session.');
    const items = db.prepare(`
      SELECT item_id AS id, name, quantity, unit_price_paise AS unitPricePaise,
             quantity * unit_price_paise AS lineTotalPaise
      FROM order_items WHERE order_id = ? ORDER BY rowid
    `).all(id);
    return { ...orderSummary(row), items };
  }

  function orders(sessionId) {
    return db.prepare('SELECT * FROM orders WHERE session_id = ? ORDER BY created_ms DESC, rowid DESC')
      .all(sessionId).map(orderSummary);
  }

  function checkout(sessionId, key, { revision, address, paymentOutcome }) {
    validateRevision(revision);
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) invalid('A valid Idempotency-Key is required.');
    const destination = typeof address === 'string' ? address.trim() : '';
    if (destination.length < 5 || destination.length > 160 || /[\x00-\x1f\x7f]/.test(destination)) {
      invalid('Enter a fictional address between 5 and 160 characters.');
    }
    if (!['approved', 'declined'].includes(paymentOutcome)) invalid('Choose a simulated payment outcome.');
    const fingerprint = createHash('sha256').update(JSON.stringify([revision, destination, paymentOutcome])).digest('hex');
    const result = transaction(() => {
      const existing = db.prepare(`
        SELECT id, request_fingerprint FROM orders WHERE session_id = ? AND idempotency_key = ?
      `).get(sessionId, key);
      if (existing) {
        if (existing.request_fingerprint !== fingerprint) {
          throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This checkout key was already used for another request.');
        }
        return { id: existing.id, replay: true };
      }

      const current = state(sessionId);
      requireCurrent(current, revision);
      const cart = current.cart;
      if (!cart.items.length) throw new ApiError(409, 'EMPTY_CART', 'Add a dish before checking out.', current);
      const liveItems = db.prepare(`
        SELECT m.id, m.price_paise AS pricePaise, m.available, z.location_id
        FROM cart_items c JOIN menu_items m ON m.id = c.item_id
        LEFT JOIN restaurant_locations z ON z.restaurant_id = m.restaurant_id AND z.location_id = ?
        WHERE c.session_id = ?
      `).all(current.location.id, sessionId);
      if (liveItems.some((item) => !item.available || !item.location_id)) {
        throw new ApiError(409, 'ITEM_UNAVAILABLE', 'An item in your cart is no longer available. Remove it to continue.', current);
      }
      const prices = new Map(liveItems.map((item) => [item.id, item.pricePaise]));
      if (cart.items.some((item) => prices.get(item.id) !== item.unitPricePaise)) {
        const update = db.prepare('UPDATE cart_items SET unit_price_paise = ? WHERE session_id = ? AND item_id = ?');
        for (const item of liveItems) update.run(item.pricePaise, sessionId, item.id);
        db.prepare('UPDATE sessions SET revision = revision + 1 WHERE id = ?').run(sessionId);
        return { changedState: state(sessionId) };
      }
      if (paymentOutcome === 'declined') {
        throw new ApiError(422, 'PAYMENT_DECLINED', 'The simulated payment was declined. You can try again.', current);
      }

      const id = randomUUID();
      db.prepare(`
        INSERT INTO orders (id, session_id, idempotency_key, request_fingerprint, restaurant_name, location_name,
          address, subtotal_paise, delivery_fee_paise, total_paise, created_ms, stage_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, sessionId, key, fingerprint, cart.restaurantName, current.location.name, destination,
        cart.subtotalPaise, cart.deliveryFeePaise, cart.totalPaise, clock(), stageMs);
      const addLine = db.prepare('INSERT INTO order_items VALUES (?, ?, ?, ?, ?)');
      for (const item of cart.items) addLine.run(id, item.id, item.name, item.quantity, item.unitPricePaise);
      clearCart(sessionId);
      db.prepare('UPDATE sessions SET revision = revision + 1 WHERE id = ?').run(sessionId);
      return { id, replay: false };
    });
    if (result.changedState) {
      throw new ApiError(409, 'PRICE_CHANGED', 'Menu prices changed. Review your updated total and submit again.', result.changedState);
    }
    return { order: order(sessionId, result.id), replay: result.replay };
  }

  return {
    session, locations, restaurants, restaurantMenu, search, state, changeLocation,
    setCartItem, checkout, order, orders, close: () => db.close(),
  };
}
