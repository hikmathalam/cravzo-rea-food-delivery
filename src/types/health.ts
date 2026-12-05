import type { SupabaseHealth } from "@/lib/supabase/health";

export type AppHealth = {
  service: "cravzo";
  status: "ok" | "degraded";
  supabase: SupabaseHealth;
};
