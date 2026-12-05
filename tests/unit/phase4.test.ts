import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";
import {
  catalogSchema, catalogSearchInput, filterRestaurants, filtersSchema, scopeCatalog, searchCatalog, selectZone,
} from "@/features/discovery/catalog";

const catalog = catalogSchema.parse(buildDemoCatalog());
const central = selectZone(catalog);
const scoped = scopeCatalog(catalog, central);

describe("zone-aware discovery", () => {
  it("defaults to Mangaluru Central and changes both restaurant and menu scope by area", () => {
    expect(central?.name).toBe("Mangaluru Central");
    expect(scoped.restaurants.map(({ slug }) => slug)).toContain("urban-slice");
    expect(scoped.restaurants.map(({ slug }) => slug)).not.toContain("burger-district");
    const north = scopeCatalog(catalog, selectZone(catalog, "surathkal"));
    expect(north.restaurants.map(({ slug }) => slug)).toContain("burger-district");
    expect(north.restaurants.map(({ slug }) => slug)).not.toContain("urban-slice");
    expect(north.items.map(({ slug }) => slug)).not.toContain("basil-margherita");
    expect(selectZone(catalog, "invalid")).toEqual(central);
  });

  it("combines vegetarian, price, speed, rating, cuisine and offer filters", () => {
    const filters = filtersSchema.parse({ veg: "1", rating: "1", offers: "1", time: "25", price: "under400", cuisine: "South Indian" });
    expect(filterRestaurants(scoped, catalog.categories, filters).map(({ slug }) => slug)).toEqual(["dosa-street"]);
    expect(filterRestaurants(scoped, catalog.categories, { rating: "1" }).map(({ slug }) => slug)).not.toContain("coastal-kitchen");
    expect(filterRestaurants(scoped, catalog.categories, { category: "pizza" }).map(({ slug }) => slug)).toEqual(["urban-slice"]);
  });

  it("searches dishes and restaurants in the chosen zone and validates user input", () => {
    const input = catalogSearchInput.parse({ q: "  BIRYANI  ", category: "biryani" });
    const result = searchCatalog(catalog, central, input);
    expect(result.restaurants.map(({ slug }) => slug)).toEqual(["spice-junction"]);
    expect(result.dishes.map(({ slug }) => slug)).toContain("garden-biryani");
    expect(searchCatalog(catalog, selectZone(catalog, "surathkal"), input).dishes).toEqual([]);
    expect(catalogSearchInput.safeParse({ q: "x".repeat(81) }).success).toBe(false);
    expect(catalogSearchInput.safeParse({ q: "pizza", category: "bad slug" }).success).toBe(false);
  });
});
