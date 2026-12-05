import { z } from "zod";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";
import { OrderFailure, fail } from "./server";

const headers = { "Cache-Control": "private, no-store" };

export async function orderResponse(handle: () => Promise<unknown>, status = 200) {
  try {
    return Response.json(await handle(), { status, headers });
  } catch (cause) {
    const error = cause instanceof OrderFailure || cause instanceof JsonBodyError ? cause : new OrderFailure(
      "SERVICE_UNAVAILABLE", 503, "Order services are unavailable. Try again shortly.",
    );
    return Response.json({ error: error.message, code: error.code }, { status: error.status, headers });
  }
}

export function orderId(value: string) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) fail("NOT_FOUND");
  return parsed.data;
}

export function requireSameOrigin(request: Request) {
  if (!sameOrigin(request)) {
    throw new OrderFailure("ORIGIN_REJECTED", 403, "Continue from the Cravzo site.");
  }
}

export async function readCommand<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  requireSameOrigin(request);
  const result = schema.safeParse(await readJsonBody(request, 256 * 1024));
  if (!result.success) throw new OrderFailure("INVALID_INPUT", 400, "Review the required fields and try again.");
  return result.data;
}
