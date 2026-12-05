import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AnswerReview, ScoreCards, SpeakingReview, WritingReview } from "@/components/results";
import { BackLink, cx, formatDate, PageHeader, StatusBadge, ui } from "@/components/ui";
import { loadAttemptWithTest } from "@/lib/attempts";
import { requireUser } from "@/lib/auth";
import { isGeneral, markSection } from "@/lib/scoring";
import { QUESTION_SECTIONS } from "@/lib/test-schema";

export const metadata: Metadata = { title: "Results" };

export default async function ResultsPage({ params }: PageProps<"/student/results/[attemptId]">) {
  const user = await requireUser();
  const { attemptId } = await params;
  const row = await loadAttemptWithTest(Number(attemptId));
  if (!row || row.attempt.userId !== user.id) notFound();
  const { attempt, test } = row;
  if (attempt.status === "in_progress") redirect(`/exam/${attempt.id}`);

  const marked = QUESTION_SECTIONS.flatMap((s) => {
    const m = markSection(test.content, s, attempt.answers);
    return m ? [{ section: s, marked: m }] : [];
  });
  const fb = attempt.feedback;
  const general = isGeneral(test.content);

  return (
    <>
      <BackLink href="/student">My tests</BackLink>
      <PageHeader
        title={test.title}
        description={`Submitted ${formatDate(attempt.submittedAt)}`}
        actions={<StatusBadge status={attempt.status} />}
      />
      <ScoreCards attempt={attempt} content={test.content} />

      {attempt.status === "submitted" && (test.content.writing || test.content.speaking) && (
        <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
          Your {[test.content.writing && "Writing", test.content.speaking && "Speaking"].filter(Boolean).join(" and ")}{" "}
          {test.content.writing && test.content.speaking ? "are" : "is"} waiting for a teacher to grade. Your{" "}
          {general ? "total score" : "overall band"} will appear after that.
        </p>
      )}

      {(fb.writingComment || fb.speakingComment) && (
        <section className={cx(ui.card, "mt-8 p-6")}>
          <h2 className="font-semibold text-slate-900">Teacher feedback</h2>
          {fb.writingComment && (
            <div className="mt-3">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Writing</p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{fb.writingComment}</p>
            </div>
          )}
          {fb.speakingComment && (
            <div className="mt-4">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Speaking</p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{fb.speakingComment}</p>
            </div>
          )}
        </section>
      )}

      <div className="mt-8 space-y-6">
        {test.showAnswers ? (
          <>
            {marked.map((m) => (
              <AnswerReview
                key={m.section}
                title={`${m.section[0].toUpperCase()}${m.section.slice(1)} answers`}
                marked={m.marked}
              />
            ))}
          </>
        ) : (
          <p className="text-sm text-slate-500">Your centre has chosen not to show correct answers for this test.</p>
        )}
        <WritingReview content={test.content} attempt={attempt} showScores={attempt.status === "graded"} />
        <SpeakingReview content={test.content} attempt={attempt} />
      </div>
    </>
  );
}
