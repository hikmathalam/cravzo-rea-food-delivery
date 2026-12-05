import { z } from "zod";
import type { MenuItem, Restaurant } from "@/features/discovery/catalog";

export const maxSmartQueryLength = 240;
export const maxBudgetPaise = 1_000_000_000;

export const smartInput = z.strictObject({
  query: z.string().trim().min(1).max(maxSmartQueryLength),
  useAI: z.boolean().optional(),
});

export const smartIntent = z.strictObject({
  foodPreference: z.string().trim().min(1).max(80).nullable(),
  cuisine: z.string().trim().min(1).max(80).nullable(),
  maxBudgetPaise: z.number().int().min(0).max(maxBudgetPaise).nullable(),
  vegetarian: z.boolean().nullable(),
  keywords: z.array(z.string().trim().min(1).max(40)).max(12),
});

export type SmartIntent = z.infer<typeof smartIntent>;
export type SmartDish = {
  item: MenuItem;
  restaurant: Pick<Restaurant, "id" | "name" | "slug" | "cuisine">;
};
export type SmartResult = {
  intent: SmartIntent;
  mode: "rules" | "ai";
  zone: string;
  dishes: SmartDish[];
  fallbackQuery: string;
};
export type SmartError = { error: string; fallbackQuery?: string };
