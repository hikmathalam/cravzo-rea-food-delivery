"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import type { MenuItem, Restaurant } from "@/features/discovery/catalog";
import { cartQuantity, maxCartLines, maxCartQuantity } from "./contract";

const key = "cravzo-discovery-basket-v1";
const event = "cravzo:basket";
// Keep Phase 4 carts readable. Its stored unit prices are discarded by the schema.
const lineSchema = z.object({ id: z.uuid(), name: z.string(), quantity: cartQuantity });
const basketSchema = z.object({
  zone: z.string(),
  restaurant: z.object({ id: z.uuid(), name: z.string(), slug: z.string() }),
  items: z.array(lineSchema).min(1).max(maxCartLines),
  coupon: z.string().max(32).optional(),
  revision: z.uuid().optional(),
});

export type Basket = z.infer<typeof basketSchema>;
let lastRaw: string | null | undefined;
let snapshot: Basket | null = null;
let storageDisabled = false;
let memory: string | null = null;

export function readBasket() {
  if (!storageDisabled) {
    try { memory = window.localStorage.getItem(key); }
    catch { storageDisabled = true; }
  }
  if (lastRaw === memory) return snapshot;

  lastRaw = memory;
  try {
    const parsed = basketSchema.safeParse(memory ? JSON.parse(memory) : null);
    snapshot = parsed.success ? parsed.data : null;
  } catch {
    snapshot = null;
  }
  return snapshot;
}

function subscribe(receive: () => void) {
  window.addEventListener(event, receive);
  window.addEventListener("storage", receive);
  return () => {
    window.removeEventListener(event, receive);
    window.removeEventListener("storage", receive);
  };
}

function persist(value: Basket | null) {
  memory = value ? JSON.stringify({ ...value, revision: crypto.randomUUID() }) : null;
  if (!storageDisabled) {
    try {
      if (memory) window.localStorage.setItem(key, memory);
      else window.localStorage.removeItem(key);
    } catch {
      storageDisabled = true;
    }
  }
  window.dispatchEvent(new Event(event));
}

export function useBasket() {
  return useSyncExternalStore(subscribe, readBasket, () => null);
}

const subscribeOnHydration = () => () => {};
export function useBasketReady() {
  return useSyncExternalStore(subscribeOnHydration, () => true, () => false);
}

export function checkoutBasketRevision(expected: Basket) {
  const basket = readBasket();
  if (basket !== expected) return undefined;
  if (basket.revision) return basket.revision;

  // Upgrade carts persisted by earlier versions before starting checkout.
  persist(basket);
  return readBasket()?.revision;
}

export function useBasketCount() {
  return useSyncExternalStore(subscribe, () => countBasket(readBasket()), () => 0);
}

export function countBasket(basket: Basket | null) {
  return basket?.items.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
}

export function clearBasket(confirmed?: Basket | null) {
  if (confirmed === undefined || readBasket() === confirmed) persist(null);
}

export function replaceBasket(basket: Basket) {
  persist(basketSchema.parse(basket));
}

export function editBasketLine(itemId: string, action: "increase" | "decrease" | "remove") {
  const basket = readBasket();
  const line = basket?.items.find(({ id }) => id === itemId);
  if (!basket || !line) return;

  const quantity = action === "remove" ? 0 : line.quantity + (action === "increase" ? 1 : -1);
  if (quantity > maxCartQuantity) return;

  const items = quantity === 0 ? basket.items.filter(({ id }) => id !== itemId)
    : basket.items.map((entry) => entry.id === itemId ? { ...entry, quantity } : entry);
  persist(items.length ? { ...basket, items } : null);
}

export function setBasketCoupon(coupon: string) {
  const basket = readBasket();
  if (basket) persist({ ...basket, coupon: coupon.trim().toUpperCase() || undefined });
}

export function addDish(zone: string, restaurant: Pick<Restaurant, "id" | "name" | "slug">, item: MenuItem) {
  if (!item.is_available || item.restaurant_id !== restaurant.id) return "This dish is unavailable.";

  const basket = readBasket();
  const sameRestaurant = basket?.restaurant.id === restaurant.id;
  if (basket && !sameRestaurant &&
    !window.confirm(`Replace your cart from ${basket.restaurant.name} with dishes from ${restaurant.name}?`)) {
    return "Your cart was kept.";
  }

  const items = sameRestaurant ? basket.items : [];
  const line = items.find(({ id }) => id === item.id);
  if (line?.quantity === maxCartQuantity || (!line && items.length === maxCartLines)) return "Your cart is at its limit.";
  const next = line
    ? items.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
    : [...items, { id: item.id, name: item.name, quantity: 1 }];
  persist({ zone, restaurant, items: next, coupon: sameRestaurant ? basket.coupon : undefined });
  return `${item.name} added to your cart.`;
}
