"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  filterRestaurants, filtersSchema, restaurantFilterUrl, splitCuisines, type Category, type RestaurantFilters,
  type scopeCatalog,
} from "./catalog";
import { EmptyRestaurants } from "./catalog-status";
import { KitchenGrid } from "./kitchen-grid";

type Choice = [string, string];
const toggles = [{ field: "veg", label: "Pure vegetarian" }, { field: "rating", label: "Rating 4.0+" },
  { field: "offers", label: "Offers" }] as const;

export function FilteredRestaurants({ scope, categories }: {
  scope: ReturnType<typeof scopeCatalog>; categories: Category[];
}) {
  const search = useSearchParams();
  const filters = filtersSchema.parse(Object.fromEntries(search));
  const cuisines = [...new Set(scope.restaurants.flatMap((restaurant) => splitCuisines(restaurant.cuisine)))].sort();
  const choices: { field: "time" | "cuisine" | "price"; label: string; options: Choice[] }[] = [
    { field: "time", label: "Delivery time", options: [["25", "25 min or less"], ["30", "30 min or less"], ["45", "45 min or less"]] },
    { field: "cuisine", label: "Cuisine", options: cuisines.map((value) => [value, value]) },
    { field: "price", label: "Price for two", options: [["under400", "Under ₹400"], ["400to600", "₹400 to ₹600"], ["over600", "Above ₹600"]] },
  ];
  const rows = filterRestaurants(scope, categories, filters);
  const category = categories.find((row) => row.slug === filters.category);

  function apply(values: RestaurantFilters) {
    window.history.pushState(null, "", restaurantFilterUrl(values));
  }

  return (
    <>
      <section className="filters-panel" aria-label="Restaurant filters">
        <div className="filter-topline">
          <span><SlidersHorizontal aria-hidden="true" size={18} /> Filters</span>
          {Object.values(filters).some(Boolean) && <button className="text-link" type="button" onClick={() => apply({})}>Clear filters</button>}
        </div>
        <div className="filter-toggles">
          {toggles.map(({ field, label }) => (
            <button type="button" key={field} className="filter-chip" aria-pressed={Boolean(filters[field])}
              onClick={() => apply({ ...filters, [field]: filters[field] ? undefined : "1" })}>{label}</button>
          ))}
        </div>
        <div className="filter-selects">
          {choices.map(({ field, label, options }) => (
            <div key={field} className="filter-select">
              <label htmlFor={`filter-${field}`}>{label}</label>
              <select id={`filter-${field}`} value={filters[field] ?? ""} onChange={(event) => {
                apply(filtersSchema.parse({ ...filters, [field]: event.target.value || undefined }));
              }}>
                <option value="">Any</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </div>
          ))}
        </div>
      </section>
      <section className="listing-results" aria-label="Restaurant results">
        <h2 aria-live="polite">{rows.length} {rows.length === 1 ? "restaurant" : "restaurants"}{category ? ` · ${category.name}` : ""}</h2>
        {rows.length ? <KitchenGrid restaurants={rows} /> :
          <EmptyRestaurants title="No matching restaurants" detail="Adjust the filters or choose a different delivery area." />}
      </section>
    </>
  );
}
