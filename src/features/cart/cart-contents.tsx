"use client";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useId, useState } from "react";
import { formatPaise } from "@/features/discovery/catalog";
import { clearBasket, countBasket, editBasketLine, setBasketCoupon, useBasket, useBasketReady } from "./basket";
import { maxCartQuantity, type CartTotals } from "./contract";
import { useCartPrice } from "./use-cart-price";

function CouponForm({ coupon, onApply }: { coupon: string; onApply: (code: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState(coupon);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply(draft.trim().toUpperCase());
  }
  return (
    <div className="cart-coupon">
      <form onSubmit={submit} className="cart-coupon-form">
        <label htmlFor={id}>Demo promo code</label>
        <div>
          <input id={id} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={32} placeholder="FIRST50" autoComplete="off" />
          <button className="secondary-action" type="submit" disabled={!draft.trim()}>Apply</button>
        </div>
      </form>
      {coupon && <button className="text-link" type="button" onClick={() => onApply("")}>Remove promo code</button>}
    </div>
  );
}

export function Bill({ totals }: { totals: CartTotals }) {
  const rows = [
    ["Food subtotal", formatPaise(totals.subtotalPaise)],
    ["Promo discount", totals.discountPaise ? `−${formatPaise(totals.discountPaise)}` : formatPaise(0)],
    ["Delivery charge", totals.deliveryChargePaise ? formatPaise(totals.deliveryChargePaise) : "Free"],
    ["Packaging charge", formatPaise(totals.packagingChargePaise)],
    ["Platform charge", formatPaise(totals.platformChargePaise)],
    ["Simulated tax", formatPaise(totals.simulatedTaxPaise)],
  ];
  return (
    <>
      <dl className="cart-bill">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        <div className="cart-grand-total"><dt>Grand total</dt><dd>{formatPaise(totals.grandTotalPaise)}</dd></div>
      </dl>
      <p className="text-sm text-muted">Cravzo demo fees and tax simulation.</p>
    </>
  );
}

export function CartContents({ zone, compact = false, onNavigate }: {
  zone: string | null; compact?: boolean; onNavigate?: () => void;
}) {
  const basket = useBasket();
  const cartReady = useBasketReady();
  const { quote, pending, refresh } = useCartPrice(basket, zone);
  const count = countBasket(basket);
  const priced = new Map(quote?.items.map((item) => [item.itemId, item]));
  const conflicts = new Map(quote?.conflicts.map((conflict) => [conflict.itemId, conflict]));
  const coupon = basket?.coupon ?? "";

  if (!cartReady) return <p className="search-loading" role="status">Loading your cart…</p>;

  if (!basket) return (
    <div className="empty-panel">
      <ShoppingBag aria-hidden="true" size={34} />
      <h2>Your cart is empty</h2>
      <p>Add a dish from a restaurant menu to start.</p>
      <Link className="action-link" href="/restaurants" onClick={onNavigate}>Browse restaurants</Link>
    </div>
  );

  return (
    <div className={compact ? "cart-content cart-content-compact" : "cart-content"}>
      <section className="cart-card" aria-label="Cart items">
        <div className="cart-section-heading">
          <div>
            <h2>{basket.restaurant.name}</h2>
            <p role="status">{count} {count === 1 ? "item" : "items"}</p>
          </div>
          <button className="text-link" type="button" onClick={() => clearBasket()}>Clear cart</button>
        </div>
        {basket.zone !== zone && zone && <p className="cart-note">Delivery area changed. Cart availability is checked for the current area.</p>}
        <ul className="cart-lines">
          {basket.items.map((line) => {
            const item = priced.get(line.id);
            const conflict = conflicts.get(line.id);
            const name = item?.name ?? line.name;
            return (
              <li key={line.id} className="cart-line">
                <div>
                  <h3>{name}</h3>
                  {item && <p className="text-sm text-muted">{formatPaise(item.unitPricePaise)} each</p>}
                  {conflict && <p className="cart-conflict" role="alert">{conflict.message}</p>}
                </div>
                <div className="cart-line-controls">
                  {item && <strong>{formatPaise(item.lineTotalPaise)}</strong>}
                  <div className="cart-quantity">
                    <button type="button" aria-label={`Decrease quantity of ${name}`} disabled={line.quantity <= 1}
                      onClick={() => editBasketLine(line.id, "decrease")}><Minus size={16} aria-hidden="true" /></button>
                    <span aria-label={`Quantity ${line.quantity}`}>{line.quantity}</span>
                    <button type="button" aria-label={`Increase quantity of ${name}`} disabled={!item || line.quantity >= maxCartQuantity}
                      onClick={() => editBasketLine(line.id, "increase")}><Plus size={16} aria-hidden="true" /></button>
                  </div>
                  <button className="text-link" type="button" aria-label={`Remove ${name}`}
                    onClick={() => editBasketLine(line.id, "remove")}>Remove</button>
                </div>
              </li>
            );
          })}
        </ul>
        <Link className="text-link" href={basket.zone === zone ? `/restaurants/${basket.restaurant.slug}` : "/restaurants"}
          onClick={onNavigate}>{basket.zone === zone ? "Back to menu" : "Browse restaurants"}</Link>
      </section>

      <section className="cart-card cart-pricing" aria-label="Bill details">
        <div className="cart-section-heading">
          <h2>Bill details</h2>
          {zone && <button className="text-link" type="button" disabled={pending} onClick={refresh}>Refresh prices</button>}
        </div>
        {!zone && <p className="cart-note" role="status">Choose a delivery area to get a price.</p>}
        {pending && <p role="status" className="cart-note">Checking prices and availability…</p>}
        {quote?.source === "preview" && <p className="cart-note">Prices from the local demo catalog.</p>}
        <CouponForm key={coupon} coupon={coupon} onApply={(code) => {
          if (code === coupon) refresh();
          else setBasketCoupon(code);
        }} />
        {quote?.appliedCoupon && <p role="status" className="text-sm font-semibold text-success">{quote.appliedCoupon} applied</p>}
        {quote?.errors.map((error, index) => <p role="alert" className="cart-conflict" key={`${error.code}-${index}`}>{error.message}</p>)}
        {quote && quote.conflicts.length > 0 && <p className="cart-note">Remove the unavailable dishes to see a total.</p>}
        {quote?.totals && <Bill totals={quote.totals} />}
        {!compact && quote?.totals && !quote.errors.length && !quote.conflicts.length &&
          <Link className="action-link" href="/checkout">Go to checkout</Link>}
      </section>
    </div>
  );
}
