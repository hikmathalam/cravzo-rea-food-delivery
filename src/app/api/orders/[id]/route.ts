import { orderId, orderResponse } from "@/features/orders/http";
import { fail, orderSession, readOrders } from "@/features/orders/server";

export function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return orderResponse(async () => {
    const { supabase } = await orderSession();
    const [order] = await readOrders(supabase, orderId((await params).id));
    return order ? { order } : fail("NOT_FOUND");
  });
}
