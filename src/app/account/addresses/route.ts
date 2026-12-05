import { z } from "zod";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";
import { getCurrentSession } from "@/features/auth/session";
import { addressInput } from "@/features/auth/validation";

const headers = { "Cache-Control": "private, no-store" };
const editInput = addressInput.extend({ id: z.uuid() }).strict();
const fields = "id,label,line1,line2,postal_code,zone_id";

async function saveAddress(request: Request, edit: boolean) {
  const error = (message: string, status: number) => Response.json({ error: message }, { status, headers });
  if (!sameOrigin(request)) return error("Save your address from the Cravzo site.", 403);


  const session = await getCurrentSession();
  if (!session) return error("Sign in to save a delivery address.", 401);

  let body: unknown;
  try { body = await readJsonBody(request, 4096); }
  catch (cause) {
    if (cause instanceof JsonBodyError) return error(cause.message, cause.status);
    return error("We could not read that address. Try again.", 400);
  }
  const input = addressInput.strict().safeParse(body);
  const edited = edit ? editInput.safeParse(body) : null;
  if (edited && !edited.success) return error(edited.error.issues[0].message, 400);
  if (!edit && !input.success) return error(input.error.issues[0].message, 400);

  const saved = edited?.success ? edited.data : input.data;
  if (!saved) return error("Enter a valid delivery address.", 400);
  const { label, line1, line2, zone_id, postal_code } = saved;
  const values = { label, line1, line2: line2 || null, zone_id, postal_code };
  const table = session.supabase.from("addresses");
  const result = edited?.success
    ? await table.update(values).eq("id", edited.data.id).eq("user_id", session.user.id).select(fields).maybeSingle()
    : await table.insert(values).select(fields).single();

  if (result.error) return error("We could not save that address. Check the delivery zone and try again.", 422);
  if (!result.data) return error("That address is unavailable.", 404);
  return Response.json({ id: result.data.id, address: result.data }, { status: edit ? 200 : 201, headers });
}

export function POST(request: Request) { return saveAddress(request, false); }
export function PATCH(request: Request) { return saveAddress(request, true); }
