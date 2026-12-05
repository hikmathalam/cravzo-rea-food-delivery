import { loadCravzoEnv } from "./local-env.mjs";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error("Cravzo requires Node.js 22.18 or newer.");
  process.exit(1);
}

try {
  loadCravzoEnv();
} catch {
  console.error("Cravzo could not load a local environment file.");
  process.exit(1);
}

const { readSupabaseConfig } = await import("../src/lib/supabase/config.ts");
const { probeSupabase } = await import("../src/lib/supabase/health.ts");
const { readAppOrigin } = await import("../src/lib/auth-origin.ts");

const config = readSupabaseConfig(process.env);
const appOrigin = readAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
if (!appOrigin) {
  console.error("Set NEXT_PUBLIC_APP_URL to the HTTPS deployment origin or a loopback HTTP origin.");
  process.exitCode = 1;
}
const status = await probeSupabase(config);
const messages = {
  unconfigured: "Supabase is unconfigured. The homepage can still run locally.",
  invalid: config.status === "invalid" ? "Correct " + config.fields.join(", ") + " in .env.local." : "Invalid Supabase settings.",
  rejected: "Supabase rejected the configured public credentials.",
  schema_missing: "Supabase Auth responded, but the Cravzo catalog or pricing schema is missing or incomplete.",
  data_missing: "The Cravzo schema responded, but the active catalog or required pricing rules are incomplete.",
  unreachable: "Cravzo could not verify the configured Supabase Auth and Data API endpoints.",
};
if (status === "connected") {
  console.log("Supabase Auth, public catalog and pricing rules are reachable.");
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(process.env.SUPABASE_SECRET_KEY?.trim() ?? "")) {
    console.log("Add the server-only SUPABASE_SECRET_KEY before running the catalog seed.");
  }
} else {
  console.error(messages[status]);
  process.exitCode = 1;
}
