"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearPaidCart } from "./payment-cart";
import { formatPaise } from "@/features/discovery/catalog";
import { orderCommand, requestOrder } from "./client";
import { methods, type PaymentAction, type PaymentResult, type PaymentView } from "./contract";
import { formatOrderTime } from "./format";

function showOrder(payment: PaymentView, orderId: string) {
  clearPaidCart(payment.id);
  window.location.replace("/orders/" + orderId);
}

export function Payment({ payment, serverTime }: { payment: PaymentView; serverTime: number }) {
  const [status, setStatus] = useState(payment.status);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const expiresAt = Date.parse(payment.expires_at);

  useEffect(() => {
    if (payment.orderId) showOrder(payment, payment.orderId);
  }, [payment]);

  useEffect(() => {
    if (status !== "pending" && status !== "declined") return;
    const timer = window.setTimeout(() => window.location.reload(), Math.max(1500, expiresAt - serverTime + 250));
    return () => window.clearTimeout(timer);
  }, [expiresAt, serverTime, status]);

  async function act(action: PaymentAction) {
    if (waiting) return;
    setWaiting(true);
    setError("");
    try {
      const result = await requestOrder<PaymentResult>("/api/payment/confirm", orderCommand({ paymentId: payment.id, action }));
      if (result.orderId) {
        showOrder(payment, result.orderId);
        return;
      }
      setStatus(result.status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment is unavailable.");
    }
    setWaiting(false);
  }

  return (
    <div className="purchase-layout">
      <section className="cart-card purchase-payment" aria-labelledby="payment-method">
        <h2 id="payment-method">{methods[payment.payment_method]}</h2>
        <p>Use these controls to simulate a payment outcome.</p>
        <p className="cart-note">Session expires {formatOrderTime(payment.expires_at)} IST.</p>
        {payment.orderId && <p role="status">Opening your confirmed order…</p>}
        {status === "expired" && <p role="status">This payment session expired. Return to checkout to start again.</p>}
        {status === "cancelled" && <p role="status">Demo payment cancelled. Your cart is saved.</p>}
        {status === "declined" && <p role="alert" className="cart-conflict">Demo payment failed. Your cart is saved.</p>}
        <div className="purchase-actions">
          {status === "pending" && payment.payment_method === "cod" &&
            <button className="action-link" type="button" disabled={waiting} onClick={() => act("confirm_cod")}>Confirm cash on delivery</button>}
          {status === "pending" && payment.payment_method !== "cod" && <>
            <button className="action-link" type="button" disabled={waiting} onClick={() => act("approve")}>Simulate successful payment</button>
            <button className="secondary-action" type="button" disabled={waiting} onClick={() => act("decline")}>Simulate failed payment</button>
          </>}
          {status === "declined" && <button className="action-link" type="button" disabled={waiting} onClick={() => act("retry")}>Retry payment</button>}
          {(status === "pending" || status === "declined") &&
            <button className="secondary-action" type="button" disabled={waiting} onClick={() => act("cancel")}>Cancel payment</button>}
          {waiting && <span role="status">Processing demo payment…</span>}
        </div>
        {error && <p className="cart-conflict" role="alert">{error}</p>}
        <Link className="text-link" href="/checkout">Back to checkout</Link>
        {payment.orderId && <Link className="action-link" href={"/orders/" + payment.orderId}>View order</Link>}
      </section>
      <section className="cart-card" aria-label="Payment summary">
        <h2>{payment.restaurant_name}</h2>
        <p>{[payment.address_snapshot.line1, payment.zone_name, payment.address_snapshot.postalCode].filter(Boolean).join(", ")}</p>
        <ul className="purchase-items">{payment.items_snapshot.map((item) =>
          <li key={item.itemId}><span>{item.quantity} × {item.name}</span><strong>{formatPaise(item.lineTotalPaise)}</strong></li>)}</ul>
        <p className="purchase-total"><span>Order total</span><strong>{formatPaise(payment.total_paise)}</strong></p>
      </section>
    </div>
  );
}
