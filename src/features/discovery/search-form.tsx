import { Search } from "lucide-react";

export function SearchForm() {
  return (
    <form className="search-form hero-search" action="/search" method="get" role="search" aria-label="Find food">
      <Search aria-hidden="true" size={21} className="shrink-0 text-muted" />
      <label className="sr-only" htmlFor="home-search">Dish or restaurant</label>
      <input id="home-search" name="q" type="search" maxLength={80} placeholder="Dish or restaurant" />
      <button type="submit" className="action-link shrink-0">Search</button>
    </form>
  );
}
