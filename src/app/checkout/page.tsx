import type { Metadata } from "next";
import { Checkout } from "@/features/orders/checkout";
import { deliveryAddress } from "@/features/orders/contract";
import { requireSession } from "@/features/auth/session";
import { getDiscovery } from "@/features/discovery/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const { supabase } = await requireSession("/checkout");
  const [addresses, { catalog, zone, source }] = await Promise.all([
    supabase.from("addresses").select("id,label,line1,line2,postal_code,zone_id").order("created_at", { ascending: false }),
    getDiscovery(),
  ]);
  const parsed = deliveryAddress.array().safeParse(addresses.data);
  return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Checkout</h1><p>Review your address and bill before opening demo payment.</p></header>
      {addresses.error && <p role="status" className="cart-note">Saved addresses are unavailable.</p>}
      <Checkout initialAddresses={parsed.success ? parsed.data : []} zone={zone} zones={source === "supabase" ? catalog?.zones ?? [] : []}
        checkoutReady={source === "supabase" && /^sb_secret_[A-Za-z0-9_-]+$/.test(process.env.SUPABASE_SECRET_KEY?.trim() ?? "")} />
    </div>
  );
}
