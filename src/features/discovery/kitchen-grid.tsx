import { Clock3, Star } from "lucide-react";
import Link from "next/link";
import { FoodImage } from "@/components/food-image";
import { formatPaise, hasOffer, type Restaurant } from "./catalog";

export function RestaurantAvailability({ restaurant }: { restaurant: Restaurant }) {
  return <span className={`availability${restaurant.is_open === true ? " availability-open" : ""}`}>
    <span aria-hidden="true" />
    {restaurant.is_open === true ? "Open" : restaurant.is_open === false ? "Closed" : "Availability unconfirmed"}
  </span>;
}

export function KitchenGrid({ restaurants }: { restaurants: Restaurant[] }) {
  return (
    <ul className="kitchen-grid">
      {restaurants.map((restaurant) => (
        <li key={restaurant.id} className="min-w-0">
          <Link href={`/restaurants/${restaurant.slug}`} className="kitchen-card" prefetch={false}>
            <div className="kitchen-media">
              <FoodImage path={restaurant.image_path} alt="" />
              {hasOffer(restaurant) && <span className="photo-offer">{restaurant.offer_text}</span>}
            </div>
            <div className="kitchen-body">
              <div className="kitchen-heading">
                <h3>{restaurant.name}</h3>
                <span className="rating-pill" aria-label={`Sample rating ${restaurant.rating.toFixed(1)} out of 5`}>
                  <Star size={13} fill="currentColor" aria-hidden="true" />{restaurant.rating.toFixed(1)}
                </span>
              </div>
              <p>{restaurant.cuisine}</p>
              <div className="kitchen-meta">
                <span><Clock3 size={15} aria-hidden="true" /> {restaurant.eta_minutes} min</span>
                <span>{restaurant.price_for_two_paise === null ? "Price unlisted" : `${formatPaise(restaurant.price_for_two_paise)} for two`}</span>
              </div>
              <RestaurantAvailability restaurant={restaurant} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
