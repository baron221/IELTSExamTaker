"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { cx, ui } from "@/components/ui";
import { createUser, deleteUser, resetPassword, type UserFormState } from "../actions";

export function CreateUserForm({ canCreateStaff }: { canCreateStaff: boolean }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(createUser, {});
  return (
    <form action={action} className={cx(ui.card, "h-fit space-y-4 p-5")}>
      <h2 className="font-semibold text-slate-900">Add a user</h2>
      <div>
        <label htmlFor="name" className={ui.label}>
          Full name
        </label>
        <input id="name" name="name" required className={ui.input} />
      </div>
      <div>
        <label htmlFor="email" className={ui.label}>
          Email
        </label>
        <input id="email" name="email" type="email" required className={ui.input} />
      </div>
      <div>
        <label htmlFor="password" className={ui.label}>
          Password
        </label>
        <input id="password" name="password" type="text" minLength={6} required className={ui.input} autoComplete="off" />
        <p className="mt-1 text-xs text-slate-500">Share it with the user; they sign in with email + password.</p>
      </div>
      <div>
        <label htmlFor="role" className={ui.label}>
          Role
        </label>
        <select id="role" name="role" className={ui.input} defaultValue="student">
          <option value="student">Student</option>
          {canCreateStaff && <option value="teacher">Teacher</option>}
          {canCreateStaff && <option value="admin">Admin</option>}
        </select>
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
          {state.error}
        </p>
      )}
      {state.ok && <p className="text-sm text-emerald-700">✓ Account created.</p>}
      <button type="submit" disabled={pending} className={cx(ui.btn, ui.btnPrimary, "w-full")}>
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}

export function UserActions({ userId, name }: { userId: number; name: string }) {
  const [open, setOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [state, action, pending] = useActionState<UserFormState, FormData>(resetPassword, {});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (open) {
    return (
      <form action={action} className="flex items-center justify-end gap-2">
        <input type="hidden" name="userId" value={userId} />
        <input
          ref={inputRef}
          name="password"
          type="text"
          minLength={6}
          required
          placeholder="New password"
          aria-label={`New password for ${name}`}
          className={cx(ui.input, "w-36 py-1.5")}
        />
        <button type="submit" disabled={pending} className={cx(ui.btn, ui.btnPrimary, "px-3 py-1.5 text-xs")}>
          {state.ok ? "✓ Saved" : "Save"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={cx(ui.btn, ui.btnGhost, "px-2 py-1.5 text-xs")}>
          Close
        </button>
        {state.error && <span className="text-xs text-red-600">{state.error}</span>}
      </form>
    );
  }

  return (
    <div className="flex justify-end gap-1">
      <button type="button" onClick={() => setOpen(true)} className={cx(ui.btn, ui.btnGhost, "px-2.5 py-1.5 text-xs")}>
        Reset password
      </button>
      <button
        type="button"
        disabled={deleting}
        onClick={() => {
          if (confirm(`Delete ${name}? Their test results will be deleted too.`)) startDelete(() => deleteUser(userId));
        }}
        className={cx(ui.btn, "px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50")}
      >
        Delete
      </button>
    </div>
  );
}
