import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "../src/lib/supabase/config.ts";
import { buildDemoCatalog, fallbackImage } from "./demo-catalog.mjs";
import { loadCravzoEnv } from "./local-env.mjs";

class SeedError extends Error {}

async function run() {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean" } } });
  const catalog = buildDemoCatalog();
  const paths = new Set([fallbackImage, ...catalog.restaurants.map((row) => row.image_path),
    ...catalog.menu_items.map((row) => row.image_path)]);
  if ([...paths].some((path) => !existsSync(new URL("../public" + path, import.meta.url)))) {
    throw new SeedError("A local demo food image or the fallback is missing.");
  }

  const summary = `${catalog.restaurants.length} restaurants, ${catalog.menu_items.length} menu items, ` +
    `${catalog.categories.length} categories and ${catalog.zones.length} zones`;
  if (values["dry-run"]) {
    console.log(`Local seed validated: ${summary}. No database request made.`);
    return;
  }

  loadCravzoEnv();
  const config = readSupabaseConfig(process.env);
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (config.status !== "configured" || !/^sb_secret_[A-Za-z0-9_-]+$/.test(secret ?? "")) {
    throw new SeedError("Set the Supabase URL, publishable key and server-only SUPABASE_SECRET_KEY in .env.local.");
  }

  const client = createClient(config.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.rpc("seed_demo_discovery", { catalog }).abortSignal(AbortSignal.timeout(12000));
  if (error?.code === "PGRST202") throw new SeedError("Apply the Cravzo SQL migrations through Phase 4 before seeding.");
  if (error?.code === "23505") throw new SeedError("A demo identifier conflicts with existing catalog data. The seed transaction was rolled back.");
  if (error) throw new SeedError("The demo seed request failed. Run npm run check:setup and verify the server-only key.");
  console.log(`Demo seed completed: ${summary}. Existing rows were preserved.`);
}

try {
  await run();
} catch (error) {
  console.error(error instanceof SeedError ? error.message : "Could not seed the demo catalog. Use --dry-run to validate locally.");
  process.exitCode = 1;
}
