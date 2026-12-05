import { z } from "zod";
import type { PricingRules } from "./price-cart";

const ruleRows = z.array(z.object({
  code: z.string(),
  amount_paise: z.number().int().min(0).max(10_000_000),
  rate_basis_points: z.number().int().min(0).max(10000).nullable(),
}));

export function parsePricingRules(raw: unknown): PricingRules {
  const rows = new Map(ruleRows.parse(raw).map((row) => [row.code, row]));
  function requireRule(code: string) {
    const row = rows.get(code);
    if (!row) throw new Error("A required cart pricing rule is missing.");
    return row;
  }
  const rate = requireRule("cart-simulated-tax").rate_basis_points;
  if (rate === null) throw new Error("The simulated tax rate is missing.");
  return {
    deliveryPaise: requireRule("cart-delivery").amount_paise,
    freeDeliveryMinimumPaise: requireRule("cart-free-delivery-minimum").amount_paise,
    platformPaise: requireRule("cart-platform").amount_paise,
    packagingPaise: requireRule("cart-packaging").amount_paise,
    taxBasisPoints: rate,
    couponMinimumPaise: requireRule("cart-first50-minimum").amount_paise,
    couponDiscountPaise: requireRule("cart-first50-discount").amount_paise,
  };
}
