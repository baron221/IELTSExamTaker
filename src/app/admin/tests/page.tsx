import { count, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, cx, EmptyState, formatDate, PageHeader, ui } from "@/components/ui";
import { db } from "@/db";
import { attempts, tests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { countQuestions } from "@/lib/test-schema";
import { PublishToggle } from "./PublishToggle";

export const metadata: Metadata = { title: "Tests" };

export default async function TestsPage() {
  await requireUser(["admin", "teacher"]);
  const rows = await db
    .select({ test: tests, attempts: count(attempts.id) })
    .from(tests)
    .leftJoin(attempts, eq(attempts.testId, tests.id))
    .groupBy(tests.id)
    .orderBy(desc(tests.updatedAt));

  return (
    <>
      <PageHeader
        title="Tests"
        description="Create mock tests and publish them to students."
        actions={
          <Link href="/admin/tests/new" className={cx(ui.btn, ui.btnPrimary)}>
            + New test
          </Link>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No tests yet"
          description="Create your first test from the sample template."
          action={
            <Link href="/admin/tests/new" className={cx(ui.btn, ui.btnPrimary)}>
              Create a test
            </Link>
          }
        />
      ) : (
        <div className={cx(ui.card, "overflow-x-auto")}>
          <table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/70">
              <tr>
                <th className={ui.th}>Title</th>
                <th className={ui.th}>Sections</th>
                <th className={cx(ui.th, "text-center")}>Attempts</th>
                <th className={ui.th}>Updated</th>
                <th className={ui.th}>Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ test: t, attempts: n }) => {
                const c = countQuestions(t.content);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className={cx(ui.td, "font-medium text-slate-900")}>
                      <Link href={`/admin/tests/${t.id}`} className="hover:text-indigo-600">
                        {t.title}
                      </Link>
                    </td>
                    <td className={ui.td}>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={t.content.format === "general" ? "green" : "blue"}>
                          {t.content.format === "general" ? "General English" : "IELTS"}
                        </Badge>
                        {c.listening > 0 && <Badge tone="blue">L · {c.listening}Q</Badge>}
                        {c.reading > 0 && <Badge tone="green">R · {c.reading}Q</Badge>}
                        {c.grammar > 0 && <Badge>G · {c.grammar}Q</Badge>}
                        {c.vocabulary > 0 && <Badge>V · {c.vocabulary}Q</Badge>}
                        {c.writing > 0 && <Badge>W · {c.writing} tasks</Badge>}
                        {c.speaking > 0 && <Badge tone="amber">S · {c.speaking}Q</Badge>}
                      </div>
                    </td>
                    <td className={cx(ui.td, "text-center tabular-nums")}>{n}</td>
                    <td className={cx(ui.td, "text-slate-500")}>{formatDate(t.updatedAt)}</td>
                    <td className={ui.td}>
                      <PublishToggle testId={t.id} published={t.published} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
