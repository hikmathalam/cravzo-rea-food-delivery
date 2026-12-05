import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/features/auth/session";
import { OrderDetail } from "@/features/orders/order-detail";
import { readOrders } from "@/features/orders/server";

export const metadata: Metadata = { title: "Order details" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await requireSession("/orders/" + id);
  const orders = await readOrders(supabase, id).catch(() => null);
  if (orders && !orders.length) notFound();

  return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Order details</h1><p>Order {id.slice(0, 8).toUpperCase()}</p></header>
      {orders ? <OrderDetail initial={orders[0]} /> :
        <div className="empty-panel"><h2>Order data is unavailable</h2><Link className="text-link" href="/orders">Order history</Link></div>}
    </div>
  );
}
