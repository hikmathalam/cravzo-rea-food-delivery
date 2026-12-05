"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { clearBasket, readBasket } from "@/features/cart/basket";
import type { Zone } from "./catalog";

export function LocationSelector({ zones, selected }: { zones: Zone[]; selected: Zone | null }) {
  const details = useRef<HTMLDetailsElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function choose(zone: Zone) {
    if (selected?.slug === zone.slug) {
      if (details.current) details.current.open = false;
      return;
    }

    const current = readBasket();
    if (current?.items.length &&
      !window.confirm("Changing your delivery area clears your demo cart. Change area?")) return;

    startTransition(async () => {
      setError("");
      try {
        const response = await fetch("/api/catalog/location", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ zone: zone.slug }),
        });
        if (!response.ok) {
          const { error: message } = await response.json() as { error: string };
          setError(message);
          return;
        }
        clearBasket(current);
        window.location.reload();
      } catch {
        setError("Could not update the delivery area. Please try again.");
      }
    });
  }

  return (
    <details ref={details} className="location" onKeyDown={(e) => {
      if (e.key === "Escape" && details.current?.open) {
        details.current.open = false;
        details.current.querySelector("summary")?.focus();
      }
    }}>
      <summary className="location-trigger">
        <span className="location-icon"><MapPin size={18} aria-hidden="true" /></span>
        <span><small>Delivering to</small><strong>{selected?.name ?? "Choose an area"}</strong></span>
        <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="location-panel">
        <p className="font-bold">Delivery area</p>
        <p className="mt-1 text-sm text-muted">Choose a supported demo area.</p>
        {zones.length ? <ul className="location-options">
          {zones.map((zone) => (
            <li key={zone.id}>
              <button type="button" aria-pressed={zone.slug === selected?.slug} disabled={pending} onClick={() => choose(zone)}>
                {zone.name}
              </button>
            </li>
          ))}
        </ul> : <p className="mt-3 text-sm text-muted">Delivery areas are unavailable.</p>}
        {pending && <p role="status" className="mt-2 text-sm">Updating area…</p>}
        {error && <p role="alert" className="mt-2 text-sm text-action">{error}</p>}
      </div>
    </details>
  );
}
