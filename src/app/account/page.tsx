import type { Metadata } from "next";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { PageShell } from "@/components/shell/page-shell";
import { AddressForm } from "@/features/auth/address-form";
import { requireSession } from "@/features/auth/session";
import { SignOutForm } from "@/features/auth/sign-out-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const { supabase, user } = await requireSession("/account");
  const [profile, addresses, zones] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    supabase.from("addresses").select("id, label, line1, line2, postal_code, zone_id")
      .order("created_at", { ascending: false }),
    supabase.from("delivery_zones").select("id, name").order("name"),
  ]);

  return (
    <PageShell title="Your account" description="Save and view your delivery addresses." icon={<UserRound size={23} />}>
      <div className="auth-card mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{profile.data?.display_name ?? "Profile"}</h2>
          {user.email && <p className="mt-1 break-all text-sm text-muted">{user.email}</p>}
        </div>
        <SignOutForm />
      </div>
      <section className="mt-8 max-w-xl" aria-labelledby="addresses-heading">
        <h2 id="addresses-heading" className="text-xl font-bold">Delivery addresses</h2>
        {saved && addresses.data?.some(({ id }) => id === saved) &&
          <p role="status" className="mt-3 text-sm font-semibold text-success">Delivery address saved.</p>}
        {(addresses.error || zones.error) && <p role="status" className="mt-3 text-sm text-muted">Delivery address data is unavailable.</p>}
        {addresses.data && addresses.data.length === 0 && <p className="mt-3 text-sm text-muted">No saved addresses yet.</p>}
        {addresses.data && addresses.data.length > 0 && (
          <ul className="mt-4 grid gap-3">
            {addresses.data.map((address) => {
              const zone = zones.data?.find(({ id }) => id === address.zone_id);
              return (
                <li key={address.id} className="rounded-xl border border-line bg-white p-4">
                  <p className="font-bold">{address.label}</p>
                  <p className="mt-1 text-sm text-muted">
                    {[address.line1, address.line2, zone?.name, address.postal_code].filter(Boolean).join(", ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {zones.data && zones.data.length > 0 && <AddressForm zones={zones.data} />}
        {zones.data?.length === 0 && <p className="mt-3 text-sm text-muted">No delivery zones are available yet.</p>}
      </section>
      <Link href="/orders" className="mt-6 inline-block font-bold text-action hover:underline">Order history</Link>
    </PageShell>
  );
}
