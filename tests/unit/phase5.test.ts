import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";
import { demoPricingRows } from "../../scripts/demo-pricing.mjs";
import { priceCart } from "@/features/cart/price-cart";
import { parsePricingRules } from "@/features/cart/rules";
import { catalogSchema } from "@/features/discovery/catalog";

const catalog = catalogSchema.parse(buildDemoCatalog());
const rules = parsePricingRules(demoPricingRows);
const dish = catalog.menu_items.find(({ slug }) => slug === "garden-biryani")!;
const pizza = catalog.menu_items.find(({ slug }) => slug === "smoked-chicken-pizza")!;
const inCentral = { location: "mangaluru-central" };
const line = { itemId: dish.id, quantity: 1 };

function atPrice(price: number) {
  return { ...catalog, menu_items: catalog.menu_items.map((item) => item.id === dish.id ? { ...item, price_paise: price } : item) };
}

describe("cart pricing", () => {
  it("quotes an empty cart with no fees, taxes or discounts", () => {
    expect(priceCart({ ...inCentral, items: [], coupon: "FIRST50" }, catalog, rules)).toEqual({
      items: [], totals: {
        subtotalPaise: 0, discountPaise: 0, deliveryChargePaise: 0, platformChargePaise: 0, packagingChargePaise: 0,
        simulatedTaxPaise: 0, grandTotalPaise: 0,
      }, conflicts: [], errors: [], appliedCoupon: null,
    });
  });

  it("prices a normal cart from the catalog and adds the fixed fees", () => {
    expect(priceCart({ ...inCentral, items: [line] }, catalog, rules)).toMatchObject({
      items: [{ itemId: dish.id, quantity: 1, unitPricePaise: 22900, lineTotalPaise: 22900 }],
      totals: {
        subtotalPaise: 22900, discountPaise: 0, deliveryChargePaise: 3000, packagingChargePaise: 1000,
        platformChargePaise: 500, simulatedTaxPaise: 1145, grandTotalPaise: 28545,
      },
    });
  });

  it("multiplies unit prices by quantity and charges packaging once per cart", () => {
    const another = catalog.menu_items.find(({ slug }) => slug === "mint-buttermilk")!;
    const result = priceCart({ ...inCentral, items: [{ ...line, quantity: 2 }, { itemId: another.id, quantity: 3 }] }, catalog, rules);
    expect(result.items.map(({ lineTotalPaise }) => lineTotalPaise)).toEqual([45800, 20700]);
    expect(result.totals).toMatchObject({ subtotalPaise: 66500, packagingChargePaise: 1000, deliveryChargePaise: 0 });
  });

  it("qualifies for free delivery at the food subtotal threshold before promotions", () => {
    expect(priceCart({ ...inCentral, items: [line] }, atPrice(49899), rules).totals?.deliveryChargePaise).toBe(3000);
    expect(priceCart({ ...inCentral, items: [line], coupon: "FIRST50" }, atPrice(49900), rules).totals)
      .toMatchObject({ discountPaise: 5000, deliveryChargePaise: 0 });
  });

  it("applies FIRST50 at the minimum and taxes the discounted food amount", () => {
    const quote = priceCart({ ...inCentral, items: [line], coupon: " first50 " }, atPrice(29900), rules);
    expect(quote.errors).toEqual([]);
    expect(quote.appliedCoupon).toBe("FIRST50");
    expect(quote.totals).toMatchObject({ subtotalPaise: 29900, discountPaise: 5000, simulatedTaxPaise: 1245, grandTotalPaise: 30645 });
  });

  it("returns an undiscounted quote and an error for invalid or ineligible promo codes", () => {
    const invalid = priceCart({ ...inCentral, items: [line], coupon: "OTHER" }, catalog, rules);
    const ineligible = priceCart({ ...inCentral, items: [line], coupon: "FIRST50" }, atPrice(29899), rules);
    expect(invalid.errors[0].code).toBe("INVALID_COUPON");
    expect(ineligible.errors[0].code).toBe("COUPON_MINIMUM");
    expect(invalid.totals?.discountPaise).toBe(0);
    expect(ineligible.appliedCoupon).toBeNull();
  });

  it("flags a sold-out dish and another delivery area without producing a total", () => {
    const soldOut = priceCart({ ...inCentral, items: [{ ...line, itemId: pizza.id }] }, catalog, rules);
    const moved = priceCart({ location: "surathkal", items: [line] }, catalog, rules);
    expect(soldOut).toMatchObject({ totals: null, items: [], conflicts: [{ itemId: pizza.id, code: "SOLD_OUT" }] });
    expect(moved).toMatchObject({ totals: null, conflicts: [{ itemId: dish.id, code: "AREA_UNSERVED" }] });
  });

  it("rejects carts combining dishes from different restaurants even if a dish is sold out", () => {
    expect(priceCart({ ...inCentral, items: [line, { itemId: pizza.id, quantity: 2 }] }, catalog, rules))
      .toMatchObject({ totals: null, errors: [{ code: "MULTIPLE_RESTAURANTS" }] });
  });

  it("rejects manipulated client money at both the line and request boundaries", () => {
    const forgedLine = priceCart({ ...inCentral, items: [{ ...line, unitPricePaise: 1 }] }, catalog, rules);
    const forgedTotal = priceCart({ ...inCentral, items: [line], grandTotalPaise: 1 }, catalog, rules);
    expect(forgedLine).toMatchObject({ totals: null, errors: [{ code: "INVALID_INPUT", field: "items.0" }] });
    expect(forgedTotal).toMatchObject({ totals: null, errors: [{ code: "INVALID_INPUT" }] });
    expect(priceCart({ ...inCentral, items: [line] }, atPrice(21101), rules).items[0].unitPricePaise).toBe(21101);
  });

  it.each([0, -1, 10, 1.25, "2"])("rejects invalid quantity %s", (quantity) => {
    expect(priceCart({ ...inCentral, items: [{ ...line, quantity }] }, catalog, rules))
      .toMatchObject({ totals: null, errors: [{ code: "INVALID_INPUT", field: "items.0.quantity" }] });
  });

  it("rejects duplicate IDs rather than adding their quantities implicitly", () => {
    expect(priceCart({ ...inCentral, items: [line, line] }, catalog, rules))
      .toMatchObject({ totals: null, errors: [{ code: "INVALID_INPUT", field: "items.1.itemId" }] });
  });

  it("rounds simulated tax to the nearest paise and rounds a half paise up", () => {
    expect([10009, 10010, 10011].map((price) =>
      priceCart({ ...inCentral, items: [line] }, atPrice(price), rules).totals?.simulatedTaxPaise)).toEqual([500, 501, 501]);
  });

  it("takes fees from supplied rule rows and fails if a required rule is missing", () => {
    const updated = demoPricingRows.map((row) => row.code === "cart-delivery" ? { ...row, amount_paise: 3200 } : row);
    expect(priceCart({ ...inCentral, items: [line] }, catalog, parsePricingRules(updated)).totals?.deliveryChargePaise).toBe(3200);
    expect(() => parsePricingRules(updated.slice(1))).toThrow("required cart pricing rule");
  });
});
