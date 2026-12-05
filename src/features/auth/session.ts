import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export const getCurrentSession = cache(async () => {
  if (getPublicSupabaseConfig().status !== "configured") return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  return !error && data.user ? { supabase, user: data.user } : null;
});

export async function requireSession(next: string) {
  const session = await getCurrentSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session;
}
