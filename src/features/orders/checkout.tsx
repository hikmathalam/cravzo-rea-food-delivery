"use client";

import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { AddressForm } from "@/features/auth/address-form";
import { checkoutBasketRevision, useBasket, useBasketReady } from "@/features/cart/basket";
import { Bill } from "@/features/cart/cart-contents";
import { useCartPrice } from "@/features/cart/use-cart-price";
import { formatPaise, type Zone } from "@/features/discovery/catalog";
import { orderCommand, requestOrder } from "./client";
import { methods, type DeliveryAddress } from "./contract";
import { linkPaymentToCart } from "./payment-cart";

export function Checkout({ initialAddresses, zone, zones, checkoutReady }: {
  initialAddresses: DeliveryAddress[]; zone: Zone | null; zones: Zone[];
  checkoutReady: boolean;
}) {
  const basket = useBasket();
  const cartReady = useBasketReady();
  const { quote, pending: pricing, refresh } = useCartPrice(basket, zone?.slug ?? null);
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState(initialAddresses.find((address) => address.zone_id === zone?.id)?.id ?? "");
  const [editing, setEditing] = useState<DeliveryAddress | "new" | null>(null);
  const [method, setMethod] = useState<keyof typeof methods>("upi");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ review: string; key: string } | null>(null);

  const currentAddress = addresses.find((address) => address.id === addressId && address.zone_id === zone?.id);
  const cart = basket && zone ? {
    items: basket.items.map(({ id, quantity }) => ({ itemId: id, quantity })),
    location: zone.slug, coupon: basket.coupon,
  } : null;
  const review = quote?.totals && !quote.errors.length && !quote.conflicts.length && quote.source === "supabase"
    ? { totals: quote.totals, items: quote.items } : null;
  const key = JSON.stringify([cart, review, currentAddress, method]);
  const ready = Boolean(cart && review && currentAddress && checkoutReady && !editing);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !basket || !cart || !review || !currentAddress || confirmation !== key || saving) return;
    const cartRevision = checkoutBasketRevision(basket);
    if (!cartRevision) {
      setError("Your cart changed. Review it before continuing.");
      setConfirmation("");
      return;
    }
    if (attempt.current?.review !== key) attempt.current = { review: key, key: crypto.randomUUID() };
    setSaving(true);
    setError("");
    try {
      const { id } = await requestOrder<{ id: string }>("/api/checkout/session", orderCommand({
        cart, review, addressId: currentAddress.id, requestKey: attempt.current.key, method, confirmed: true,
      }));
      linkPaymentToCart(id, cartRevision);
      window.location.assign("/payment/" + id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout is unavailable.");
      setConfirmation("");
      refresh();
      setSaving(false);
    }
  }

  function addressSaved(address: DeliveryAddress) {
    setAddresses((current) => [address, ...current.filter(({ id }) => id !== address.id)]);
    if (address.zone_id === zone?.id) setAddressId(address.id);
    else if (address.id === addressId) setAddressId("");
    setConfirmation("");
    setEditing(null);
  }

  return (
    <>
      <div className="purchase-layout">
        <section className="cart-card" aria-labelledby="address-heading">
          <h2 id="address-heading">Delivery address</h2>
          {zone ? <p className="cart-note">Delivering in {zone.name}</p> : <p className="cart-note">Choose a supported delivery area.</p>}
          {addresses.length > 0 && <fieldset className="purchase-options">
            <legend className="sr-only">Select a delivery address</legend>
            {addresses.map((address) => (
              <div className="purchase-option" key={address.id}>
                <label>
                  <input type="radio" name="address" value={address.id} checked={addressId === address.id}
                    disabled={address.zone_id !== zone?.id || saving} onChange={() => setAddressId(address.id)} />
                  <span><strong>{address.label}</strong><small>{[address.line1, address.line2, address.postal_code].filter(Boolean).join(", ")}</small>
                    {address.zone_id !== zone?.id && <small>Outside the selected delivery area</small>}</span>
                </label>
                <button className="text-link" type="button" aria-label={`Edit ${address.label}`} disabled={saving} onClick={() => setEditing(address)}>Edit</button>
              </div>
            ))}
          </fieldset>}
          {editing && <AddressForm key={editing === "new" ? "new" : editing.id} zones={zones}
            address={editing === "new" ? undefined : editing} defaultZone={zone?.id}
            onSaved={addressSaved} onCancel={() => setEditing(null)} />}
          {!editing && zones.length > 0 && <button type="button" className="secondary-action purchase-add" disabled={saving}
            onClick={() => setEditing("new")}>Add delivery address</button>}
          <Link className="text-link" href="/account">Manage delivery addresses</Link>
        </section>

        <section className="cart-card" aria-labelledby="review-heading">
          <h2 id="review-heading">Order summary</h2>
          {basket ? <><h3>{basket.restaurant.name}</h3><ul className="purchase-items">
            {basket.items.map(({ id, name, quantity }) => {
              const priced = quote?.items.find(({ itemId }) => itemId === id);
              const conflict = quote?.conflicts.find(({ itemId }) => itemId === id);
              return <li key={id}><span>{quantity} × {priced?.name ?? name}{conflict && <small className="cart-conflict">{conflict.message}</small>}</span>
                {priced && <strong>{formatPaise(priced.lineTotalPaise)}</strong>}</li>;
            })}
          </ul></> : cartReady ? <p>Your cart is empty.</p> : <p role="status">Loading your cart…</p>}
          {pricing && <p role="status">Checking the current bill…</p>}
          {quote?.errors.map(({ message }, index) => <p className="cart-conflict" role="alert" key={index}>{message}</p>)}
          {quote?.totals && <Bill totals={quote.totals} />}
          <Link className="text-link" href="/cart">Back to cart</Link>
        </section>
      </div>

      <form className="cart-card purchase-payment" onSubmit={confirm}>
        <h2>Demo payment method</h2>
        <fieldset className="purchase-options" disabled={saving}>
          <legend className="sr-only">Payment method</legend>
          {Object.entries(methods).map(([value, label]) => <label key={value} className="purchase-method">
            <input type="radio" name="method" value={value} checked={method === value}
              onChange={() => setMethod(value as keyof typeof methods)} /> {label}
          </label>)}
        </fieldset>
        <p className="cart-note">Cravzo simulates all payments. Use the demo controls to choose an outcome.</p>
        {(!checkoutReady || quote?.source === "preview") &&
          <p className="cart-note">Checkout needs the configured Cravzo database. The local catalog preview supports cart review.</p>}
        <label className="purchase-consent"><input type="checkbox" disabled={!ready || saving} checked={ready && confirmation === key}
          onChange={(event) => setConfirmation(event.target.checked ? key : "")} />
          <span>I confirm the delivery address, bill, and demo payment method.</span>
        </label>
        <button className="action-link purchase-add" type="submit" disabled={!ready || confirmation !== key || saving}>
          {saving ? "Opening payment…" : "Continue to demo payment"}
        </button>
        {error && <p className="cart-conflict" role="alert">{error}</p>}
      </form>
    </>
  );
}
