"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview", icon: "◧" },
  { href: "/admin/tests", label: "Tests", icon: "▤" },
  { href: "/admin/attempts", label: "Submissions", icon: "✎" },
  { href: "/admin/users", label: "Users", icon: "◉" },
] as const;

/** Highlights the current page. usePathname() is runtime data, so render inside <Suspense>. */
export function AdminNav() {
  return <NavLinks pathname={usePathname()} />;
}

/** Same links without a highlighted item: the prerendered fallback. */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex gap-1 lg:flex-col">
      {LINKS.map((l) => {
        const active = pathname != null && (l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span aria-hidden className="w-4 text-center opacity-70">
              {l.icon}
            </span>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
