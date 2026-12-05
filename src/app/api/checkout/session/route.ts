import { checkoutInput } from "@/features/orders/contract";
import { orderResponse, readCommand } from "@/features/orders/http";
import { orderSession, startCheckout } from "@/features/orders/server";

export function POST(request: Request) {
  return orderResponse(async () => {
    await orderSession();
    return startCheckout(await readCommand(request, checkoutInput));
  }, 201);
}
