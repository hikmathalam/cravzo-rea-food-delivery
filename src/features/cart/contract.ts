import { z } from "zod";
import { restaurantSlug } from "@/lib/route-params";

export const maxCartQuantity = 9;
export const maxCartLines = 500;
export const cartQuantity = z.number().int().min(1).max(maxCartQuantity);

export const cartInput = z.strictObject({
  items: z.array(z.strictObject({ itemId: z.uuid(), quantity: cartQuantity })).max(maxCartLines),
  location: restaurantSlug,
  coupon: z.string().trim().max(32).toUpperCase().optional(),
}).superRefine(({ items }, ctx) => {
  const seen = new Set<string>();
  for (const [index, { itemId }] of items.entries()) {
    if (seen.has(itemId)) ctx.addIssue({
      code: "custom", path: ["items", index, "itemId"], message: "Combine duplicate lines into one quantity per dish.",
    });
    seen.add(itemId);
  }
});

export type CartInput = z.infer<typeof cartInput>;
export type CartError = { code: string; message: string; field?: string };
export type CartConflict = { itemId: string; code: "ITEM_MISSING" | "SOLD_OUT" | "AREA_UNSERVED" | "RESTAURANT_CLOSED"; message: string };
export type PricedItem = { itemId: string; name: string; quantity: number; unitPricePaise: number; lineTotalPaise: number };
export type CartTotals = {
  subtotalPaise: number;
  discountPaise: number;
  deliveryChargePaise: number;
  packagingChargePaise: number;
  platformChargePaise: number;
  simulatedTaxPaise: number;
  grandTotalPaise: number;
};
export type CartQuote = {
  items: PricedItem[];
  totals: CartTotals | null;
  conflicts: CartConflict[];
  errors: CartError[];
  appliedCoupon: string | null;
};
export type CartPriceResponse = CartQuote & { source?: "supabase" | "preview" };

export function emptyQuote(errors: CartError[] = []): CartQuote {
  return { items: [], totals: null, conflicts: [], errors, appliedCoupon: null };
}

export function cartInputErrors(error: z.ZodError): CartError[] {
  return error.issues.map((issue) => ({
    code: "INVALID_INPUT",
    field: issue.path.join(".") || undefined,
    message: issue.code === "unrecognized_keys" ? "Only item IDs, quantities, delivery area and coupon are accepted." : issue.message,
  }));
}
