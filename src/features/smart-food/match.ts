import { scopeCatalog, splitCuisines, type Catalog, type Zone } from "@/features/discovery/catalog";
import { type SmartDish, type SmartIntent } from "./contract";
import { catalogCuisines, foodWords, hasPhrase, type FoodVocabulary } from "./parser";

export function foodVocabulary(catalog: Catalog): FoodVocabulary {
  const categories = catalog.categories.map(({ slug, name }) => ({ slug, name }));
  const cuisines = [...new Set(catalog.restaurants.flatMap(({ cuisine }) => splitCuisines(cuisine)))];
  return { categories, cuisines: catalogCuisines(cuisines, categories) };
}

export function matchFood(catalog: Catalog, zone: Zone, intent: SmartIntent): SmartDish[] {
  if (intent.foodPreference === null && intent.cuisine === null && intent.vegetarian === null &&
    intent.maxBudgetPaise === null && !intent.keywords.length) return [];

  const { items, restaurants } = scopeCatalog(catalog, zone);
  const kitchens = new Map(restaurants.filter(({ is_open }) => is_open === true).map((kitchen) => [kitchen.id, kitchen]));
  const categories = new Map(catalog.categories.map((category) => [category.id, category]));
  const keywordSet = new Set(intent.keywords.flatMap(foodWords));
  const found = [];

  for (const item of items) {
    const restaurant = kitchens.get(item.restaurant_id);
    const category = categories.get(item.category_id);
    if (!restaurant || !category || !item.is_available) continue;
    if (intent.foodPreference !== null && category.slug !== intent.foodPreference) continue;
    if (intent.vegetarian !== null && item.is_vegetarian !== intent.vegetarian) continue;
    if (intent.maxBudgetPaise !== null && item.price_paise > intent.maxBudgetPaise) continue;
    if (intent.cuisine && !hasPhrase(foodWords(restaurant.cuisine), intent.cuisine)) continue;

    const title = new Set(foodWords(item.name));
    const tags = new Set(foodWords(category.name + " " + restaurant.name + " " + restaurant.cuisine));
    const description = new Set(foodWords(item.description));
    if ([...keywordSet].some((word) => !title.has(word) && !tags.has(word) && !description.has(word))) continue;
    const score = [...keywordSet].reduce((sum, word) => sum + (title.has(word) ? 4 : tags.has(word) ? 2 : 1), 0);
    found.push({ item, restaurant, score });
  }

  return found.sort((a, b) => b.score - a.score || a.item.price_paise - b.item.price_paise ||
    b.restaurant.rating - a.restaurant.rating || a.item.id.localeCompare(b.item.id)).slice(0, 24)
    .map(({ item, restaurant: { id, name, slug, cuisine } }) => ({ item, restaurant: { id, name, slug, cuisine } }));
}

export function normalSearchTerm(query: string, intent: SmartIntent, vocabulary: FoodVocabulary) {
  return (intent.keywords.join(" ") || vocabulary.categories.find(({ slug }) => slug === intent.foodPreference)?.name ||
    intent.cuisine || query).slice(0, 80).trim();
}
