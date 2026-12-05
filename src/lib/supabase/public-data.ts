import type { readSupabaseConfig } from "./config";

export async function readActiveRows(
  config: Extract<ReturnType<typeof readSupabaseConfig>, { status: "configured" }>,
  table: { name: string; fields: string; order: string },
) {
  const endpoint = new URL("/rest/v1/" + table.name, config.url);
  endpoint.searchParams.set("select", table.fields);
  endpoint.searchParams.set("is_active", "eq.true");
  endpoint.searchParams.set("order", table.order);
  const rows: unknown[] = [];
  const pageSize = 100;
  const options = {
    headers: { apikey: config.publishableKey },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5500),
  } satisfies RequestInit;

  while (true) {
    endpoint.searchParams.set("offset", String(rows.length));
    endpoint.searchParams.set("limit", String(pageSize));
    const response = await fetch(endpoint.toString(), options);
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new Error("Supabase data request failed.");
    if (!Array.isArray(data)) throw new Error("Invalid Supabase data response.");
    rows.push(...data);
    if (data.length === 0 || data.length < pageSize) return rows;
  }
}
