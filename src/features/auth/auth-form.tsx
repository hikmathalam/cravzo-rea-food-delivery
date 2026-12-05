"use client";

import { useActionState } from "react";
import { loginAction, signupAction } from "./actions";

type Props = { kind: "login" | "signup"; next: string; ready: boolean };

export function AuthForm({ kind, next, ready }: Props) {
  const signup = kind === "signup";
  const [state, action, pending] = useActionState(signup ? signupAction : loginAction, {});
  const submitLabel = signup ? "Create account" : "Sign in";

  return (
    <form action={action} className="auth-card mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      {!ready && <p role="status" className="text-sm text-muted">Authentication is unavailable right now.</p>}
      <fieldset className="grid gap-4 disabled:opacity-65" disabled={!ready || pending}>
        {signup && (
          <label className="auth-field">
            Name
            <input name="name" autoComplete="name" maxLength={80} required />
          </label>
        )}
        <label className="auth-field">
          Email
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <input id="auth-password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : undefined} maxLength={signup ? 72 : 1024}
            aria-describedby={signup ? "signup-password-help" : undefined} required />
          {signup && <span id="signup-password-help" className="text-sm font-normal text-muted">Use at least 8 characters.</span>}
        </div>
        <button className="action-link justify-self-start disabled:opacity-60" type="submit">{pending ? "Please wait…" : submitLabel}</button>
      </fieldset>
      {state.error && <p role="alert" className="text-sm font-semibold text-action">{state.error}</p>}
      {state.message && <p role="status" className="text-sm font-semibold text-success">{state.message}</p>}
    </form>
  );
}
