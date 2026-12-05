import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/features/auth/session";
import { formatPaise } from "@/features/discovery/catalog";
import { stageNames } from "@/features/orders/contract";
import { formatOrderTime } from "@/features/orders/format";
import { ReorderButton } from "@/features/orders/reorder";
import { readOrders } from "@/features/orders/server";

export const metadata: Metadata = { title: "Order history" };

export default async function OrdersPage() {
  const { supabase } = await requireSession("/orders");
  const orders = await readOrders(supabase).catch(() => null);
  return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Your orders</h1><p>Receipts and tracking for your simulated deliveries.</p></header>
      {orders === null ? <div className="empty-panel"><h2>Order history is unavailable</h2></div> :
        orders.length === 0 ? <div className="empty-panel"><h2>No orders yet</h2>
          <Link className="action-link" href="/restaurants">Browse restaurants</Link></div> :
          <ul className="order-history-list">
            {orders.map((order) => <li className="cart-card" key={order.id}>
              <div className="cart-section-heading">
                <div><h2>{order.restaurantName}</h2><p>{formatOrderTime(order.placedAt)} IST</p></div>
                <span className="order-status">{stageNames[order.status]}</span>
              </div>
              <p>{order.items.map(({ quantity, name }) => `${quantity} × ${name}`).join(", ")}</p>
              <strong>{formatPaise(order.totals.grandTotalPaise)}</strong>
              <div className="purchase-actions">
                <a className="action-link" href={"/orders/" + order.id}>View order <span className="sr-only">{order.id.slice(0, 8)}</span></a>
                <ReorderButton id={order.id} />
              </div>
            </li>)}
          </ul>}
    </div>
  );
}
