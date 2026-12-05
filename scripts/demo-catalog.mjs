import { createHash } from "node:crypto";

export const fallbackImage = "/food/fallback.webp";

function id(kind, slug) {
  const hash = createHash("sha256").update(`cravzo:demo:v1:${kind}:${slug}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

const zoneNames = [
  ["mangaluru-central", "Mangaluru Central"],
  ["bejai", "Bejai"],
  ["kankanady", "Kankanady"],
  ["surathkal", "Surathkal"],
];
const categoryNames = [
  ["biryani", "Biryani"], ["pizza", "Pizza"], ["burgers", "Burgers"], ["south-indian", "South Indian"],
  ["chinese", "Chinese"], ["desserts", "Desserts"], ["healthy-food", "Healthy Food"], ["beverages", "Beverages"],
];

const kitchens = [
  {
    slug: "spice-junction", name: "Spice Junction", cuisine: "Biryani · Indian", locality: "Market Lane",
    description: "Slow-cooked rice, toasted spices and generous sides.",
    rating: 4.7, eta: 28, photo: "biryani", zones: ["mangaluru-central", "bejai", "kankanady"],
    menu: [
      ["saffron-chicken-biryani", "Saffron Chicken Biryani", "Basmati rice, roasted chicken and caramelized onions.", 289, "biryani"],
      ["garden-biryani", "Garden Biryani", "Seasonal vegetables, mint and fragrant saffron rice.", 229, "biryani"],
      ["egg-dum-biryani", "Egg Dum Biryani", "Spiced basmati steamed with boiled eggs.", 239, "biryani"],
      ["pepper-paneer-biryani", "Pepper Paneer Biryani", "Soft paneer and cracked pepper layered with rice.", 269, "biryani"],
      ["mint-buttermilk", "Mint Buttermilk", "Chilled yogurt blended with mint and cumin.", 69, "beverages"],
    ],
  },
  {
    slug: "urban-slice", name: "Urban Slice", cuisine: "Pizza · Italian", locality: "Cedar Cross",
    description: "Hand-stretched pizzas baked with slow tomato sauce.",
    rating: 4.6, eta: 32, photo: "pizza", zones: ["mangaluru-central", "bejai"],
    menu: [
      ["basil-margherita", "Basil Margherita", "Tomato, mozzarella and fresh basil.", 329, "pizza"],
      ["roasted-mushroom-pizza", "Roasted Mushroom Pizza", "Garlicky mushrooms and aged cheese.", 379, "pizza"],
      ["chili-corn-pizza", "Chili Corn Pizza", "Sweetcorn, red chili and mozzarella.", 349, "pizza"],
      ["smoked-chicken-pizza", "Smoked Chicken Pizza", "Smoked chicken, peppers and a tangy tomato base.", 419, "pizza"],
      ["grapefruit-soda", "Grapefruit Soda", "Sparkling grapefruit with a pinch of sea salt.", 99, "beverages"],
    ],
  },
  {
    slug: "burger-district", name: "Burger District", cuisine: "Burgers · American", locality: "Willow Square",
    description: "Crisp-edged burgers and bright house sauces.",
    rating: 4.5, eta: 24, photo: "burger", zones: ["bejai", "kankanady", "surathkal"],
    menu: [
      ["double-smash", "Double Smash Burger", "Two seared patties, cheddar and house sauce.", 309, "burgers"],
      ["paprika-chicken-burger", "Paprika Chicken Burger", "Crispy chicken, slaw and smoky paprika dressing.", 279, "burgers"],
      ["black-bean-burger", "Black Bean Burger", "Bean patty, pickled onions and lettuce.", 229, "burgers"],
      ["mushroom-melt", "Mushroom Melt Burger", "Mushrooms, caramelized onions and melted cheese.", 269, "burgers"],
      ["vanilla-malt", "Vanilla Malt Shake", "Vanilla ice cream blended with toasted malt.", 149, "beverages"],
    ],
  },
  {
    slug: "dosa-street", name: "Dosa Street", cuisine: "Dosa · South Indian", locality: "Jacaranda Court",
    description: "Hot griddle dosas and fresh coconut chutney.",
    rating: 4.8, eta: 21, photo: "dosa", zones: ["mangaluru-central", "kankanady", "surathkal"],
    menu: [
      ["masala-dosa", "Masala Dosa", "Crisp dosa filled with turmeric potatoes.", 159, "south-indian"],
      ["ghee-podi-dosa", "Ghee Podi Dosa", "Roasted dosa with ghee and a lentil spice blend.", 179, "south-indian"],
      ["set-dosa", "Set Dosa", "Three soft dosas with chutney and sambar.", 149, "south-indian"],
      ["neer-dosa", "Neer Dosa", "Delicate rice crepes with coconut chutney.", 139, "south-indian"],
      ["filter-coffee", "Filter Coffee", "South Indian coffee and steamed milk.", 69, "beverages"],
    ],
  },
  {
    slug: "coastal-kitchen", name: "Coastal Kitchen", cuisine: "Coastal · South Indian", locality: "Harbour Grove",
    description: "Coconut curries and rice plates inspired by the coast.",
    rating: 3.9, eta: 34, photo: "coastal", zones: ["mangaluru-central", "kankanady", "surathkal"],
    menu: [
      ["coastal-fish-curry", "Coastal Fish Curry", "Tamarind and coconut fish curry with steamed rice.", 339, "south-indian", "coastal"],
      ["pepper-prawn-rice", "Pepper Prawn Rice", "Prawns, black pepper and fragrant coconut rice.", 359, "south-indian", "coastal"],
      ["coconut-vegetable-stew", "Coconut Vegetable Stew", "Seasonal vegetables simmered in coconut milk.", 229, "south-indian", "coastal"],
      ["mangaluru-chicken-curry", "Mangaluru Chicken Curry", "Chicken, roasted coconut and a side of rice.", 289, "south-indian", "coastal"],
      ["ginger-kokum", "Ginger Kokum Cooler", "Tart kokum juice with ginger and lime.", 89, "beverages"],
    ],
  },
  {
    slug: "wok-republic", name: "Wok Republic", cuisine: "Chinese · Dumplings", locality: "Lotus Walk",
    description: "Hand-folded dumplings and high-heat wok favorites.",
    rating: 4.6, eta: 29, photo: "dumplings", zones: ["bejai", "kankanady"],
    menu: [
      ["chili-crisp-dumplings", "Chili Crisp Dumplings", "Vegetable dumplings in a house chili crisp.", 219, "chinese"],
      ["ginger-chicken-dumplings", "Ginger Chicken Dumplings", "Steamed chicken dumplings with spring onion.", 249, "chinese"],
      ["sesame-hakka-noodles", "Sesame Hakka Noodles", "Wok noodles with sesame and crunchy greens.", 229, "chinese", "fallback"],
      ["wok-tofu", "Garlic Wok Tofu", "Crispy tofu and vegetables in a garlic glaze.", 249, "chinese", "fallback"],
      ["basil-lime-soda", "Basil Lime Soda", "Sweet basil and lime in chilled soda.", 89, "beverages"],
    ],
  },
  {
    slug: "sweet-theory", name: "Sweet Theory", cuisine: "Desserts · Bakery", locality: "Sandalwood Plaza",
    description: "Small-batch bakes and chilled desserts.",
    rating: 4.8, eta: 25, photo: "dessert", zones: ["mangaluru-central", "bejai", "surathkal"],
    menu: [
      ["warm-cocoa-brownie", "Warm Cocoa Brownie", "Dark cocoa brownie with vanilla ice cream.", 169, "desserts"],
      ["cardamom-cheesecake", "Cardamom Cheesecake", "A baked cheesecake with cardamom and biscuit crumbs.", 229, "desserts"],
      ["chocolate-mousse", "Dark Chocolate Mousse", "Whipped dark chocolate with cocoa nibs.", 179, "desserts"],
      ["berry-yogurt-pot", "Berry Yogurt Pot", "Whipped yogurt, berry compote and oat crumble.", 159, "desserts"],
      ["cold-cocoa", "Cold Cocoa", "Chilled cocoa milk and grated dark chocolate.", 129, "beverages"],
    ],
  },
  {
    slug: "green-bowl", name: "Green Bowl", cuisine: "Healthy Food · Salads", locality: "Palmlight Avenue",
    description: "Colorful grain bowls, crunchy greens and bright dressings.",
    rating: 4.5, eta: 26, photo: "salad", zones: ["bejai", "kankanady", "surathkal"],
    menu: [
      ["roasted-chickpea-bowl", "Roasted Chickpea Bowl", "Roasted chickpeas, avocado and cabbage over grain.", 259, "healthy-food"],
      ["lemon-millet-bowl", "Lemon Millet Bowl", "Millet, cucumber and lentils with lemon dressing.", 239, "healthy-food"],
      ["tandoori-paneer-salad", "Tandoori Paneer Salad", "Warm paneer, leafy greens and mint yogurt.", 279, "healthy-food"],
      ["sesame-tofu-bowl", "Sesame Tofu Bowl", "Grilled tofu, rice and sesame greens.", 269, "healthy-food"],
      ["cucumber-lime-fizz", "Cucumber Lime Fizz", "Fresh cucumber and lime in sparkling water.", 99, "beverages"],
    ],
  },
];

const discoveryByKitchen = {
  "spice-junction": { price: 520, vegetarian: false, open: true, offer: "20% off on orders above ₹399" },
  "urban-slice": { price: 680, vegetarian: false, open: true, offer: "15% off on pizzas" },
  "burger-district": { price: 500, vegetarian: false, open: true, offer: null },
  "dosa-street": { price: 340, vegetarian: true, open: true, offer: "10% off on dosas" },
  "coastal-kitchen": { price: 650, vegetarian: false, open: false, offer: null },
  "wok-republic": { price: 460, vegetarian: false, open: true, offer: "15% off on orders above ₹349" },
  "sweet-theory": { price: 380, vegetarian: true, open: true, offer: null },
  "green-bowl": { price: 540, vegetarian: true, open: true, offer: null },
};

const nonVegetarian = new Set([
  "saffron-chicken-biryani", "egg-dum-biryani", "smoked-chicken-pizza", "double-smash",
  "paprika-chicken-burger", "coastal-fish-curry", "pepper-prawn-rice", "mangaluru-chicken-curry", "ginger-chicken-dumplings",
]);

const imageByCategory = {
  biryani: "biryani", pizza: "pizza", burgers: "burger", "south-indian": "dosa",
  chinese: "dumplings", desserts: "dessert", "healthy-food": "salad", beverages: "fallback",
};

export function buildDemoCatalog() {
  return {
    zones: zoneNames.map(([slug, name]) => ({ id: id("zone", slug), slug, name })),
    categories: categoryNames.map(([slug, name], index) => ({
      id: id("category", slug), slug, name, sort_order: index, image_path: `/food/${imageByCategory[slug]}.webp`,
    })),
    restaurants: kitchens.map(({ slug, name, description, cuisine, locality, rating, eta, photo }) => ({
      id: id("restaurant", slug), slug, name, description, cuisine, locality, rating,
      eta_minutes: eta, image_path: `/food/${photo}.webp`,
      is_pure_veg: discoveryByKitchen[slug].vegetarian, is_open: discoveryByKitchen[slug].open,
      price_for_two_paise: discoveryByKitchen[slug].price * 100, offer_text: discoveryByKitchen[slug].offer,
    })),
    restaurant_zones: kitchens.flatMap(({ slug, zones }) =>
      zones.map((zone) => ({ restaurant_id: id("restaurant", slug), zone_id: id("zone", zone) }))),
    menu_items: kitchens.flatMap((kitchen) => kitchen.menu.map(([slug, name, description, rupees, category, photo]) => ({
      id: id("item", kitchen.slug + "/" + slug),
      restaurant_id: id("restaurant", kitchen.slug),
      category_id: id("category", category),
      slug, name, description,
      price_paise: rupees * 100,
      image_path: `/food/${photo ?? imageByCategory[category]}.webp`,
      is_available: slug !== "smoked-chicken-pizza", is_vegetarian: !nonVegetarian.has(slug),
    }))),
    pricing_rules: [{
      id: id("pricing", "delivery-fee"), code: "delivery-fee", name: "Base demo delivery fee", amount_paise: 3500,
    }],
  };
}
