"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requirePublicSupabaseConfig } from "./config";

export function createSupabaseBrowserClient(): SupabaseClient {
  const { url, publishableKey } = requirePublicSupabaseConfig();
  return createBrowserClient(url, publishableKey, {
    cookieOptions: { secure: typeof window !== "undefined" && window.location.protocol === "https:" },
  });
}
