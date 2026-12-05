import { describe, expect, it } from "vitest";
import { authReturnPath } from "@/features/auth/validation";
import { checkoutInput, paymentInput } from "@/features/orders/contract";
import { parseStageSeconds, presentOrder } from "@/features/orders/tracking";
import type { OrderRecord } from "@/features/orders/contract";

const id = "fdc19591-22f1-44d3-8fe7-e0ef20fe78b0";
const origin = "2026-12-05T10:30:00.000Z";
const order: OrderRecord = {
  id, restaurant_id: id, restaurant_name: "Spice Junction", zone_name: "Mangaluru Central", placed_at: origin,
  payment_method: "upi", payment_status: "paid", stage_seconds: 30, address_snapshot: {}, items: [],
  events: [{ occurredAt: origin, status: "placed" }], subtotal_paise: 45800, discount_paise: 5000, delivery_fee_paise: 3000,
  packaging_fee_paise: 1000, platform_fee_paise: 500, tax_paise: 2040, total_paise: 47340,
};

describe("Phase 6 checkout and tracking", () => {
  it("requires the reviewed bill and explicit checkout confirmation and rejects card fields", () => {
    const review = { items: [{ itemId: id, name: "Garden Biryani", quantity: 2, unitPricePaise: 22900, lineTotalPaise: 45800 }],
      totals: presentOrder(order, Date.parse(origin)).totals };
    const checkout = { method: "card", cart: { items: [{ itemId: id, quantity: 2 }], location: "mangaluru-central" },
      review, requestKey: id, addressId: id, confirmed: true };
    expect(checkoutInput.safeParse(checkout).success).toBe(true);
    expect(checkoutInput.safeParse({ ...checkout, confirmed: false }).success).toBe(false);
    expect(paymentInput.safeParse({ paymentId: id, action: "approve", cvv: "demo" }).success).toBe(false);
  });

  it("preserves private return paths and rejects redirects outside Cravzo", () => {
    expect(authReturnPath("/orders/" + id)).toBe("/orders/" + id);
    expect(authReturnPath("/payment/" + id)).toBe("/payment/" + id);
    expect(authReturnPath("//other.example/orders")).toBe("/account");
    expect(authReturnPath("/payment/" + id + "/../../other")).toBe("/account");
  });

  it("uses a validated server stage duration and the placed timestamp for the delivery estimate", () => {
    expect([undefined, "", "2.5", "9999", "-2"].map(parseStageSeconds)).toEqual([30, 30, 30, 30, 30]);
    expect(parseStageSeconds("6")).toBe(6);
    const view = presentOrder(order, Date.parse(origin) + 29000);
    expect(view.estimatedAt).toBe("2026-12-05T10:32:30.000Z");
    expect(view.refreshAfterMs).toBe(1000);
    expect(presentOrder(order, Date.parse(origin) + 60000).cancelAllowed).toBe(false);
  });

  it("stops refresh and cancellation for terminal statuses", () => {
    for (const status of ["cancelled", "delivered"] as const) {
      const view = presentOrder({ ...order, events: [{ occurredAt: origin, status }] }, Date.parse(origin));
      expect(view).toMatchObject({ refreshAfterMs: null, cancelAllowed: false, estimatedAt: null, status });
    }
  });
});
