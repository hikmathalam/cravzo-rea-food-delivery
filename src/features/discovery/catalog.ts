import { z } from "zod";
import { restaurantSlug } from "@/lib/route-params";
import { parseSearchQuery } from "./search-query";

const id = z.uuid();
const paise = z.number().int().nonnegative();
const slug = restaurantSlug;
const photo = z.string().nullable();

export const catalogSchema = z.object({
  zones: z.array(z.object({ id, slug, name: z.string() })),
  categories: z.array(z.object({ id, slug, name: z.string(), sort_order: z.number(), image_path: photo })),
  restaurants: z.array(z.object({
    id, slug, name: z.string(), description: z.string(), cuisine: z.string(), locality: z.string(),
    rating: z.number(), eta_minutes: z.number(), image_path: photo, is_pure_veg: z.boolean().nullable(),
    is_open: z.boolean().nullable(), price_for_two_paise: paise.nullable(), offer_text: z.string().nullable(),
  })),
  restaurant_zones: z.array(z.object({ restaurant_id: id, zone_id: id })),
  menu_items: z.array(z.object({
    id, restaurant_id: id, category_id: id, slug, name: z.string(), description: z.string(),
    price_paise: paise, image_path: photo, is_available: z.boolean(), is_vegetarian: z.boolean().nullable(),
  })),
});

export type Catalog = z.infer<typeof catalogSchema>;
export type Restaurant = Catalog["restaurants"][number];
export type Category = Catalog["categories"][number];
export type Zone = Catalog["zones"][number];
export type MenuItem = Catalog["menu_items"][number];

export const zoneCookie = "cravzo-delivery-zone";
export const zoneSlug = restaurantSlug;

export function selectZone(catalog: Catalog, preference?: string) {
  return catalog.zones.find((zone) => zone.slug === preference) ??
    catalog.zones.find((zone) => zone.slug === "mangaluru-central") ?? catalog.zones[0] ?? null;
}

export function scopeCatalog(catalog: Catalog, zone: Zone | null) {
  const eligible = new Set(catalog.restaurant_zones.filter((link) => link.zone_id === zone?.id).map((link) => link.restaurant_id));
  const restaurants = catalog.restaurants.filter((restaurant) => eligible.has(restaurant.id));
  const restaurantIds = new Set(restaurants.map(({ id }) => id));
  return { restaurants, items: catalog.menu_items.filter((item) => restaurantIds.has(item.restaurant_id)) };
}

export const filtersSchema = z.object({
  veg: z.literal("1").optional().catch(undefined),
  rating: z.literal("1").optional().catch(undefined),
  offers: z.literal("1").optional().catch(undefined),
  time: z.enum(["25", "30", "45"]).optional().catch(undefined),
  price: z.enum(["under400", "400to600", "over600"]).optional().catch(undefined),
  cuisine: z.string().trim().max(60).optional().catch(undefined),
  category: slug.optional().catch(undefined),
});

export type RestaurantFilters = z.infer<typeof filtersSchema>;
export function restaurantFilterUrl(filters: RestaurantFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? "/restaurants?" + query : "/restaurants";
}
export function splitCuisines(cuisine: string) {
  return cuisine.split("·").map((part) => part.trim()).filter(Boolean);
}
export function hasOffer(restaurant: Restaurant) {
  return restaurant.is_open === true && Boolean(restaurant.offer_text);
}

export function filterRestaurants(scope: ReturnType<typeof scopeCatalog>, categories: Category[], filters: RestaurantFilters) {
  const category = categories.find((row) => row.slug === filters.category);
  const categoryKitchens = filters.category ? new Set(scope.items.filter((item) => item.category_id === category?.id)
    .map((item) => item.restaurant_id)) : null;

  return scope.restaurants.filter((row) => {
    if (filters.veg && row.is_pure_veg !== true) return false;
    if (filters.rating && row.rating < 4) return false;
    if (filters.offers && !hasOffer(row)) return false;
    if (filters.time && row.eta_minutes > Number(filters.time)) return false;
    if (filters.cuisine && !splitCuisines(row.cuisine).includes(filters.cuisine)) return false;
    if (categoryKitchens && !categoryKitchens.has(row.id)) return false;
    const amount = row.price_for_two_paise;
    if (filters.price === "under400") return amount !== null && amount < 40000;
    if (filters.price === "400to600") return amount !== null && amount >= 40000 && amount <= 60000;
    if (filters.price === "over600") return amount !== null && amount > 60000;
    return true;
  });
}

export const catalogSearchInput = z.object({
  q: z.string().default("").refine((value) => parseSearchQuery(value).success, "Search accepts up to 80 characters.")
    .transform((value) => value.trim()),
  category: slug.optional(),
});

export type CatalogSearch = z.infer<typeof catalogSearchInput>;
export type DishResult = MenuItem & { restaurant_slug: string; restaurant_name: string; restaurant_open: boolean | null };
export type SearchResult = { restaurants: Restaurant[]; dishes: DishResult[] };

export function searchCatalog(catalog: Catalog, zone: Zone | null, input: CatalogSearch): SearchResult {
  if (!input.q && !input.category) return { restaurants: [], dishes: [] };

  const term = input.q.toLocaleLowerCase();
  const scope = scopeCatalog(catalog, zone);
  const matchingRestaurants = filterRestaurants(scope, catalog.categories, { category: input.category });
  const categoryId = catalog.categories.find(({ slug }) => slug === input.category)?.id;
  const byId = new Map(matchingRestaurants.map((restaurant) => [restaurant.id, restaurant]));
  const dishes = scope.items.flatMap((item) => {
    const restaurant = byId.get(item.restaurant_id);
    if (!restaurant || (input.category && item.category_id !== categoryId) ||
      ![item.name, item.description].some((value) => value.toLocaleLowerCase().includes(term))) return [];
    return [{ ...item, restaurant_slug: restaurant.slug, restaurant_name: restaurant.name, restaurant_open: restaurant.is_open }];
  });

  return {
    restaurants: matchingRestaurants.filter((restaurant) =>
      [restaurant.name, restaurant.cuisine, restaurant.locality].some((value) => value.toLocaleLowerCase().includes(term))),
    dishes,
  };
}

export const formatPaise = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: amount % 100 ? 2 : 0,
  maximumFractionDigits: 2,
}).format(amount / 100);
