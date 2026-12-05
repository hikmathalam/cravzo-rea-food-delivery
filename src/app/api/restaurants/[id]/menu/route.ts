import { z } from "zod";
import { scopeCatalog } from "@/features/discovery/catalog";
import { getDiscovery } from "@/features/discovery/data";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const headers = { "Cache-Control": "no-store" };
  const missing = () => Response.json({ error: "This restaurant is unavailable in the current area." }, { status: 404, headers });
  if (!id.success) return missing();

  const { catalog, zone, source } = await getDiscovery();
  if (!catalog) return Response.json({ error: "The restaurant catalog is unavailable." }, { status: 503, headers });
  const { restaurants, items } = scopeCatalog(catalog, zone);
  const restaurant = restaurants.find((entry) => entry.id === id.data);
  if (!restaurant) return missing();
  const menu = items.filter(({ restaurant_id }) => restaurant_id === restaurant.id);
  const categoryIds = new Set(menu.map(({ category_id }) => category_id));
  return Response.json({ restaurant, items: menu, categories: catalog.categories.filter(({ id }) => categoryIds.has(id)), source }, { headers });
}
