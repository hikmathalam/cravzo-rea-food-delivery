"use client";

import { useState } from "react";
import { readBasket, replaceBasket, type Basket } from "@/features/cart/basket";
import { orderCommand, requestOrder } from "./client";

export function ReorderButton({ id }: { id: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function reorder() {
    const original = readBasket();
    if (original && !window.confirm("Replace your current cart with these dishes?")) return;
    setPending(true);
    setError("");
    try {
      const { basket } = await requestOrder<{ basket: Basket }>("/api/orders/" + id + "/reorder", orderCommand());
      if (readBasket() !== original) throw new Error("Your cart changed while checking the menu. Review it before reordering.");
      replaceBasket(basket);
      window.location.assign("/cart");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "These dishes are unavailable.");
      setPending(false);
    }
  }
  return <div className="purchase-reorder">
    <button type="button" className="secondary-action" onClick={reorder} disabled={pending}>{pending ? "Checking menu…" : "Reorder"}</button>
    {error && <p className="cart-conflict" role="alert">{error}</p>}
  </div>;
}
