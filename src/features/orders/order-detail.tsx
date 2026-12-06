"use client";

import { Check, Circle, PackageCheck, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bill } from "@/features/cart/cart-contents";
import { orderCommand, requestOrder } from "./client";
import { methods, orderStages, stageNames } from "./contract";
import { formatOrderTime } from "./format";
import { ReorderButton } from "./reorder";
import type { OrderView } from "./tracking";

export function OrderDetail({ initial }: { initial: OrderView }) {
  const [order, setOrder] = useState(initial);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const path = "/api/orders/" + order.id;

  useEffect(() => {
    if (order.refreshAfterMs === null) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const result = await requestOrder<{ order: OrderView }>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setOrder((current) => current.status === "cancelled" ? current : result.order);
        setError("");
        setRefresh(0);
      } catch {
        if (controller.signal.aborted) return;
        setError("Tracking is temporarily unavailable. We’ll check again shortly.");
        timer = window.setTimeout(poll, 5000);
      }
    }
    timer = window.setTimeout(poll, refresh ? 0 : order.refreshAfterMs);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [order, path, refresh]);

  async function cancel() {
    if (!window.confirm("Cancel this demo order?")) return;
    setCancelling(true);
    setError("");
    try {
      const result = await requestOrder<{ order: OrderView }>(path + "/cancel", orderCommand());
      setOrder(result.order);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cancellation is unavailable.");
      const latest = await requestOrder<{ order: OrderView }>(path).catch(() => null);
      if (latest) setOrder(latest.order);
    } finally {
      setCancelling(false);
    }
  }

  const displayedStages = order.status === "cancelled"
    ? orderStages.filter((step) => order.events.some(({ status }) => status === step))
    : orderStages;
  const events = new Map(order.events.map((event) => [event.status, event.occurredAt]));

  return (
    <>
      <div className="tracking-banner">
        <div className="tracking-icon"><Truck aria-hidden="true" size={29} /></div>
        <div>
          <p>Simulated delivery</p>
          <h2 role="status">{stageNames[order.status]}</h2>
          {order.estimatedAt && <p>Estimated delivery {formatOrderTime(order.estimatedAt)} IST</p>}
        </div>
      </div>
      <div className="purchase-layout">
        <section className="cart-card" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading">Delivery timeline</h2>
          <ol className="delivery-timeline">
            {displayedStages.map((step) => (
              <li key={step} className={events.has(step) ? "timeline-completed" : "timeline-waiting"}
                aria-current={order.status === step ? "step" : undefined}>
                {events.has(step) ? <Check size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                <div><strong>{stageNames[step]}</strong>{events.has(step) && <small>{formatOrderTime(events.get(step)!)} IST</small>}</div>
              </li>
            ))}
            {order.status === "cancelled" && <li aria-current="step" className="timeline-cancelled">
              <PackageCheck size={18} aria-hidden="true" /><div><strong>Cancelled</strong>
                {events.has("cancelled") && <small>{formatOrderTime(events.get("cancelled")!)} IST</small>}</div>
            </li>}
          </ol>
          {error && <div><p className="cart-conflict" role="alert">{error}</p>
            {order.refreshAfterMs !== null && <button className="text-link" type="button" onClick={() => setRefresh((value) => value + 1)}>Refresh tracking</button>}</div>}
          {order.cancelAllowed && <button className="secondary-action purchase-add" type="button" onClick={cancel} disabled={cancelling}>
            {cancelling ? "Cancelling…" : "Cancel order"}
          </button>}
        </section>
        <section className="cart-card" aria-labelledby="receipt-heading">
          <h2 id="receipt-heading">Order receipt</h2>
          <h3>{order.restaurantName}</h3>
          <p>{[order.address.line1, order.address.line2, order.zoneName, order.address.postalCode].filter(Boolean).join(", ")}</p>
          <p className="cart-note">{order.paymentMethod ? methods[order.paymentMethod] : "Demo payment"} ·
            {order.paymentStatus === "cash_due" ? " Cash due" : " Paid in simulation"}</p>
          <ul className="purchase-items">{order.items.map(({ itemId, quantity, name }) => <li key={itemId}>{quantity} × {name}</li>)}</ul>
          <Bill totals={order.totals} />
          <ReorderButton id={order.id} />
        </section>
      </div>
      <Link className="text-link purchase-history" href="/orders">Order history</Link>
    </>
  );
}
