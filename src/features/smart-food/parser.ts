import { maxBudgetPaise, type SmartIntent } from "./contract";

export type FoodVocabulary = {
  categories: { slug: string; name: string }[];
  cuisines: string[];
};

const stopWords = new Set([
  "a", "an", "and", "any", "are", "as", "at", "can", "could", "craving", "dinner", "dish", "do",
  "find", "food", "for", "get", "give", "have", "i", "im", "in", "is", "it", "like", "looking",
  "lunch", "me", "meal", "near", "nearby", "of", "or", "option", "please", "prefer", "recommend",
  "search", "show", "some", "something", "suggest", "that", "the", "to", "want", "with", "would", "you",
  "around", "available", "cost", "costing", "friendly", "maximum", "max", "mood", "on", "only", "priced",
]);
const knownCuisines = ["American", "Bakery", "Chinese", "Coastal", "Continental", "Indian", "Italian", "Japanese",
  "Korean", "Mexican", "North Indian", "South Indian", "Thai"];
const categoryAliases = new Map<string, { generic: string[]; dishes: string[] }>([
  ["biryani", { generic: ["biriyani", "briyani"], dishes: [] }],
  ["south-indian", { generic: [], dishes: ["dosa", "idli", "uttapam"] }],
  ["chinese", { generic: [], dishes: ["dumpling", "noodle", "fried rice"] }],
  ["desserts", { generic: ["sweet", "sweets", "something sweet"], dishes: ["brownie", "cake", "ice cream", "mousse"] }],
  ["healthy-food", { generic: ["healthy", "light meal"], dishes: ["salad", "grain bowl"] }],
  ["beverages", { generic: ["drink", "drinks", "refreshment"], dishes: ["coffee", "soda", "shake", "buttermilk"] }],
]);

const numeric = "(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(?!\\d|[.,]\\d)";
const prefix = "(?:₹|rs\\.?\\s*|inr\\s*)";
const bound = "\\b(?:under|below|within|less\\s+than|no\\s+more\\s+than|up\\s+to|at\\s+most|maximum(?:\\s+budget)?|max(?:\\s+budget)?|budget(?:\\s+of|\\s+is)?)\\s*[:=]?\\s*";
const budgetPattern = new RegExp(bound + prefix + "?\\s*" + numeric + "(?:\\s*rupees?)?|" +
  prefix + "\\s*" + numeric + "|" + numeric + "\\s*(?:rupees?\\b|(?:or\\s+less|and\\s+under)\\b)", "giu");
const nonVeg = /\b(?:non[\s-]*veg(?:etarian)?|not\s+vegetarian|no\s+veg)\b/giu;
const veg = /\b(?:veg(?:etarian)?|no\s+meat|meat[\s-]*free)\b/giu;

function singular(word: string) {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  return word.length > 3 && /[^sui]s$/.test(word) ? word.slice(0, -1) : word;
}

export function foodWords(value: string) {
  return (value.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(singular);
}

export function hasPhrase(text: string[], phrase: string) {
  const needle = foodWords(phrase);
  return needle.length > 0 && text.some((_, index) => needle.every((word, offset) => text[index + offset] === word));
}

function toPaise(value: string) {
  const [whole, fraction = ""] = value.replaceAll(",", "").split(".");
  return Math.min(maxBudgetPaise, Number(whole) * 100 + Number(fraction.padEnd(2, "0")));
}

function orderPhrases<T extends { phrase: string }>(values: T[]) {
  return values.sort((a, b) => foodWords(b.phrase).length - foodWords(a.phrase).length || b.phrase.length - a.phrase.length);
}

export function catalogCuisines(cuisines: string[], categories: FoodVocabulary["categories"]) {
  const known = new Set(knownCuisines.map((name) => foodWords(name).join(" ")));
  const foodTypes = new Set(categories.flatMap(({ name, slug }) => {
    const aliases = categoryAliases.get(slug);
    return [name, ...(aliases?.generic ?? []), ...(aliases?.dishes ?? [])].map((term) => foodWords(term).join(" "));
  }));
  return cuisines.filter((cuisine) => {
    const term = foodWords(cuisine).join(" ");
    return known.has(term) || !foodTypes.has(term);
  });
}

export function parseFoodQuery(query: string, vocabulary: FoodVocabulary): SmartIntent {
  let maxBudget: number | null = null;
  let wantsVeg = false;
  let wantsNonVeg = false;
  const searchable = query.normalize("NFKC").replaceAll(budgetPattern, (_, a, b, c) => {
    const amount = toPaise(a ?? b ?? c);
    maxBudget = maxBudget === null ? amount : Math.min(amount, maxBudget);
    return " ";
  }).replaceAll(nonVeg, () => {
    wantsNonVeg = true;
    return " ";
  }).replaceAll(veg, () => {
    wantsVeg = true;
    return " ";
  });
  const words = foodWords(searchable);
  const cuisine = orderPhrases([...new Set([...vocabulary.cuisines, ...knownCuisines])]
    .map((name) => ({ name, phrase: name }))).find(({ phrase }) => hasPhrase(words, phrase));
  const matches = vocabulary.categories.flatMap(({ name, slug }) => {
    // A phrase such as Chinese can be a cuisine as well as a category.
    const aliases = categoryAliases.get(slug);
    return [name, ...(aliases?.generic ?? [])].map((phrase) => ({ slug, phrase, dish: false }))
      .concat((aliases?.dishes ?? []).map((phrase) => ({ slug, phrase, dish: true })));
  });
  const preference = orderPhrases(matches).find(({ phrase }) =>
    hasPhrase(words, phrase) && (!cuisine || foodWords(phrase).join(" ") !== foodWords(cuisine.phrase).join(" ")));

  const consumed = new Set([
    ...foodWords(cuisine?.phrase ?? ""),
    ...foodWords(preference && !preference.dish ? preference.phrase : ""),
  ]);
  const keywords = [...new Set(words.filter((word) => word.length > 1 && word.length <= 40 && !stopWords.has(word) &&
    !consumed.has(word) && !/^\d+$/.test(word)))].slice(0, 12);

  return {
    foodPreference: preference?.slug ?? null, cuisine: cuisine?.name ?? null,
    maxBudgetPaise: maxBudget, vegetarian: wantsNonVeg ? false : wantsVeg ? true : null, keywords,
  };
}

export function mergeFoodIntent(rules: SmartIntent, model: SmartIntent, vocabulary: FoodVocabulary): SmartIntent {
  const keywords = [...new Set(model.keywords.flatMap(foodWords))]
    .filter((word) => word.length > 1 && word.length <= 40 && !stopWords.has(word)).slice(0, 12);
  return {
    foodPreference: rules.foodPreference ?? vocabulary.categories.find(({ slug }) => slug === model.foodPreference)?.slug ?? null,
    cuisine: rules.cuisine ?? vocabulary.cuisines.find((cuisine) =>
      model.cuisine && foodWords(cuisine).join(" ") === foodWords(model.cuisine).join(" ")) ?? null,
    maxBudgetPaise: rules.maxBudgetPaise ?? model.maxBudgetPaise,
    vegetarian: rules.vegetarian ?? model.vegetarian,
    keywords: keywords.length ? keywords : rules.keywords,
  };
}
