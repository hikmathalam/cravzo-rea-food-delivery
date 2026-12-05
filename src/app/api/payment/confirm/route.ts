import { paymentInput } from "@/features/orders/contract";
import { orderResponse, readCommand } from "@/features/orders/http";
import { orderSession, updatePayment } from "@/features/orders/server";

export function POST(request: Request) {
  return orderResponse(async () => {
    await orderSession();
    return updatePayment(await readCommand(request, paymentInput));
  });
}
