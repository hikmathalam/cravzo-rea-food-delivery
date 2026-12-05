import type { Metadata } from "next";
import { getDiscovery } from "@/features/discovery/data";
import { scopeCatalog, zoneSlug } from "@/features/discovery/catalog";
import { PreviewNotice } from "@/features/discovery/catalog-status";
import { SearchExperience } from "@/features/discovery/search-experience";
import { parseSearchQuery } from "@/features/discovery/search-query";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; category?: string }> }) {
  const [{ catalog, zone, source }, params] = await Promise.all([getDiscovery(), searchParams]);
  const parsed = parseSearchQuery(params.q);
  const category = zoneSlug.safeParse(params.category);
  const popularTerms = catalog ? scopeCatalog(catalog, zone).restaurants
    .sort((a, b) => b.rating - a.rating).slice(0, 3).map((row) => row.name) : [];

  return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Search</h1>
        <p>{zone ? `Find dishes and restaurants serving ${zone.name}.` : "Find dishes and restaurants."}</p>
      </header>
      <a className="text-link smart-search-link" href="/search/smart">Try Smart Food Finder</a>
      {source === "preview" && <PreviewNotice />}
      {!parsed.success && <p className="text-action" role="alert">Enter 80 characters or fewer.</p>}
      <SearchExperience key={JSON.stringify([zone?.id, params.q, params.category])} initialQuery={parsed.success ? parsed.data : ""}
        initialCategory={category.success ? category.data : ""} categories={catalog?.categories ?? []}
        popularTerms={popularTerms} zone={zone?.name} />
    </div>
  );
}
