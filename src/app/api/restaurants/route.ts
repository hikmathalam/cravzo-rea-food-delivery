import { scopeCatalog } from "@/features/discovery/catalog";
import { getDiscovery } from "@/features/discovery/data";

export async function GET() {
  const { catalog, zone, source } = await getDiscovery();
  const headers = { "Cache-Control": "no-store" };
  if (!catalog) return Response.json({ error: "The restaurant catalog is unavailable." }, { status: 503, headers });
  return Response.json({ zone, restaurants: scopeCatalog(catalog, zone).restaurants, source }, { headers });
}
