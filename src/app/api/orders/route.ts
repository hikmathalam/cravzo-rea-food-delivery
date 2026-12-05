import { orderResponse } from "@/features/orders/http";
import { orderSession, readOrders } from "@/features/orders/server";

export function GET() {
  return orderResponse(async () => {
    const { supabase } = await orderSession();
    return { orders: await readOrders(supabase) };
  });
}
