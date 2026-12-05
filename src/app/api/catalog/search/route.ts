import { catalogSearchInput, searchCatalog } from "@/features/discovery/catalog";
import { getDiscovery } from "@/features/discovery/data";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const input = catalogSearchInput.safeParse({
    q: params.get("q") ?? undefined, category: params.get("category") ?? undefined,
  });
  if (!input.success) return Response.json({ error: "Enter a valid search or category." }, { status: 400, headers });
  const { catalog, zone } = await getDiscovery();
  if (!catalog) return Response.json({ error: "Search is unavailable right now." }, { status: 503, headers });
  return Response.json(searchCatalog(catalog, zone, input.data), { headers });
}
