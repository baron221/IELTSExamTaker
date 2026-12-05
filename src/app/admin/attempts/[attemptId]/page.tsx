import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnswerReview, ScoreCards, SpeakingReview, WritingReview } from "@/components/results";
import { BackLink, formatDate, PageHeader, StatusBadge } from "@/components/ui";
import { db } from "@/db";
import { users } from "@/db/schema";
import { loadAttemptWithTest } from "@/lib/attempts";
import { requireUser } from "@/lib/auth";
import { isGeneral, markSection, writingRubric } from "@/lib/scoring";
import { QUESTION_SECTIONS } from "@/lib/test-schema";

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
import { DeleteAttemptButton, GradeForm } from "./GradeForm";

export const metadata: Metadata = { title: "Submission" };

export default async function AttemptPage({ params }: PageProps<"/admin/attempts/[attemptId]">) {
  await requireUser(["admin", "teacher"]);
  const { attemptId } = await params;
  const row = await loadAttemptWithTest(Number(attemptId));
  if (!row) notFound();
  const { attempt, test } = row;
  const [student] = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, attempt.userId));

  const marked = QUESTION_SECTIONS.flatMap((s) => {
    const m = markSection(test.content, s, attempt.answers);
    return m ? [{ section: s, marked: m }] : [];
  });
  const general = isGeneral(test.content);

  return (
    <>
      <BackLink href="/admin/attempts">Submissions</BackLink>
      <PageHeader
        title={student?.name ?? "Student"}
        description={`${test.title} · ${student?.email ?? ""} · submitted ${formatDate(attempt.submittedAt)}`}
        actions={
          <>
            <StatusBadge status={attempt.status} />
            <DeleteAttemptButton attemptId={attempt.id} />
          </>
        }
      />
      <ScoreCards attempt={attempt} content={test.content} />

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-6">
          <WritingReview content={test.content} attempt={attempt} showScores={false} />
          <SpeakingReview content={test.content} attempt={attempt} />
          {marked.map((m) => (
            <AnswerReview key={m.section} title={`${capitalize(m.section)} answers`} marked={m.marked} />
          ))}
        </div>
        <div>
          {attempt.status === "in_progress" ? (
            <p className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-800 ring-1 ring-indigo-200">
              The student is still taking this test. You can grade it once it is submitted.
            </p>
          ) : !test.content.writing && !test.content.speaking ? (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
              This test has no Writing or Speaking on the computer, so it was scored automatically. Nothing to grade.
            </p>
          ) : (
            <GradeForm
              attemptId={attempt.id}
              writingTasks={test.content.writing?.tasks.length ?? 0}
              hasSpeaking={Boolean(test.content.speaking)}
              feedback={attempt.feedback}
              speakingBand={attempt.speakingBand}
              rubric={general && test.content.writing ? writingRubric(test.content) : undefined}
            />
          )}
        </div>
      </div>
    </>
  );
}
