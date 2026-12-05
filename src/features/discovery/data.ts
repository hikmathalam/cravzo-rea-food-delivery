import { cache } from "react";
import { cookies, headers } from "next/headers";
import { buildDemoCatalog } from "../../../scripts/demo-catalog.mjs";
import { readSupabaseConfig } from "@/lib/supabase/config";
import { readActiveRows } from "@/lib/supabase/public-data";
import { catalogSchema, selectZone, zoneCookie, type Catalog } from "./catalog";

const tables = {
  zones: { name: "delivery_zones", fields: "id,slug,name", order: "name.asc,id.asc" },
  categories: { name: "categories", fields: "id,slug,name,sort_order,image_path", order: "sort_order.asc,id.asc" },
  restaurants: {
    name: "restaurants", fields: "id,slug,name,description,cuisine,locality,rating,eta_minutes,image_path,is_pure_veg,is_open,price_for_two_paise,offer_text",
    order: "rating.desc,name.asc,id.asc",
  },
  restaurant_zones: { name: "restaurant_delivery_zones", fields: "restaurant_id,zone_id", order: "zone_id.asc,restaurant_id.asc" },
  menu_items: {
    name: "menu_items", fields: "id,restaurant_id,category_id,slug,name,description,price_paise,image_path,is_available,is_vegetarian",
    order: "name.asc,id.asc",
  },
} as const;

async function allowLocalPreview() {
  const host = (await headers()).get("host") ?? "";
  return /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]+)?$/i.test(host);
}

type CatalogLoad = { catalog: Catalog; source: "supabase" | "preview" } | { catalog: null; source: "error" };

const preview = (): CatalogLoad => ({ catalog: catalogSchema.parse(buildDemoCatalog()), source: "preview" });
const unavailable: CatalogLoad = { catalog: null, source: "error" };

export const loadCatalog = cache(async (): Promise<CatalogLoad> => {
  const config = readSupabaseConfig(process.env);
  const usePreview = await allowLocalPreview();
  if (config.status !== "configured") return usePreview ? preview() : unavailable;
  try {
    const entries = await Promise.all(Object.entries(tables).map(async ([key, table]) =>
      [key, await readActiveRows(config, table)] as const));
    const catalog = catalogSchema.parse(Object.fromEntries(entries));
    if (catalog.zones.length === 0 && usePreview) return preview();
    return { catalog, source: "supabase" };
  } catch {
    return usePreview ? preview() : unavailable;
  }
});

export const getDiscovery = cache(async () => {
  const [loaded, cookieStore] = await Promise.all([loadCatalog(), cookies()]);
  const zone = loaded.catalog ? selectZone(loaded.catalog, cookieStore.get(zoneCookie)?.value) : null;
  return { ...loaded, zone };
});
