import { demoPricingRows } from "../../../scripts/demo-pricing.mjs";
import type { SupabaseConfig } from "./config";

export type SupabaseHealth = "unconfigured" | "invalid" | "connected" | "schema_missing" | "data_missing" | "rejected" | "unreachable";

export async function probeSupabase(config: SupabaseConfig): Promise<SupabaseHealth> {
  if (config.status !== "configured") return config.status;

  try {
    const options = {
      headers: { apikey: config.publishableKey },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
      redirect: "error",
    } satisfies RequestInit;
    const [auth, ...data] = await Promise.all([
      fetch(new URL("/auth/v1/settings", config.url), options),
      fetch(new URL("/rest/v1/restaurants?select=id,price_for_two_paise&limit=1", config.url), options),
      fetch(new URL("/rest/v1/menu_items?select=id,is_vegetarian&limit=1", config.url), options),
      fetch(new URL("/rest/v1/pricing_rules?select=code,amount_paise,rate_basis_points", config.url), options),
    ]);

    if ([auth, ...data].some(({ status }) => status === 401 || status === 403)) return "rejected";
    if (!auth.ok) return "unreachable";
    const [settings, ...payloads]: unknown[] = await Promise.all([auth, ...data].map((res) => res.json().catch(() => null)));
    const missingSchema = payloads.some((body) => body && typeof body === "object" && "code" in body &&
      ["PGRST205", "PGRST204", "42P01", "42703"].includes(String(body.code)));
    if (missingSchema) return "schema_missing";
    if (!settings || typeof settings !== "object" || !("external" in settings) ||
      !data.every(({ ok }) => ok) || !payloads.every(Array.isArray)) return "unreachable";

    const [restaurants, menuItems, pricing] = payloads;
    const codes = new Set(pricing.flatMap((row: unknown) =>
      row && typeof row === "object" && "code" in row ? [row.code] : []));
    return restaurants.length && menuItems.length && demoPricingRows.every(({ code }) => codes.has(code))
      ? "connected" : "data_missing";
  } catch {
    return "unreachable";
  }
}
