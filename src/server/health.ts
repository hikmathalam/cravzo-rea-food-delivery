import { readSupabaseConfig } from "@/lib/supabase/config";
import { probeSupabase } from "@/lib/supabase/health";
import type { AppHealth } from "@/types/health";

export async function getAppHealth(): Promise<AppHealth> {
  const supabase = await probeSupabase(readSupabaseConfig(process.env));
  return { service: "cravzo", status: supabase === "connected" ? "ok" : "degraded", supabase };
}
