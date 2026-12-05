import { orderId, orderResponse, requireSameOrigin } from "@/features/orders/http";
import { orderSession, reorder } from "@/features/orders/server";

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return orderResponse(async () => {
    await orderSession();
    requireSameOrigin(request);
    return reorder(orderId((await params).id));
  });
}
