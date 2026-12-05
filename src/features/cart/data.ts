import { demoPricingRows } from "../../../scripts/demo-pricing.mjs";
import { readSupabaseConfig } from "@/lib/supabase/config";
import { readActiveRows } from "@/lib/supabase/public-data";
import { parsePricingRules } from "./rules";

export async function loadPricingRules(source: "supabase" | "preview") {
  if (source === "preview") return parsePricingRules(demoPricingRows);
  const config = readSupabaseConfig(process.env);
  if (config.status !== "configured") throw new Error("Pricing source is unavailable.");

  return parsePricingRules(await readActiveRows(config, {
    name: "pricing_rules", fields: "code,amount_paise,rate_basis_points", order: "code.asc",
  }));
}
