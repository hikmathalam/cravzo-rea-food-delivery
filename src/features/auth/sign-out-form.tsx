"use client";

import { useActionState } from "react";
import { logoutAction } from "./actions";

export function SignOutForm() {
  const [state, action, pending] = useActionState(logoutAction, {});
  return (
    <form action={action}>
      <button type="submit" disabled={pending} className="secondary-action">{pending ? "Signing out…" : "Sign out"}</button>
      {state.error && <p role="alert" className="mt-3 text-sm text-action">{state.error}</p>}
    </form>
  );
}
