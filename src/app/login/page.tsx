import type { Metadata } from "next";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { PageShell } from "@/components/shell/page-shell";
import { AuthForm } from "@/features/auth/auth-form";
import { authReturnPath } from "@/features/auth/validation";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = authReturnPath(params.next);

  return (
    <PageShell title="Sign in" description="Use your Cravzo email and password." icon={<LogIn size={23} />}>
      {params.error === "confirmation" && (
        <p role="alert" className="mt-5 text-sm font-semibold text-action">
          This confirmation link could not be verified. Sign in if you already confirmed your email.
        </p>
      )}
      <AuthForm kind="login" next={next} ready={getPublicSupabaseConfig().status === "configured"} />
      <p className="mt-5 text-sm text-muted">
        New to Cravzo? <Link className="font-bold text-action hover:underline" href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link>
      </p>
    </PageShell>
  );
}
