"use client";

import { clearBasket, readBasket } from "@/features/cart/basket";

// A payment may clear only the cart revision confirmed in this tab.
const paymentCartKey = (id: string) => "cravzo:payment-cart:" + id;

export function linkPaymentToCart(id: string, revision: string) {
  try { window.sessionStorage.setItem(paymentCartKey(id), revision); }
  catch { /* A checked-out order is still usable when browser storage is blocked. */ }
}

export function clearPaidCart(id: string) {
  const key = paymentCartKey(id);
  try {
    const revision = window.sessionStorage.getItem(key);
    const basket = readBasket();
    if (revision && basket?.revision === revision) clearBasket(basket);
    window.sessionStorage.removeItem(key);
  } catch { /* Keep the cart if ownership of its current revision cannot be confirmed. */ }
}
