"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { FoodImage } from "@/components/food-image";
import { addDish, useBasket } from "@/features/cart/basket";
import { maxCartQuantity } from "@/features/cart/contract";
import { formatPaise } from "@/features/discovery/catalog";
import { DietIndicator } from "@/features/discovery/restaurant-menu";
import { maxSmartQueryLength, type SmartError, type SmartResult } from "./contract";

type SearchState = {
  result: SmartResult | null;
  error: string;
  pending: boolean;
  fallback: string;
  requestedAI: boolean;
};

function regularSearchHref(query: string) {
  return query ? "/search?" + new URLSearchParams({ q: query }) : "/search";
}

function Results({ result, requestedAI }: { result: SmartResult; requestedAI: boolean }) {
  const [notice, setNotice] = useState("");
  const basket = useBasket();
  const { intent, mode, dishes, zone } = result;
  const hints = [
    intent.foodPreference?.replaceAll("-", " "),
    intent.cuisine,
    intent.vegetarian === null ? null : intent.vegetarian ? "Vegetarian" : "Non-vegetarian",
    intent.maxBudgetPaise === null ? null : "Up to " + formatPaise(intent.maxBudgetPaise),
    ...intent.keywords,
  ].filter(Boolean);

  return (
    <section className="search-results" aria-label="Matching dishes">
      <div className="section-heading">
        <div>
          <h2>{dishes.length} matching {dishes.length === 1 ? "dish" : "dishes"}</h2>
          <p role="status">{mode === "ai" ? "AI-assisted query parsing" : "Rule-based search"}
            {requestedAI && mode === "rules" ? " · AI interpretation was unavailable" : ""}</p>
        </div>
      </div>
      {hints.length > 0 && <ul className="chip-row smart-filters" aria-label="Interpreted search preferences">
        {hints.map((hint, index) => <li key={index} className="filter-chip">{hint}</li>)}
      </ul>}
      <p role="status" className="sr-only">{notice}</p>
      {dishes.length === 0 ? <div className="empty-panel">
        <h3>No dishes match your preferences</h3>
        <p>Try changing your budget or using fewer keywords.</p>
        <Link className="secondary-action" href={regularSearchHref(result.fallbackQuery)}>Try regular search</Link>
      </div> : <ul className="menu-grid">
        {dishes.map(({ item, restaurant }) => {
          const quantity = basket?.zone === zone && basket.restaurant.id === restaurant.id
            ? basket.items.find(({ id }) => id === item.id)?.quantity ?? 0 : 0;
          return <li key={item.id} className="menu-card">
            <div className="menu-card-photo"><FoodImage path={item.image_path} alt="" sizes="120px" /></div>
            <div className="menu-card-body">
              <DietIndicator vegetarian={item.is_vegetarian} />
              <h3>{item.name}</h3>
              <Link className="text-link" href={`/restaurants/${restaurant.slug}#dish-${item.slug}`}>{restaurant.name}</Link>
              <p>{item.description}</p>
              <div className="menu-card-actions">
                <strong>{formatPaise(item.price_paise)}</strong>
                <button type="button" className="add-button" aria-label={`Add ${item.name} to cart`}
                  disabled={quantity >= maxCartQuantity} onClick={() => setNotice(addDish(zone, restaurant, item))}>
                  <Plus size={16} aria-hidden="true" />
                  {quantity >= maxCartQuantity ? "Cart limit reached" : quantity > 0 ? `Add · ${quantity}` : "Add"}
                </button>
              </div>
            </div>
          </li>;
        })}
      </ul>}
    </section>
  );
}

export function SmartFinder({ aiConfigured }: { aiConfigured: boolean }) {
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [useAI, setUseAI] = useState(false);
  const [state, setState] = useState<SearchState | null>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    setReady(true);
    return () => active.current?.abort();
  }, []);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const requestedAI = aiConfigured && useAI;
    const fallback = text.slice(0, 80).trim();
    const pending = { result: null, error: "", pending: true, fallback, requestedAI };
    setState(pending);
    try {
      const response = await fetch("/api/smart-food", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: text, useAI: requestedAI }), signal: controller.signal,
      });
      const outcome: SmartResult | SmartError = await response.json();
      if (controller.signal.aborted) return;
      if ("error" in outcome) {
        setState({ ...pending, pending: false, error: outcome.error, fallback: outcome.fallbackQuery ?? fallback });
      } else if (response.ok && Array.isArray(outcome.dishes)) {
        setState({ ...pending, pending: false, result: outcome });
      } else throw new Error("Invalid finder result.");
    } catch {
      if (!controller.signal.aborted) setState({ ...pending, pending: false, error: "Smart Food Finder is unavailable. Try regular search." });
    }
  }

  return (
    <>
      <form className="smart-form" role="search" aria-label="Smart food search" onSubmit={search}>
        <label htmlFor="smart-query">Describe what you want to eat</label>
        <div className="search-form smart-search-input">
          <Search size={20} className="text-muted shrink-0" aria-hidden="true" />
          <input id="smart-query" type="search" disabled={!ready} value={query} onChange={(event) => setQuery(event.target.value)}
            maxLength={maxSmartQueryLength} placeholder="Vegetarian pizza under ₹400" required />
          <button type="submit" className="action-link" disabled={!query.trim() || state?.pending}>Find dishes</button>
        </div>
        {aiConfigured ? <label className="smart-ai-option">
          <input type="checkbox" disabled={!ready} checked={useAI} onChange={(event) => setUseAI(event.target.checked)} />
          <span>Use AI to interpret this query</span>
        </label> : <p className="cart-note">Rule-based search</p>}
      </form>
      {state?.pending && <p role="status" className="search-loading">Checking the food catalog…</p>}
      {state?.error && <div className="empty-panel">
        <p role="alert">{state.error}</p>
        <Link className="secondary-action" href={regularSearchHref(state.fallback)}>Try regular search</Link>
      </div>}
      {state?.result && <Results result={state.result} requestedAI={state.requestedAI} />}
    </>
  );
}
