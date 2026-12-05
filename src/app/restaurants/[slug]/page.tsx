import type { Metadata } from "next";
import Link from "next/link";
import { Clock3, MapPin, Star, Tag } from "lucide-react";
import { notFound } from "next/navigation";
import { FoodImage } from "@/components/food-image";
import { formatPaise, hasOffer, scopeCatalog } from "@/features/discovery/catalog";
import { CatalogError, PreviewNotice } from "@/features/discovery/catalog-status";
import { getDiscovery } from "@/features/discovery/data";
import { RestaurantAvailability } from "@/features/discovery/kitchen-grid";
import { RestaurantMenu } from "@/features/discovery/restaurant-menu";
import { restaurantSlug } from "@/lib/route-params";

export const metadata: Metadata = { title: "Restaurant menu" };

export default async function RestaurantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: value } = await params;
  const slug = restaurantSlug.safeParse(value);
  if (!slug.success) notFound();
  const { catalog, zone, source } = await getDiscovery();

  if (!catalog) return <div className="site-container page-section"><CatalogError /></div>;
  if (!catalog.restaurants.some((row) => row.slug === slug.data)) notFound();
  const scoped = scopeCatalog(catalog, zone);
  const restaurant = scoped.restaurants.find((row) => row.slug === slug.data);
  if (!restaurant || !zone) return (
    <div className="site-container page-section">
      <header className="catalog-heading"><h1>Menu unavailable</h1>
        <p>This menu is unavailable in {zone?.name ?? "your selected delivery area"}.</p>
      </header>
      <Link href="/restaurants" className="action-link">Browse nearby restaurants</Link>
    </div>
  );
  return (
    <div className="site-container page-section">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/restaurants">Restaurants</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{restaurant.name}</span></nav>
      <section className="restaurant-hero">
        <div className="restaurant-hero-text">
          <RestaurantAvailability restaurant={restaurant} />
          <h1>{restaurant.name}</h1>
          <p className="restaurant-cuisine">{restaurant.cuisine}</p>
          <p>{restaurant.description}</p>
          <div className="restaurant-facts">
            <span><Star size={17} aria-hidden="true" /> {restaurant.rating.toFixed(1)} sample rating</span>
            <span><Clock3 size={17} aria-hidden="true" /> {restaurant.eta_minutes} min estimate</span>
            {restaurant.price_for_two_paise !== null && <span>{formatPaise(restaurant.price_for_two_paise)} for two</span>}
            <span><MapPin size={17} aria-hidden="true" /> {restaurant.locality}</span>
          </div>
        </div>
        <div className="restaurant-hero-media"><FoodImage path={restaurant.image_path} alt="" priority /></div>
      </section>
      {source === "preview" && <PreviewNotice />}
      {hasOffer(restaurant) && <p className="menu-offer"><Tag size={19} aria-hidden="true" />
        <strong>{restaurant.offer_text}</strong><span>Demo offer</span></p>}
      <RestaurantMenu key={`${zone.id}/${restaurant.id}`} restaurant={restaurant} categories={catalog.categories}
        zone={zone.slug} items={scoped.items.filter((item) => item.restaurant_id === restaurant.id)} />
    </div>
  );
}
