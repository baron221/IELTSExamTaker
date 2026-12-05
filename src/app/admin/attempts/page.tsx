import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ScoreCells } from "@/components/results";
import { cx, EmptyState, formatDate, PageHeader, StatusBadge, ui } from "@/components/ui";
import { db } from "@/db";
import { ATTEMPT_STATUSES, type AttemptStatus, attempts, tests, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Submissions" };

const FILTERS: { value: AttemptStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "submitted", label: "Awaiting grading" },
  { value: "graded", label: "Graded" },
  { value: "in_progress", label: "In progress" },
];

export default async function AttemptsPage({ searchParams }: PageProps<"/admin/attempts">) {
  await requireUser(["admin", "teacher"]);
  const { status } = await searchParams;
  const filter = (ATTEMPT_STATUSES as readonly string[]).includes(String(status)) ? (status as AttemptStatus) : null;

  const rows = await db
    .select({
      attempt: attempts,
      testTitle: tests.title,
      content: tests.content,
      studentName: users.name,
      studentEmail: users.email,
    })
    .from(attempts)
    .innerJoin(tests, eq(attempts.testId, tests.id))
    .innerJoin(users, eq(attempts.userId, users.id))
    .where(filter ? eq(attempts.status, filter) : undefined)
    .orderBy(desc(attempts.startedAt))
    .limit(200);

  return (
    <>
      <PageHeader title="Submissions" description="Grade writing, add speaking bands and review results." />
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = (filter ?? "all") === f.value;
          return (
            <Link
              key={f.value}
              href={f.value === "all" ? "/admin/attempts" : `/admin/attempts?status=${f.value}`}
              className={cx(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                active ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Nothing here" description="No submissions match this filter." />
      ) : (
        <div className={cx(ui.card, "overflow-x-auto")}>
          <table className="w-full">
            <thead className="border-b border-slate-100 bg-slate-50/70">
              <tr>
                <th className={ui.th}>Student</th>
                <th className={ui.th}>Test</th>
                <th className={ui.th}>Submitted</th>
                {["L", "R", "W", "S", "Overall"].map((h) => (
                  <th key={h} className={cx(ui.th, "text-center")}>
                    {h}
                  </th>
                ))}
                <th className={ui.th}>Status</th>
                <th className={ui.th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ attempt: a, testTitle, content, studentName, studentEmail }) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className={ui.td}>
                    <p className="font-medium text-slate-900">{studentName}</p>
                    <p className="text-xs text-slate-500">{studentEmail}</p>
                  </td>
                  <td className={ui.td}>{testTitle}</td>
                  <td className={cx(ui.td, "whitespace-nowrap text-slate-500")}>{formatDate(a.submittedAt)}</td>
                  <ScoreCells attempt={a} content={content} />
                  <td className={ui.td}>
                    <StatusBadge status={a.status} />
                  </td>
                  <td className={cx(ui.td, "text-right whitespace-nowrap")}>
                    <Link href={`/admin/attempts/${a.id}`} className="font-medium text-indigo-600 hover:text-indigo-500">
                      {a.status === "submitted" ? "Grade →" : "Open →"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
