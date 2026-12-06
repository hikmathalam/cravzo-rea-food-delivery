import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentSession } from "@/features/auth/session";
import { priceCart } from "@/features/cart/price-cart";
import { loadPricingRules } from "@/features/cart/data";
import { getDiscovery } from "@/features/discovery/data";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { checkoutInput, orderRecord, paymentInput, paymentResult, paymentView } from "./contract";
import { parseStageSeconds, presentOrder } from "./tracking";

const failures: Record<string, [number, string]> = {
  AUTH_REQUIRED: [401, "Sign in to continue."],
  INVALID_CHECKOUT: [400, "Confirm the checkout details and try again."],
  INVALID_CART: [400, "Review the dishes and quantities in your cart."],
  INVALID_PAYMENT: [409, "That action is unavailable for this payment session."],
  NOT_FOUND: [404, "This record is unavailable."],
  ITEM_UNAVAILABLE: [409, "A dish or restaurant is unavailable for this area. Review your cart."],
  MULTIPLE_RESTAURANTS: [409, "Keep dishes from one restaurant in your cart."],
  INVALID_COUPON: [409, "Remove or update the demo promo code before checkout."],
  PRICE_CHANGED: [409, "Prices or menu details changed. Review the latest bill before confirming again."],
  REQUEST_CHANGED: [409, "Your checkout details changed. Review them before trying again."],
  ADDRESS_UNAVAILABLE: [409, "Choose a saved address in the current delivery area."],
  ADDRESS_CHANGED: [409, "The saved address changed. Review your delivery details in checkout."],
  CANCELLATION_CLOSED: [409, "Cancellation is available until the kitchen starts preparing your order."],
  PRICING_UNAVAILABLE: [503, "Current prices are unavailable. Try again shortly."],
  SERVICE_UNAVAILABLE: [503, "Order services are unavailable. Try again shortly."],
};

export class OrderFailure extends Error {
  constructor(readonly code: string, readonly status: number, message: string) { super(message); }
}

export function fail(code: string): never {
  const [status, message] = failures[code] ?? failures.SERVICE_UNAVAILABLE;
  throw new OrderFailure(code, status, message);
}

async function serverRpc(name: string, data: Record<string, unknown>) {
  const config = getPublicSupabaseConfig();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (config.status !== "configured" || !key || !/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) fail("SERVICE_UNAVAILABLE");

  const response = await fetch(new URL("/rest/v1/rpc/" + name, config.url), {
    method: "POST", headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify(data), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) fail(typeof payload?.message === "string" && Object.hasOwn(failures, payload.message)
    ? payload.message : "SERVICE_UNAVAILABLE");
  return payload;
}

export async function orderSession() {
  const session = await getCurrentSession();
  if (!session) fail("AUTH_REQUIRED");
  return session;
}

export async function startCheckout(input: z.infer<typeof checkoutInput>) {
  const { user } = await orderSession();
  const { zone } = await getDiscovery("fresh");
  if (zone?.slug !== input.cart.location) fail("ADDRESS_UNAVAILABLE");
  const { cart, addressId, method, requestKey, review } = input;
  return z.object({ id: z.uuid() }).parse(await serverRpc("cravzo_start_payment", {
    p_owner: user.id, p_key: requestKey, p_method: method, p_address: addressId, p_location: cart.location,
    p_items: cart.items.toSorted((a, b) => a.itemId.localeCompare(b.itemId)),
    p_coupon: cart.coupon || null,
    p_review: { ...review, items: review.items.toSorted((a, b) => a.itemId.localeCompare(b.itemId)) },
  }));
}

export async function updatePayment(input: z.infer<typeof paymentInput>) {
  const { user } = await orderSession();
  return paymentResult.parse(await serverRpc("cravzo_confirm_payment", {
    p_owner: user.id, p_id: input.paymentId, p_action: input.action,
    p_stage_seconds: parseStageSeconds(process.env.ORDER_SIM_SECONDS),
  }));
}

export async function readPayment(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.rpc("cravzo_payment_view", { p_id: id });
  if (error) fail("SERVICE_UNAVAILABLE");
  return data === null ? null : paymentView.parse(data);
}

export async function readOrders(supabase: SupabaseClient, id?: string) {
  const { data, error } = await supabase.rpc("cravzo_order_views", { p_id: id ?? null });
  if (error) fail("SERVICE_UNAVAILABLE");
  const now = Date.now();
  return z.array(orderRecord).parse(data).map((order) => presentOrder(order, now));
}

export async function cancelOrder(id: string) {
  const { user, supabase } = await orderSession();
  await serverRpc("cravzo_cancel_order", { p_owner: user.id, p_id: id });
  const [order] = await readOrders(supabase, id);
  if (!order) fail("NOT_FOUND");
  return { order };
}

export async function reorder(id: string) {
  const { supabase } = await orderSession();
  const [order] = await readOrders(supabase, id);
  if (!order) fail("NOT_FOUND");
  const { catalog, zone, source } = await getDiscovery("fresh");
  if (!catalog || !zone || source !== "supabase") fail("PRICING_UNAVAILABLE");
  const restaurant = catalog.restaurants.find(({ id }) => id === order.restaurantId);
  const items = order.items.map(({ itemId, quantity }) => ({ itemId, quantity }));
  const quote = priceCart({ items, location: zone.slug }, catalog, await loadPricingRules(source));
  if (!restaurant || !items.length || !quote.totals || quote.errors.length || quote.conflicts.length) {
    throw new OrderFailure("ITEM_UNAVAILABLE", 409, quote.conflicts[0]?.message ?? "The original dishes are unavailable for this area.");
  }
  return {
    basket: {
      zone: zone.slug, restaurant: { id: restaurant.id, name: restaurant.name, slug: restaurant.slug },
      items: quote.items.map(({ itemId, name, quantity }) => ({ id: itemId, name, quantity })),
    },
  };
}
