import { z } from "zod";

const email = z.email({ error: "Enter a valid email address." }).max(254);
const returnPath = z.string().refine((path) => {
  if (["/account", "/checkout", "/orders"].includes(path)) return true;
  const match = /^\/(?:orders|payment)\/([0-9a-f-]+)$/i.exec(path);
  return Boolean(match && z.uuid().safeParse(match[1]).success);
}).catch("/account");

export function authReturnPath(value: unknown) {
  return returnPath.parse(value);
}

export const loginInput = z.object({
  email: z.string().trim().pipe(email),
  password: z.string().min(1, "Enter your password.").max(1024, "Password is too long."),
  next: returnPath,
});

export const signupInput = loginInput.extend({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Use 80 characters or fewer."),
  password: z.string().min(8, "Use at least 8 characters.").refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    "Use a password no longer than 72 bytes.",
  ),
});

const confirmationCode = z.string().min(1).max(512).regex(/^[A-Za-z0-9_.~-]+$/);
export const confirmationInput = z.union([
  z.object({ code: confirmationCode, next: returnPath }),
  z.object({ token_hash: confirmationCode, type: z.enum(["email", "signup"]), next: returnPath }),
]);

export const addressInput = z.object({
  label: z.string().trim().min(1, "Enter an address label.").max(40),
  line1: z.string().trim().min(5, "Enter a street address.").max(160),
  line2: z.string().trim().max(120),
  zone_id: z.uuid({ error: "Choose a delivery zone." }),
  postal_code: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a six-digit PIN code."),
});

export function authErrorMessage(code?: string) {
  switch (code) {
    case "invalid_credentials": return "That email and password combination did not work.";
    case "email_not_confirmed": return "Confirm your email before signing in.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit": return "Please wait a moment before trying again.";
    case "weak_password": return "Choose a stronger password and try again.";
    case "signup_disabled": return "Sign-up is currently unavailable.";
    default: return "We could not complete this request. Try again shortly.";
  }
}
