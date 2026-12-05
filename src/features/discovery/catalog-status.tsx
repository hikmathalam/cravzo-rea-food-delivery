"use client";

import { CircleAlert, Info, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function PreviewNotice() {
  return (
    <p className="preview-notice"><Info aria-hidden="true" size={16} /> Local demo catalog. Hosted catalog data is unavailable.</p>
  );
}

export function CatalogError() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="empty-panel">
      <CircleAlert aria-hidden="true" size={30} />
      <h2>Catalog unavailable</h2>
      <p>Cravzo couldn’t load restaurants right now.</p>
      <button type="button" className="secondary-action" disabled={isPending} onClick={() =>
        startTransition(() => router.refresh())}>{isPending ? "Retrying…" : "Try again"}</button>
    </div>
  );
}

export function EmptyRestaurants({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-panel">
    <Store size={30} aria-hidden="true" />
    <h2>{title}</h2>
    <p>{detail}</p>
  </div>;
}
