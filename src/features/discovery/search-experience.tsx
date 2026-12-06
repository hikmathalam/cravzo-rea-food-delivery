"use client";

import { CircleAlert, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FoodImage } from "@/components/food-image";
import { formatPaise, type Category, type SearchResult } from "./catalog";
import { KitchenGrid } from "./kitchen-grid";
import { DietIndicator } from "./restaurant-menu";

type RequestState = { key: string; result: SearchResult | null; error: string };

export function SearchExperience({ initialQuery, initialCategory, categories, zone, popularTerms }: {
  initialQuery: string; initialCategory: string; categories: Category[]; zone?: string; popularTerms: string[];
}) {
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [attempt, increment] = useState(0);
  const [response, setResponse] = useState<RequestState | null>(null);
  const term = query.trim();
  const wantsResults = Boolean(term || category);
  const key = JSON.stringify([term, category, attempt]);
  const matchingResponse = response?.key === key ? response : null;
  const pending = wantsResults && !matchingResponse;
  const result = wantsResults ? matchingResponse?.result : null;
  const error = wantsResults ? matchingResponse?.error : "";
  const suggestions = result ? [
    ...result.restaurants.slice(0, 3).map((item) => ({
      id: item.id, name: item.name, href: `/restaurants/${item.slug}`,
    })),
    ...result.dishes.slice(0, 3).map((item) => ({
      id: item.id, name: item.name, href: `/restaurants/${item.restaurant_slug}#dish-${item.slug}`,
    })),
  ] : [];

  useEffect(() => { setReady(true); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      const params = new URLSearchParams();
      if (term) params.set("q", term);
      if (category) params.set("category", category);
      const search = params.toString();
      window.history.replaceState(null, "", search ? "/search?" + search : "/search");
      if (!search) return;
      try {
        const res = await fetch("/api/catalog/search?" + search, { signal: controller.signal });
        if (!res.ok) throw new Error("Search is unavailable. Please try again.");
        const result: SearchResult = await res.json();
        if (!controller.signal.aborted) setResponse({ key, result, error: "" });
      } catch {
        if (!controller.signal.aborted) setResponse({ key, result: null, error: "Search is unavailable. Please try again." });
      }
    }, 300);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [category, key, term]);

  return (
    <>
      <form className="search-form discovery-search" action="/search" method="get" role="search"
        onSubmit={(event) => { event.preventDefault(); increment((value) => value + 1); }}>
        <Search size={21} className="text-muted shrink-0" aria-hidden="true" />
        <label htmlFor="catalog-search" className="sr-only">Dish or restaurant</label>
        <input id="catalog-search" name="q" type="search" placeholder="Search for a dish or restaurant" maxLength={80}
          disabled={!ready} value={query} onChange={(event) => setQuery(event.target.value)} />
        {category && <input type="hidden" name="category" value={category} />}
        <button type="submit" className="action-link" disabled={!ready}>Search</button>
      </form>

      {categories.length > 0 && <div className="chip-row search-categories" role="group" aria-label="Filter search by category">
        <button type="button" className="filter-chip" disabled={!ready} aria-pressed={!category} onClick={() => setCategory("")}>All categories</button>
        {categories.map((row) => <button type="button" className="filter-chip" key={row.id} disabled={!ready} onClick={() => setCategory(row.slug)}
          aria-pressed={category === row.slug}>{row.name}</button>)}
      </div>}

      {!wantsResults && <section className="search-suggestions" aria-label="Search suggestions">
        <h2>Try a search</h2>
        {popularTerms.length ? <div className="chip-row">
          {popularTerms.map((name) => <button key={name} type="button" className="filter-chip" disabled={!ready} onClick={() => setQuery(name)}>{name}</button>)}
        </div> : <p className="text-muted">Enter a dish or restaurant name to get started.</p>}
      </section>}

      {pending && <div className="search-loading" role="status">Searching {zone ?? "nearby kitchens"}…</div>}
      {error && <div className="empty-panel" role="alert">
        <CircleAlert aria-hidden="true" size={30} />
        <h2>{error}</h2>
        <button type="button" className="secondary-action" onClick={() => increment((value) => value + 1)}>Try again</button>
      </div>}
      {suggestions.length > 0 && <nav className="search-suggestions" aria-label="Search suggestions">
        <h2>Suggestions</h2>
        <ul className="chip-row">{suggestions.map((suggestion) => <li key={suggestion.id}>
          <Link className="filter-chip" href={suggestion.href}>{suggestion.name}</Link>
        </li>)}</ul>
      </nav>}

      {result && <section className="search-results" aria-label="Search results">
        <h2>{term ? `Search for “${term}”` : "Search results"}</h2>
        {result.restaurants.length === 0 && result.dishes.length === 0 && <div className="empty-panel">
          <Search aria-hidden="true" size={32} />
          <h3>No matches found</h3>
          <p>Try a different term or category.</p>
          <button type="button" className="secondary-action" onClick={() => { setQuery(""); setCategory(""); }}>Clear search</button>
        </div>}
        {result.restaurants.length > 0 && <div className="search-result-group">
          <h3>Restaurants</h3><KitchenGrid restaurants={result.restaurants} />
        </div>}
        {result.dishes.length > 0 && <div className="search-result-group">
          <h3>Dishes</h3>
          <ul className="menu-grid">
            {result.dishes.map((dish) => (
              <li key={dish.id}>
                <Link className="menu-card search-dish" href={`/restaurants/${dish.restaurant_slug}#dish-${dish.slug}`}>
                  <div className="menu-card-photo"><FoodImage path={dish.image_path} alt="" sizes="120px" /></div>
                  <div className="menu-card-body">
                    <DietIndicator vegetarian={dish.is_vegetarian} />
                    <h4>{dish.name}</h4>
                    <p>{dish.restaurant_name}</p>
                    <div className="menu-card-actions">
                      <strong>{formatPaise(dish.price_paise)}</strong>
                      {(!dish.is_available || dish.restaurant_open !== true) &&
                        <span className="item-unavailable">{!dish.is_available ? "Sold out" : "Ordering unavailable"}</span>}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>}
      </section>}
    </>
  );
}
