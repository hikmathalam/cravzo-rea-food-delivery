import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readAppOrigin } from "@/lib/auth-origin";
import { getPublicSupabaseConfig } from "./config";

export async function refreshSupabaseSession(request: NextRequest) {
  const config = getPublicSupabaseConfig();
  let response = NextResponse.next({ request });
  if (config.status !== "configured" || !request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) {
    return response;
  }

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: readAppOrigin(process.env.NEXT_PUBLIC_APP_URL)?.startsWith("https:") },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
