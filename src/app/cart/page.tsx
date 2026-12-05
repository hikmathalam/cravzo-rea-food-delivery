import type { Metadata } from "next";
import { CartContents } from "@/features/cart/cart-contents";
import { getDiscovery } from "@/features/discovery/data";

export const metadata: Metadata = { title: "Cart" };

export default async function CartPage() {
  const { zone } = await getDiscovery();
  return <div className="site-container page-section">
    <header className="catalog-heading"><h1>Your cart</h1></header>
    <CartContents zone={zone?.slug ?? null} />
  </div>;
}
