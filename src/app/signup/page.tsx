import type { Metadata } from "next";
import Link from "next/link";
import { UserRoundPlus } from "lucide-react";
import { PageShell } from "@/components/shell/page-shell";
import { AuthForm } from "@/features/auth/auth-form";
import { authReturnPath } from "@/features/auth/validation";
import { readAppOrigin } from "@/lib/auth-origin";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = authReturnPath((await searchParams).next);
  const ready = getPublicSupabaseConfig().status === "configured" && Boolean(readAppOrigin(process.env.NEXT_PUBLIC_APP_URL));

  return (
    <PageShell title="Create an account" description="Save delivery addresses and use them at checkout." icon={<UserRoundPlus size={23} />}>
      <AuthForm kind="signup" next={next} ready={ready} />
      <p className="mt-5 text-sm text-muted">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-bold text-action hover:underline">Sign in</Link>
      </p>
    </PageShell>
  );
}
