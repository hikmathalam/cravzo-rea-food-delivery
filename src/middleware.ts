import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/middleware";

export function middleware(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: ["/account/:path*", "/checkout/:path*", "/orders/:path*", "/payment/:path*", "/api/checkout/:path*",
    "/api/payment/:path*", "/api/orders/:path*", "/login", "/signup"],
};
