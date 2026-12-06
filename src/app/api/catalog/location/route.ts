import { cookies } from "next/headers";
import { z } from "zod";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";
import { zoneCookie, zoneSlug } from "@/features/discovery/catalog";
import { loadCatalog } from "@/features/discovery/data";

const locationInput = z.object({ zone: zoneSlug });
const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: "Choose an area from the Cravzo site." }, { status: 403, headers });
  }
  let body: unknown;
  try { body = await readJsonBody(request, 1024); }
  catch (error) {
    if (error instanceof JsonBodyError) return Response.json({ error: error.message }, { status: error.status, headers });
    return Response.json({ error: "Delivery areas are unavailable." }, { status: 503, headers });
  }

  const input = locationInput.safeParse(body);
  if (!input.success) {
    return Response.json({ error: "Choose a supported delivery area." }, { status: 400, headers });
  }
  const { catalog } = await loadCatalog("fresh");
  if (!catalog) {
    return Response.json({ error: "Delivery areas are unavailable. Please try again." }, { status: 503, headers });
  }
  if (!catalog.zones.some((zone) => zone.slug === input.data.zone)) {
    return Response.json({ error: "That delivery area is unavailable. Please try again." }, { status: 404, headers });
  }

  (await cookies()).set(zoneCookie, input.data.zone, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") === true,
  });
  return Response.json({ zone: input.data.zone }, { headers });
}
