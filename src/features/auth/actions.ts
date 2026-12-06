"use server";

import { redirect } from "next/navigation";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAppOrigin } from "@/lib/auth-origin";
import { authErrorMessage, loginInput, signupInput } from "./validation";

export type FormResult = { error?: string; message?: string };

const unavailable = { error: "Authentication is unavailable. Try again later." };

export async function loginAction(_: FormResult, form: FormData): Promise<FormResult> {
  const input = loginInput.safeParse({
    email: form.get("email"), password: form.get("password"), next: form.get("next"),
  });
  if (!input.success) return { error: input.error.issues[0].message };
  if (getPublicSupabaseConfig().status !== "configured") return unavailable;

  const supabase = await createSupabaseServerClient({ writeCookies: true });
  const { error } = await supabase.auth.signInWithPassword({ email: input.data.email, password: input.data.password });
  if (error) return { error: authErrorMessage(error.code) };
  redirect(input.data.next);
}

export async function signupAction(_: FormResult, form: FormData): Promise<FormResult> {
  const input = signupInput.safeParse({
    name: form.get("name"), email: form.get("email"), password: form.get("password"), next: form.get("next"),
  });
  if (!input.success) return { error: input.error.issues[0].message };
  const origin = readAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (!origin || getPublicSupabaseConfig().status !== "configured") return unavailable;

  const callback = new URL("/auth/confirm", origin);
  callback.searchParams.set("next", input.data.next);
  const supabase = await createSupabaseServerClient({ writeCookies: true });
  const { data, error } = await supabase.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: { data: { display_name: input.data.name }, emailRedirectTo: callback.toString() },
  });
  const confirmation = { message: "Check your email for a confirmation link, or sign in if your account is already confirmed." };
  if (error?.code === "user_already_exists") return confirmation;
  if (error) return { error: authErrorMessage(error.code) };
  if (!data.session) return confirmation;
  redirect(input.data.next);
}

export async function logoutAction(): Promise<FormResult> {
  if (getPublicSupabaseConfig().status === "configured") {
    const supabase = await createSupabaseServerClient({ writeCookies: true });
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error && error.name !== "AuthSessionMissingError") return { error: authErrorMessage(error.code) };
  }
  redirect("/login");
}
