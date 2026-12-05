import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

const FEATURES = [
  ["Real exam interface", "Split-screen reading, highlighting, review marks and a live timer — just like test day."],
  ["Instant band scores", "Listening and Reading are marked automatically the moment a candidate submits."],
  ["Teacher grading", "Writing is scored against the four official criteria with written feedback."],
];

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-40 -left-40 size-[32rem] rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 -bottom-48 size-[28rem] rounded-full bg-sky-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-white text-sm font-black text-slate-950">IE</span>
          <span className="text-lg font-semibold">IELTS Exam Centre</span>
        </div>
        <div className="relative mt-auto max-w-lg">
          <h1 className="text-4xl leading-tight font-bold tracking-tight">
            Practise on the computer, <span className="text-indigo-300">exactly as on test day.</span>
          </h1>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(([title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-indigo-500/20 text-xs text-indigo-200 ring-1 ring-indigo-400/40">
                  ✓
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-16 text-xs text-slate-500">
          Independent practice platform. Not affiliated with the British Council, IDP or Cambridge.
        </p>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-slate-950 text-sm font-black text-white">IE</span>
            <span className="text-lg font-semibold">IELTS Exam Centre</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500">Sign in with the account your centre gave you.</p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
