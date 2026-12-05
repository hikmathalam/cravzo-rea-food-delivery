import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/features/auth/session";
import { Payment } from "@/features/orders/payment";
import { readPayment } from "@/features/orders/server";

export const metadata: Metadata = { title: "Demo payment" };

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await requireSession("/payment/" + id);
  const payment = await readPayment(supabase, id).catch(() => undefined);
  if (payment === null) notFound();

  return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Payment</h1><p>Simulated payment for your Cravzo order.</p></header>
      {payment ? <Payment payment={payment} serverTime={Date.now()} /> :
        <div className="empty-panel"><h2>Payment session unavailable</h2><Link className="text-link" href="/checkout">Back to checkout</Link></div>}
    </div>
  );
}
