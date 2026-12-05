"use client";

import { ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { CartContents } from "./cart-contents";

export function CartDrawer({ zone, count, isCartPage }: { zone: string | null; count: number; isCartPage: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [open, setOpen] = useState(false);
  const label = `Cart, ${count} ${count === 1 ? "item" : "items"}`;
  const icon = <>
    <ShoppingBag aria-hidden="true" size={18} />
    <span>Cart</span>{" "}
    <span className="cart-badge" aria-hidden="true">{count}</span>
  </>;

  if (isCartPage) return <Link href="/cart" aria-current="page" aria-label={label} className="navigation-link cart-link">{icon}</Link>;

  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} className="navigation-link cart-link"
        onClick={() => { dialog.current?.showModal(); setOpen(true); }}>{icon}</button>
      <dialog ref={dialog} className="cart-drawer" aria-labelledby={title} onClose={() => setOpen(false)}>
        <div className="cart-drawer-header">
          <h2 id={title}>Your cart</h2>
          <button type="button" className="cart-drawer-close" aria-label="Close cart" onClick={close}><X size={22} aria-hidden="true" /></button>
        </div>
        <div className="cart-drawer-body">
          {open && <CartContents zone={zone} compact onNavigate={close} />}
        </div>
        <div className="cart-drawer-footer">
          <Link className="action-link" href="/cart" onClick={close}>View full cart</Link>
        </div>
      </dialog>
    </>
  );
}
