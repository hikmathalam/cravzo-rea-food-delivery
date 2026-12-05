import type { Metadata } from "next";
import { Suspense } from "react";
import { getDiscovery } from "@/features/discovery/data";
import { CatalogError, PreviewNotice } from "@/features/discovery/catalog-status";
import { scopeCatalog } from "@/features/discovery/catalog";
import { FilteredRestaurants } from "@/features/discovery/restaurant-filters";

export const metadata: Metadata = { title: "Restaurants" };

export default async function RestaurantsPage() {
  const { catalog, zone, source } = await getDiscovery();

  return (
    <div className="site-container page-section">
      <header className="catalog-heading">
        <h1>Restaurants</h1>
        <p>{zone ? `Kitchens serving ${zone.name}` : "Browse kitchens by delivery area"}</p>
      </header>
      {source === "preview" && <PreviewNotice />}
      {catalog ? <Suspense fallback={<p role="status" className="search-loading">Loading restaurants…</p>}>
        <FilteredRestaurants scope={scopeCatalog(catalog, zone)} categories={catalog.categories} />
      </Suspense> : <CatalogError />}
    </div>
  );
}
