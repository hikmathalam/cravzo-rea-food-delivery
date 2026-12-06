import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";

export async function createCheckoutDatabase({ through = Infinity } = {}) {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      grant usage on schema auth to anon, authenticated, service_role;
    `);
    const directory = new URL("../../supabase/migrations/", import.meta.url);
    const migrations = (await readdir(directory)).filter((file) => file.endsWith(".sql") && Number(file.split("_")[0]) <= through).sort();
    for (const migration of migrations) await db.exec(await readFile(new URL(migration, directory), "utf8"));
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      await tx.query("select public.seed_demo_discovery($1::jsonb)", [JSON.stringify(buildDemoCatalog())]);
    });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function asCustomer(db, userId, run) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    return run(tx);
  });
}

export async function asOrderServer(db, run) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return run(tx);
  });
}
