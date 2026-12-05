import { MapPin, Tag } from "lucide-react";
import Link from "next/link";
import { FoodImage } from "@/components/food-image";
import { hasOffer, scopeCatalog } from "@/features/discovery/catalog";
import { CatalogError, EmptyRestaurants, PreviewNotice } from "@/features/discovery/catalog-status";
import { CategoryCards } from "@/features/discovery/category-cards";
import { getDiscovery } from "@/features/discovery/data";
import { KitchenGrid } from "@/features/discovery/kitchen-grid";
import { SearchForm } from "@/features/discovery/search-form";

export default async function HomePage() {
  const { catalog, zone, source } = await getDiscovery();
  const restaurants = catalog ? scopeCatalog(catalog, zone).restaurants : [];
  const popular = restaurants.filter((row) => row.is_open === true)
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes).slice(0, 3);
  const offers = restaurants.filter(hasOffer);
  const categories = catalog?.categories.slice().sort((a, b) => a.sort_order - b.sort_order) ?? [];

  return (
    <div className="site-container home-page">
      <section className="hero" aria-label="Find food">
        <div className="hero-content">
          {zone && <p className="hero-area"><MapPin size={16} aria-hidden="true" /> {zone.name}</p>}
          <h1>Good Food.<br /><span>Great Mood.</span></h1>
          <p className="hero-description">Find your favorites from demo kitchens in Mangaluru.</p>
          <SearchForm />
        </div>
        <div className="hero-media">
          <FoodImage path="/food/cravzo-hero.webp" alt="Saffron biryani with roasted chicken, lime and herbs" priority optimize sizes="(max-width: 700px) calc(100vw - 2rem), (max-width: 1280px) 50vw, 616px" />
        </div>
      </section>
      {source === "preview" && <PreviewNotice />}

      {!catalog ? <CatalogError /> : <>
        {categories.length > 0 && <section className="home-section" aria-labelledby="categories-heading">
          <div className="section-heading"><h2 id="categories-heading">What are you craving?</h2></div>
          <CategoryCards categories={categories} />
        </section>}

        <section className="home-section" aria-labelledby="popular-heading">
          <div className="section-heading">
            <h2 id="popular-heading">Popular near you</h2>
            <Link className="text-link" href="/restaurants?rating=1">Top rated</Link>
          </div>
          {popular.length ? <KitchenGrid restaurants={popular} /> :
            <EmptyRestaurants title="No open kitchens yet" detail="Check the nearby restaurants or change delivery area." />}
        </section>

        <section className="home-section" aria-labelledby="offers-heading">
          <div className="section-heading">
            <h2 id="offers-heading">Available offers</h2>
            {offers.length > 0 && <Link className="text-link" href="/restaurants?offers=1">See all offers</Link>}
          </div>
          {offers.length ? <ul className="offers-grid">
            {offers.map((restaurant) => (
              <li key={restaurant.id}>
                <Link href={`/restaurants/${restaurant.slug}`} className="offer-card" prefetch={false}>
                  <span className="offer-icon"><Tag size={21} aria-hidden="true" /></span>
                  <span><strong>{restaurant.offer_text}</strong><small>{restaurant.name} · Demo offer</small></span>
                </Link>
              </li>
            ))}
          </ul> : <p className="section-note">No demo offers in this area right now.</p>}
        </section>

        <section className="home-section" aria-labelledby="nearby-heading">
          <div className="section-heading">
            <div><h2 id="nearby-heading">All nearby restaurants</h2>
              {zone && <p>Serving {zone.name}</p>}</div>
            <Link className="text-link" href="/restaurants">Browse and filter</Link>
          </div>
          {restaurants.length ? <KitchenGrid restaurants={restaurants} /> :
            <EmptyRestaurants title="No restaurants in this area" detail="Choose another delivery area in the navigation." />}
        </section>
      </>}
    </div>
  );
}
