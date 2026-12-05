import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAppOrigin } from "@/lib/auth-origin";
import { cookies } from "next/headers";
import { requirePublicSupabaseConfig } from "./config";

// Enable cookie writes from a Route Handler or Server Action. Server Components read only.
export async function createSupabaseServerClient({ writeCookies = false } = {}): Promise<SupabaseClient> {
  const { url, publishableKey } = requirePublicSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: readAppOrigin(process.env.NEXT_PUBLIC_APP_URL)?.startsWith("https:") },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        if (!writeCookies) return;

        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
