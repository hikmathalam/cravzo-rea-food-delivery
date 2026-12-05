"use client";

import { useEffect, useState } from "react";
import type { Basket } from "./basket";
import { emptyQuote, type CartInput, type CartPriceResponse } from "./contract";

export function useCartPrice(basket: Basket | null, location: string | null) {
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState<{ body: string; revision: number; basketRevision?: string; quote: CartPriceResponse } | null>(null);
  const body = basket && location ? JSON.stringify({
    items: basket.items.map(({ id, quantity }) => ({ itemId: id, quantity })),
    location,
    coupon: basket.coupon,
  } satisfies CartInput) : "";
  const basketRevision = basket?.revision;
  const quote = body && response?.body === body && response.revision === revision && response.basketRevision === basketRevision
    ? response.quote : null;

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetch("/api/cart/price", {
          method: "POST", headers: { "content-type": "application/json" }, body, signal: controller.signal,
        });
        const quote: CartPriceResponse = await result.json();
        if (!quote || !Array.isArray(quote.items) || !Array.isArray(quote.errors) || !Array.isArray(quote.conflicts)) {
          throw new Error("Invalid cart pricing response.");
        }
        if (!controller.signal.aborted) setResponse({ body, revision, basketRevision, quote });
      } catch {
        if (!controller.signal.aborted) setResponse({ body, revision, basketRevision, quote: emptyQuote([{
          code: "PRICING_UNAVAILABLE", message: "Current prices are unavailable. Try refreshing your cart.",
        }]) });
      }
    }
    void load();
    return () => controller.abort();
  }, [body, revision, basketRevision]);

  useEffect(() => {
    if (!body) return;
    const revalidate = () => setRevision((value) => value + 1);
    window.addEventListener("focus", revalidate);
    return () => window.removeEventListener("focus", revalidate);
  }, [body]);

  return { quote, pending: Boolean(body && !quote), refresh: () => setRevision((value) => value + 1) };
}
