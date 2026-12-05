"use client";

import { type FormEvent, useId, useState } from "react";
import type { DeliveryAddress } from "@/features/orders/contract";

type DeliveryZone = { id: string; name: string };
type AddressResult = { id?: string; address?: DeliveryAddress; error?: string };

export function AddressForm({ zones, address, defaultZone, onSaved, onCancel }: {
  zones: DeliveryZone[]; address?: DeliveryAddress; defaultZone?: string;
  onSaved?: (address: DeliveryAddress) => void; onCancel?: () => void;
}) {
  const selectId = useId();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError("");
    try {
      const response = await fetch("/account/addresses", {
        method: address ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(address ? { ...fields, id: address.id } : fields),
      });
      if (response.status === 401) {
        window.location.assign(onSaved ? "/login?next=%2Fcheckout" : "/login?next=%2Faccount");
        return;
      }
      const result: AddressResult | null = await response.json().catch(() => null);
      if (!response.ok || !result?.id || !result.address) throw new Error(result?.error ?? "We could not save that address. Try again.");
      if (onSaved) onSaved(result.address);
      else window.location.assign("/account?saved=" + encodeURIComponent(result.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not save that address. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form action="/account/addresses" method="post" onSubmit={saveAddress} className="auth-card mt-5 space-y-4">
      <fieldset disabled={pending} className="grid gap-4 disabled:opacity-65">
        <legend className="mb-4 font-bold">{address ? "Edit delivery address" : "Add a delivery address"}</legend>
        <label className="auth-field">Label<input name="label" defaultValue={address?.label} placeholder="Home" maxLength={40} required /></label>
        <label className="auth-field">Street address<input name="line1" defaultValue={address?.line1} autoComplete="address-line1" minLength={5} maxLength={160} required /></label>
        <label className="auth-field">Apartment or landmark (optional)<input name="line2" defaultValue={address?.line2 ?? ""} autoComplete="address-line2" maxLength={120} /></label>
        <div className="auth-field">
          <label htmlFor={selectId}>Delivery zone</label>
          <select id={selectId} name="zone_id" defaultValue={address?.zone_id ?? defaultZone ?? ""} required>
            <option value="" disabled>Choose a zone</option>
            {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
          </select>
        </div>
        <label className="auth-field">PIN code<input name="postal_code" defaultValue={address?.postal_code} autoComplete="postal-code"
          inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
        <div className="purchase-actions">
          <button className="action-link" type="submit">{pending ? "Saving…" : "Save address"}</button>
          {onCancel && <button className="secondary-action" type="button" onClick={onCancel}>Cancel edit</button>}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm font-semibold text-action">{error}</p>}
    </form>
  );
}
