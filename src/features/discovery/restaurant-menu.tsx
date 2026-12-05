"use client";

import { Leaf, Plus, Search } from "lucide-react";
import { useState } from "react";
import { FoodImage } from "@/components/food-image";
import { addDish, useBasket } from "@/features/cart/basket";
import { maxCartQuantity } from "@/features/cart/contract";
import { formatPaise, type Category, type MenuItem, type Restaurant } from "./catalog";

export function DietIndicator({ vegetarian }: { vegetarian: boolean | null }) {
  if (vegetarian === null) return <span className="diet-label">Diet unlisted</span>;
  return <span className={`diet-label ${vegetarian ? "diet-veg" : "diet-nonveg"}`}>
    <span className="diet-icon" aria-hidden="true"><span /></span>
    {vegetarian ? "Veg" : "Non-veg"}
  </span>;
}

export function RestaurantMenu({ restaurant, categories, items, zone }: {
  restaurant: Restaurant; categories: Category[]; items: MenuItem[]; zone: string;
}) {
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const basket = useBasket();
  const term = query.trim().toLocaleLowerCase();
  const visible = items.filter((item) => [item.name, item.description].some((field) => field.toLocaleLowerCase().includes(term)));
  const grouped = categories.map((category) => ({
    category, dishes: visible.filter((item) => item.category_id === category.id),
  })).filter(({ dishes }) => dishes.length > 0);

  return (
    <section className="menu-section" aria-labelledby="menu-heading">
      <div className="section-heading"><h2 id="menu-heading">Menu</h2></div>
      <div className="search-form menu-search" role="search" aria-label="Search this menu">
        <Search size={20} className="text-muted" aria-hidden="true" />
        <label className="sr-only" htmlFor="menu-query">Search within menu</label>
        <input id="menu-query" type="search" value={query} maxLength={80} placeholder="Search within menu"
          onChange={(event) => setQuery(event.target.value)} />
        {query && <button type="button" className="text-link" onClick={() => setQuery("")}>Clear</button>}
      </div>
      {restaurant.is_pure_veg && <p className="menu-veg-note"><Leaf size={17} aria-hidden="true" /> Pure vegetarian kitchen</p>}
      {grouped.length > 0 && <nav className="chip-row menu-jump" aria-label="Menu categories">
        {grouped.map(({ category }) => <a className="filter-chip" key={category.id} href={`#menu-${category.slug}`}>{category.name}</a>)}
      </nav>}
      <p className="sr-only" role="status">{notice}</p>
      {grouped.length === 0 && <div className="empty-panel">
        <h3>{term ? "No dishes matched your search" : "Menu items are unavailable"}</h3>
        {term && <button type="button" className="secondary-action" onClick={() => setQuery("")}>Clear menu search</button>}
      </div>}
      {grouped.map(({ category, dishes }) => (
        <section key={category.id} className="menu-group" id={`menu-${category.slug}`} aria-labelledby={`heading-${category.slug}`}>
          <h3 id={`heading-${category.slug}`}>{category.name}</h3>
          <ul className="menu-grid">
            {dishes.map((dish) => {
              const quantity = basket?.zone === zone && basket.restaurant.id === restaurant.id
                ? basket.items.find(({ id }) => id === dish.id)?.quantity ?? 0 : 0;
              const enabled = restaurant.is_open === true && dish.is_available;
              return (
                <li key={dish.id} className="menu-card" id={`dish-${dish.slug}`}>
                  <div className="menu-card-photo"><FoodImage path={dish.image_path} alt="" sizes="120px" /></div>
                  <div className="menu-card-body">
                    <DietIndicator vegetarian={dish.is_vegetarian} />
                    <h4>{dish.name}</h4>
                    <p>{dish.description}</p>
                    <div className="menu-card-actions">
                      <strong>{formatPaise(dish.price_paise)}</strong>
                      {enabled && quantity < maxCartQuantity ?
                        <button type="button" className="add-button" aria-label={`Add ${dish.name} to cart`}
                          onClick={() => setNotice(addDish(zone, restaurant, dish))}>
                          <Plus size={16} aria-hidden="true" /> {quantity > 0 ? `Add · ${quantity}` : "Add"}
                        </button> : <span className="item-unavailable">{!dish.is_available ? "Sold out" :
                          !enabled ? "Ordering unavailable" : "Cart limit reached"}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}
