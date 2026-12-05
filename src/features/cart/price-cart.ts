import type { Catalog } from "@/features/discovery/catalog";
import { cartInput, cartInputErrors, emptyQuote, type CartQuote, type CartTotals } from "./contract";

export type PricingRules = {
  deliveryPaise: number;
  freeDeliveryMinimumPaise: number;
  platformPaise: number;
  packagingPaise: number;
  taxBasisPoints: number;
  couponMinimumPaise: number;
  couponDiscountPaise: number;
};

const zero: CartTotals = {
  subtotalPaise: 0, discountPaise: 0, deliveryChargePaise: 0, packagingChargePaise: 0,
  platformChargePaise: 0, simulatedTaxPaise: 0, grandTotalPaise: 0,
};

export function priceCart(input: unknown, catalog: Catalog, rules: PricingRules): CartQuote {
  const parsed = cartInput.safeParse(input);
  if (!parsed.success) return emptyQuote(cartInputErrors(parsed.error));

  const request = parsed.data;
  const zone = catalog.zones.find(({ slug }) => slug === request.location);
  if (!zone) return emptyQuote([{ code: "UNKNOWN_LOCATION", field: "location", message: "Choose a supported delivery area." }]);
  if (!request.items.length) return { ...emptyQuote(), totals: { ...zero } };

  const quote = emptyQuote();
  const menu = new Map(catalog.menu_items.map((item) => [item.id, item]));
  const kitchens = new Map(catalog.restaurants.map((restaurant) => [restaurant.id, restaurant]));
  const serving = new Set(catalog.restaurant_zones.filter(({ zone_id }) => zone_id === zone.id).map(({ restaurant_id }) => restaurant_id));
  const restaurantIds = new Set<string>();

  for (const { itemId, quantity } of request.items) {
    const item = menu.get(itemId);
    const kitchen = item && kitchens.get(item.restaurant_id);
    if (item) restaurantIds.add(item.restaurant_id);

    if (!item || !kitchen) {
      quote.conflicts.push({ itemId, code: "ITEM_MISSING", message: "This dish is no longer on the menu." });
    } else if (!serving.has(kitchen.id)) {
      quote.conflicts.push({ itemId, code: "AREA_UNSERVED", message: "This restaurant does not serve the selected area." });
    } else if (kitchen.is_open !== true) {
      quote.conflicts.push({ itemId, code: "RESTAURANT_CLOSED", message: "This restaurant is currently unavailable for ordering." });
    } else if (!item.is_available) {
      quote.conflicts.push({ itemId, code: "SOLD_OUT", message: "This dish is currently sold out." });
    } else {
      quote.items.push({
        itemId, name: item.name, quantity, unitPricePaise: item.price_paise, lineTotalPaise: quantity * item.price_paise,
      });
    }
  }
  if (restaurantIds.size > 1) {
    quote.errors.push({ code: "MULTIPLE_RESTAURANTS", field: "items", message: "Keep dishes from one restaurant in your cart." });
  }
  if (quote.conflicts.length || quote.errors.length) return quote;

  const subtotalPaise = quote.items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
  let discountPaise = 0;
  if (request.coupon && request.coupon !== "FIRST50") {
    quote.errors.push({ code: "INVALID_COUPON", field: "coupon", message: "That demo promo code is not valid." });
  } else if (request.coupon && subtotalPaise < rules.couponMinimumPaise) {
    quote.errors.push({
      code: "COUPON_MINIMUM", field: "coupon",
      message: `FIRST50 requires a food subtotal of at least ₹${(rules.couponMinimumPaise / 100).toFixed(2)}.`,
    });
  } else if (request.coupon) {
    quote.appliedCoupon = request.coupon;
    discountPaise = Math.min(subtotalPaise, rules.couponDiscountPaise);
  }
  const deliveryChargePaise = subtotalPaise >= rules.freeDeliveryMinimumPaise ? 0 : rules.deliveryPaise;
  // Basis points and half-up rounding keep the quote in integer paise.
  const simulatedTaxPaise = Math.floor(((subtotalPaise - discountPaise) * rules.taxBasisPoints + 5000) / 10000);
  quote.totals = {
    subtotalPaise, discountPaise, deliveryChargePaise, simulatedTaxPaise,
    packagingChargePaise: rules.packagingPaise, platformChargePaise: rules.platformPaise,
    grandTotalPaise: subtotalPaise - discountPaise + deliveryChargePaise + rules.packagingPaise + rules.platformPaise + simulatedTaxPaise,
  };
  return quote;
}
