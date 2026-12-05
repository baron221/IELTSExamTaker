"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { cx, ui } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className={ui.label}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className={cx(ui.input, "py-2.5")}
          placeholder="you@example.com"
        />
      </div>
      <div>
        <label htmlFor="password" className={ui.label}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={cx(ui.input, "py-2.5")}
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={cx(ui.btn, ui.btnPrimary, "w-full py-2.5")}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {process.env.NODE_ENV !== "production" && (
        <div className="rounded-lg bg-slate-100 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-700">Demo accounts</p>
          <p>admin@ielts.local / admin123</p>
          <p>teacher@ielts.local / teacher123</p>
          <p>student@ielts.local / student123</p>
        </div>
      )}
    </form>
  );
}
