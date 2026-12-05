import { z } from "zod";
import { cartInput, cartQuantity, maxCartLines } from "@/features/cart/contract";

const paise = z.number().int().nonnegative().max(2_147_483_647);
const id = z.uuid();
const timestamp = z.iso.datetime({ offset: true });

export const methods = {
  upi: "Demo UPI",
  card: "Demo card",
  cod: "Demo cash on delivery",
} as const;
export const paymentMethod = z.enum(["upi", "card", "cod"]);

export const orderStages = ["placed", "confirmed", "preparing", "picked_up", "out_for_delivery", "delivered"] as const;
const stage = z.enum([...orderStages, "cancelled"]);
export const stageNames: Record<z.infer<typeof stage>, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing Food",
  picked_up: "Picked Up",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const item = z.strictObject({
  itemId: id, name: z.string(), quantity: cartQuantity, unitPricePaise: paise, lineTotalPaise: paise,
});

export const totalsSchema = z.strictObject({
  subtotalPaise: paise, discountPaise: paise, deliveryChargePaise: paise, packagingChargePaise: paise,
  platformChargePaise: paise, simulatedTaxPaise: paise, grandTotalPaise: paise,
});

export const checkoutInput = z.strictObject({
  cart: cartInput,
  addressId: id,
  method: paymentMethod,
  requestKey: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/),
  confirmed: z.literal(true),
  review: z.strictObject({ items: z.array(item).min(1).max(maxCartLines), totals: totalsSchema }),
});

const paymentStatus = z.enum(["pending", "approved", "declined", "expired", "cancelled"]);
export const paymentInput = z.strictObject({
  paymentId: id, action: z.enum(["approve", "decline", "confirm_cod", "retry", "cancel"]),
});
export const paymentResult = z.object({ status: paymentStatus, orderId: id.nullish() });

const addressSnapshot = z.object({
  label: z.string().optional(), line1: z.string().optional(), line2: z.string().nullish(), postalCode: z.string().optional(),
});
export const paymentView = paymentResult.extend({
  id, restaurant_id: id, restaurant_name: z.string(), zone_name: z.string(), location: z.string(),
  coupon: z.string().nullable(), payment_method: paymentMethod, total_paise: paise,
  address_snapshot: addressSnapshot, items_snapshot: z.array(item), expires_at: timestamp,
});

const orderDbTotals = {
  subtotal_paise: paise, discount_paise: paise, delivery_fee_paise: paise, packaging_fee_paise: paise,
  platform_fee_paise: paise, tax_paise: paise, total_paise: paise,
};
export const orderRecord = z.object({
  id, restaurant_id: id, restaurant_name: z.string(), zone_name: z.string(), placed_at: timestamp,
  stage_seconds: z.number().int().min(1).max(3600).nullable(), payment_method: paymentMethod.nullable(),
  payment_status: z.enum(["paid", "cash_due"]), address_snapshot: addressSnapshot,
  items: z.array(item).nullable(), events: z.array(z.object({ status: stage, occurredAt: timestamp })).nullable(),
  ...orderDbTotals,
});

export const deliveryAddress = z.object({
  id, label: z.string(), line1: z.string(), line2: z.string().nullable(), postal_code: z.string(), zone_id: id,
});
export type DeliveryAddress = z.infer<typeof deliveryAddress>;
export type PaymentView = z.infer<typeof paymentView>;
export type PaymentResult = z.infer<typeof paymentResult>;
export type PaymentAction = z.infer<typeof paymentInput>["action"];
export type OrderRecord = z.infer<typeof orderRecord>;
