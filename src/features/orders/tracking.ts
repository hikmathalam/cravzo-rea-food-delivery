import { orderStages, type OrderRecord } from "./contract";

export const defaultStageSeconds = 30;

export function parseStageSeconds(value: string | undefined) {
  const seconds = Number(value);
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600 ? seconds : defaultStageSeconds;
}

export function presentOrder(order: OrderRecord, now: number) {
  const events = order.events ?? [];
  const status = events.at(-1)?.status ?? "placed";
  const seconds = order.stage_seconds ?? defaultStageSeconds;
  const placed = Date.parse(order.placed_at);
  const progress = orderStages.findIndex((step) => step === status);
  const terminal = status === "delivered" || status === "cancelled";
  const legacy = order.stage_seconds === null;

  return {
    id: order.id, restaurantId: order.restaurant_id, restaurantName: order.restaurant_name, zoneName: order.zone_name,
    address: order.address_snapshot, placedAt: order.placed_at, status, events, items: order.items ?? [],
    estimatedAt: terminal || legacy ? null : new Date(placed + 5 * seconds * 1000).toISOString(),
    cancelAllowed: !terminal && progress < 2 && now < placed + 2 * seconds * 1000,
    refreshAfterMs: terminal || legacy ? null : Math.max(250, Math.min(5000, placed + (progress + 1) * seconds * 1000 - now)),
    paymentMethod: order.payment_method, paymentStatus: order.payment_status,
    totals: {
      subtotalPaise: order.subtotal_paise, discountPaise: order.discount_paise, deliveryChargePaise: order.delivery_fee_paise,
      packagingChargePaise: order.packaging_fee_paise, platformChargePaise: order.platform_fee_paise,
      simulatedTaxPaise: order.tax_paise, grandTotalPaise: order.total_paise,
    },
  };
}
export type OrderView = ReturnType<typeof presentOrder>;
