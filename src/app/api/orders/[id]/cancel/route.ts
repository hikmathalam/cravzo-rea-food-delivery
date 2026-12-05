import { orderId, orderResponse, requireSameOrigin } from "@/features/orders/http";
import { cancelOrder, orderSession } from "@/features/orders/server";

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return orderResponse(async () => {
    await orderSession();
    requireSameOrigin(request);
    return cancelOrder(orderId((await params).id));
  });
}
