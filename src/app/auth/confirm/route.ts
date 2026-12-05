import { NextResponse, type NextRequest } from "next/server";
import { authReturnPath, confirmationInput } from "@/features/auth/validation";
import { readAppOrigin } from "@/lib/auth-origin";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = authReturnPath(params.get("next"));
  const input = confirmationInput.safeParse({
    code: params.get("code") ?? undefined,
    token_hash: params.get("token_hash") ?? undefined,
    type: params.get("type") ?? undefined,
    next,
  });

  const origin = readAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (!origin) return NextResponse.redirect(new URL("/login?error=confirmation", request.url));
  if (input.success && getPublicSupabaseConfig().status === "configured") {
    const supabase = await createSupabaseServerClient({ writeCookies: true });
    const token = input.data;
    const { error } = "code" in token
      ? await supabase.auth.exchangeCodeForSession(token.code)
      : await supabase.auth.verifyOtp({ token_hash: token.token_hash, type: token.type });
    if (!error) return NextResponse.redirect(new URL(next, origin), { headers: { "Cache-Control": "no-store" } });
  }

  const retry = new URL("/login", origin);
  retry.searchParams.set("error", "confirmation");
  retry.searchParams.set("next", next);
  return NextResponse.redirect(retry, { headers: { "Cache-Control": "no-store" } });
}
