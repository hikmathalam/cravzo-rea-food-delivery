import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";
import { asCustomer, asOrderServer, createCheckoutDatabase } from "../support/checkout-db.mjs";

test("checkout transactions, ownership, retries, expiry and six-stage records", async (t) => {
  const db = await createCheckoutDatabase();
  t.after(() => db.close());
  for (const previous of ["phase3.sql", "phase5.sql"]) {
    await db.exec(await readFile(new URL("../../supabase/tests/" + previous, import.meta.url), "utf8"));
  }

  const owner = randomUUID(), other = randomUUID(), address = randomUUID();
  const catalog = buildDemoCatalog();
  const zone = catalog.zones.find(({ slug }) => slug === "mangaluru-central");
  const dish = catalog.menu_items.find(({ slug }) => slug === "garden-biryani");
  await db.query("insert into auth.users (id,email) values ($1,'owner@example.com'), ($2,'other@example.com')", [owner, other]);
  await db.query("insert into public.addresses (id,user_id,zone_id,label,line1,postal_code) values ($1,$2,$3,'Home','58 Demo Lane','575001')",
    [address, owner, zone.id]);
  const items = [{ itemId: dish.id, quantity: 2 }];
  const review = {
    items: [{ ...items[0], name: dish.name, unitPricePaise: 22900, lineTotalPaise: 45800 }],
    totals: {
      subtotalPaise: 45800, discountPaise: 5000, deliveryChargePaise: 3000, packagingChargePaise: 1000,
      platformChargePaise: 500, simulatedTaxPaise: 2040, grandTotalPaise: 47340,
    },
  };
  const createQuery = "select public.cravzo_start_payment($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb) as data";
  const createArgs = (key, method = "card", user = owner) =>
    [user, key, method, address, zone.slug, JSON.stringify(items), "FIRST50", JSON.stringify(review)];
  const start = async (key, method, user) => (await asOrderServer(db,
    (tx) => tx.query(createQuery, createArgs(key, method, user)))).rows[0].data.id;
  const confirmQuery = "select public.cravzo_confirm_payment($1,$2,$3,$4) as data";
  const confirm = async (paymentId, action, user = owner, seconds = 30) => (await asOrderServer(db,
    (tx) => tx.query(confirmQuery, [user, paymentId, action, seconds]))).rows[0].data;
  const read = async (user, id = null) => (await asCustomer(db, user,
    (tx) => tx.query("select public.cravzo_order_views($1) as data", [id]))).rows[0].data;
  const cancel = (orderId, user = owner) =>
    asOrderServer(db, (tx) => tx.query("select public.cravzo_cancel_order($1,$2)", [user, orderId]));

  const payment = await start("demo-replay-001");
  assert.equal(await start("demo-replay-001"), payment);
  await assert.rejects(start("demo-replay-001", "upi"), /REQUEST_CHANGED/);
  await assert.rejects(start("demo-theft-001", "card", other), /ADDRESS_UNAVAILABLE/);
  await assert.rejects(confirm(payment, "approve", other), /NOT_FOUND/);
  await assert.rejects(asCustomer(db, owner, (tx) => tx.query(confirmQuery, [owner, payment, "approve", 30])), /permission denied/);
  assert.deepEqual(await confirm(payment, "decline"), { status: "declined" });
  assert.deepEqual(await read(owner), []);
  await assert.rejects(confirm(payment, "approve"), /INVALID_PAYMENT/);
  assert.deepEqual(await confirm(payment, "retry"), { status: "pending" });

  await db.query("update public.menu_items set price_paise = 23900 where id = $1", [dish.id]);
  await assert.rejects(confirm(payment, "approve"), /PRICE_CHANGED/);
  assert.deepEqual(await read(owner), []);
  await db.query("update public.menu_items set price_paise = 22900,is_available = false where id = $1", [dish.id]);
  await assert.rejects(confirm(payment, "approve"), /ITEM_UNAVAILABLE/);
  await db.query("update public.menu_items set is_available = true where id = $1", [dish.id]);
  await db.query("update public.addresses set line1 = '59 Edited Lane' where id = $1", [address]);
  await assert.rejects(confirm(payment, "approve"), /ADDRESS_CHANGED/);
  await db.query("update public.addresses set line1 = '58 Demo Lane' where id = $1", [address]);

  const [approved, duplicate] = await Promise.all([confirm(payment, "approve"), confirm(payment, "approve")]);
  assert.equal(approved.status, "approved");
  assert.deepEqual(duplicate, approved);
  assert.deepEqual(await read(other, approved.orderId), []);
  assert.deepEqual((await read(owner))[0].items, review.items);
  const [receipt] = await read(owner, approved.orderId);
  assert.equal(receipt.total_paise, 47340);
  assert.equal(receipt.stage_seconds, 30);
  assert.equal(receipt.payment_status, "paid");
  assert.deepEqual(receipt.events.map(({ status }) => status), ["placed"]);
  await assert.rejects(cancel(approved.orderId, other), /NOT_FOUND/);

  const stale = await start("demo-expired-001", "upi");
  await db.query("update public.payment_sessions set created_at = now() - interval '16 minutes', expires_at = now() - interval '1 minute' where id = $1", [stale]);
  assert.deepEqual(await confirm(stale, "approve"), { status: "expired" });
  assert.deepEqual(await confirm(stale, "retry"), { status: "expired" });
  const stopped = await start("demo-cancel-payment");
  assert.deepEqual(await confirm(stopped, "cancel"), { status: "cancelled" });
  assert.deepEqual(await confirm(stopped, "approve"), { status: "cancelled" });
  assert.equal((await read(owner)).length, 1);

  const cod = await start("demo-cash-001", "cod");
  await assert.rejects(confirm(cod, "approve"), /INVALID_PAYMENT/);
  const { orderId: cashOrder } = await confirm(cod, "confirm_cod", owner, 45);
  assert.equal((await read(owner, cashOrder))[0].payment_status, "cash_due");
  await cancel(cashOrder);
  await cancel(cashOrder);
  for (const order of [approved.orderId, cashOrder]) {
    await db.query("select public.cravzo_sync_order(o, placed_at + interval '30 minutes') from public.orders o where id = $1", [order]);
  }
  assert.deepEqual((await read(owner, cashOrder))[0].events.map(({ status }) => status), ["placed", "cancelled"]);
  assert.deepEqual((await read(owner, approved.orderId))[0].events.map(({ status }) => status),
    ["placed", "confirmed", "preparing", "picked_up", "out_for_delivery", "delivered"]);
  await assert.rejects(cancel(approved.orderId), /CANCELLATION_CLOSED/);

  const original = (await read(owner, approved.orderId))[0];
  await db.query("update public.menu_items set name = 'Changed demo name',price_paise = 999 where id = $1", [dish.id]);
  assert.deepEqual((await read(owner, approved.orderId))[0], original);
});
