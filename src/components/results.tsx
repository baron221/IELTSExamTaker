import type { Attempt, CriteriaScores, SectionKey } from "@/db/schema";
import {
  countWords,
  formatPoints,
  generalSections,
  generalTotal,
  includedSkills,
  isGeneral,
  type MarkedQuestion,
  taskBand,
  writingRubric,
} from "@/lib/scoring";
import type { TestContent } from "@/lib/test-schema";
import { Band, cx, ui } from "./ui";

const LG_COLS: Record<number, string> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
};

/** Overall band plus one card per skill in this test (Writing/Speaking only when they were taken). */
export function ScoreCards({ attempt, content }: { attempt: Attempt; content: TestContent }) {
  if (isGeneral(content)) return <PointCards attempt={attempt} content={content} />;
  const skills = includedSkills(content);
  const cards = [
    skills.listening && {
      label: "Listening",
      band: attempt.listeningBand,
      detail: `${attempt.listeningRaw ?? 0}/${attempt.listeningTotal ?? 0} correct`,
    },
    skills.reading && {
      label: "Reading",
      band: attempt.readingBand,
      detail: `${attempt.readingRaw ?? 0}/${attempt.readingTotal ?? 0} correct`,
    },
    skills.writing && {
      label: "Writing",
      band: attempt.writingBand,
      detail: attempt.writingBand == null ? "Awaiting teacher" : "Teacher graded",
    },
    skills.speaking && {
      label: "Speaking",
      band: attempt.speakingBand,
      detail: attempt.speakingBand == null ? "Awaiting teacher" : "Teacher graded",
    },
  ].filter((c) => c !== false);
  return (
    <div className={cx("grid gap-4 sm:grid-cols-2", LG_COLS[cards.length + 1])}>
      <div className="flex flex-col justify-between rounded-2xl bg-slate-950 p-5 text-white shadow-sm">
        <p className="text-sm font-medium text-slate-400">Overall band</p>
        <p className="mt-2 text-5xl font-bold tabular-nums">
          {attempt.overallBand != null ? attempt.overallBand.toFixed(1) : "—"}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          {attempt.overallBand != null
            ? "Average of the skills in this test"
            : "Shown when every skill in this test has a band"}
        </p>
      </div>
      {cards.map((c) => (
        <div key={c.label} className={cx(ui.card, "p-5")}>
          <p className="text-sm font-medium text-slate-500">{c.label}</p>
          <div className="mt-2">
            <Band value={c.band} size="lg" />
          </div>
          <p className="mt-2 text-xs text-slate-500">{c.detail}</p>
        </div>
      ))}
    </div>
  );
}

const SECTION_LABEL: Record<SectionKey, string> = {
  listening: "Listening",
  reading: "Reading",
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  writing: "Writing",
  speaking: "Speaking",
};

/** General English: total points plus one card per section ("18 / 20"). */
function PointCards({ attempt, content }: { attempt: Attempt; content: TestContent }) {
  const sections = generalSections(content);
  const points = attempt.feedback.points ?? {};
  const { total, max } = generalTotal(content, points);
  const pct = total != null && max > 0 ? Math.round((total / max) * 100) : null;
  return (
    <div className={cx("grid gap-4 sm:grid-cols-2", LG_COLS[Math.min(sections.length + 1, 6)] ?? "lg:grid-cols-6")}>
      <div className="flex flex-col justify-between rounded-2xl bg-slate-950 p-5 text-white shadow-sm">
        <p className="text-sm font-medium text-slate-400">Total score</p>
        <p className="mt-2 text-4xl font-bold tabular-nums">
          {total != null ? formatPoints(total) : "—"}
          <span className="text-lg font-medium text-slate-400"> / {formatPoints(max)}</span>
        </p>
        <p className="mt-2 text-xs text-slate-400">{pct != null ? `${pct}%` : "Shown when every section is marked"}</p>
      </div>
      {sections.map((s) => {
        const p = points[s.key];
        const teacher = s.key === "writing" || s.key === "speaking";
        return (
          <div key={s.key} className={cx(ui.card, "p-5")}>
            <p className="text-sm font-medium text-slate-500">{SECTION_LABEL[s.key]}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {p != null ? formatPoints(p) : "—"}
              <span className="text-sm font-medium text-slate-400"> / {formatPoints(s.max)}</span>
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {teacher ? (p == null ? "Awaiting teacher" : "Teacher marked") : "Marked automatically"}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/** Short result for tables: "83 / 100" (General English) or the overall band. */
export function ResultCell({ attempt, content }: { attempt: Attempt; content: TestContent }) {
  if (!isGeneral(content)) return <Band value={attempt.overallBand} />;
  const { total, max } = generalTotal(content, attempt.feedback.points ?? {});
  return (
    <span className="font-semibold text-slate-900 tabular-nums">
      {total != null ? formatPoints(total) : "—"}
      <span className="font-normal text-slate-400"> / {formatPoints(max)}</span>
    </span>
  );
}

/** The L / R / W / S / Overall cells of a results table row. General English shows its total in "Overall". */
export function ScoreCells({ attempt, content }: { attempt: Attempt; content: TestContent }) {
  if (isGeneral(content)) {
    return (
      <>
        <td colSpan={4} className={cx(ui.td, "text-center text-xs text-slate-400")}>
          General English
        </td>
        <td className={cx(ui.td, "text-center whitespace-nowrap")}>
          <ResultCell attempt={attempt} content={content} />
        </td>
      </>
    );
  }
  return (
    <>
      {[attempt.listeningBand, attempt.readingBand, attempt.writingBand, attempt.speakingBand, attempt.overallBand].map(
        (b, i) => (
          <td key={i} className={cx(ui.td, "text-center")}>
            <Band value={b} />
          </td>
        ),
      )}
    </>
  );
}

export function AnswerReview({ title, marked }: { title: string; marked: MarkedQuestion[] }) {
  const correct = marked.filter((m) => m.isCorrect).length;
  return (
    <section className={cx(ui.card, "overflow-hidden")}>
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <span className="text-sm text-slate-500">
          {correct} / {marked.length} correct
        </span>
      </header>
      <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
        {[marked.slice(0, Math.ceil(marked.length / 2)), marked.slice(Math.ceil(marked.length / 2))].map((col, ci) => (
          <table key={ci} className={cx("w-full", ci === 1 && "sm:border-l sm:border-slate-100")}>
            <thead className="bg-slate-50/70">
              <tr>
                <th className={cx(ui.th, "w-12")}>#</th>
                <th className={ui.th}>Answer</th>
                <th className={ui.th}>Correct</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {col.map((m) => (
                <tr key={m.key}>
                  <td className={cx(ui.td, "font-semibold")}>{m.n}</td>
                  <td className={ui.td}>
                    <span className={cx("inline-flex items-center gap-1.5", m.isCorrect ? "text-emerald-700" : "text-red-600")}>
                      <span aria-hidden>{m.isCorrect ? "✓" : "✗"}</span>
                      {m.given || <em className="text-slate-400">blank</em>}
                    </span>
                  </td>
                  <td className={cx(ui.td, "text-slate-500")}>{m.correct}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </section>
  );
}

/** Every speaking question with the candidate's recording, for the teacher (and the student afterwards). */
export function SpeakingReview({ content, attempt }: { content: TestContent; attempt: Attempt }) {
  if (!content.speaking) return null;
  const recorded = content.speaking.parts.flatMap((p) => p.questions).filter((q) => attempt.answers[`S${q.n}`]).length;
  const total = content.speaking.parts.reduce((s, p) => s + p.questions.length, 0);
  return (
    <section className={cx(ui.card, "overflow-hidden")}>
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold text-slate-900">Speaking recordings</h2>
        <span className="text-sm text-slate-500">
          {recorded} / {total} answered
        </span>
      </header>
      <div className="divide-y divide-slate-100">
        {content.speaking.parts.map((part, pi) => (
          <div key={pi} className="px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-700">{part.title || `Part ${pi + 1}`}</h3>
            <ol className="mt-3 space-y-4">
              {part.questions.map((q) => {
                const file = attempt.answers[`S${q.n}`];
                return (
                  <li key={q.n} className="flex gap-3">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-600">
                      {q.n}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm whitespace-pre-line text-slate-700">{q.prompt}</p>
                      {file ? (
                        <audio controls preload="none" src={`/api/recordings/${file}`} className="mt-2 h-10 w-full max-w-md" />
                      ) : (
                        <p className="mt-1 text-sm text-slate-400 italic">No recording</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

const CRITERIA: [keyof CriteriaScores, string][] = [
  ["ta", "Task achievement / response"],
  ["cc", "Coherence & cohesion"],
  ["lr", "Lexical resource"],
  ["gra", "Grammar range & accuracy"],
];

export function WritingReview({
  content,
  attempt,
  showScores,
}: {
  content: TestContent;
  attempt: Attempt;
  showScores: boolean;
}) {
  if (!content.writing) return null;
  return (
    <section className="space-y-4">
      {content.writing.tasks.map((task, i) => {
        const text = attempt.answers[`W${i + 1}`] ?? "";
        const words = countWords(text);
        const general = isGeneral(content);
        const scores = general ? undefined : i === 0 ? attempt.feedback.task1 : attempt.feedback.task2;
        const rubric = general ? writingRubric(content) : [];
        const rubricScores = attempt.feedback.writingRubric;
        const tooLong = task.maxWords != null && words > task.maxWords;
        return (
          <div key={i} className={cx(ui.card, "p-5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">Writing Task {i + 1}</h3>
              <span
                className={cx("text-sm font-medium", words < task.minWords || tooLong ? "text-amber-600" : "text-slate-500")}
              >
                {words} words {words < task.minWords && `(below ${task.minWords})`}
                {tooLong && `(above ${task.maxWords})`}
              </span>
            </div>
            <details className="mt-2 text-sm text-slate-500">
              <summary className="cursor-pointer select-none hover:text-slate-800">Show task</summary>
              <p className="mt-2 whitespace-pre-line">{task.prompt}</p>
            </details>
            <div className="mt-3 max-h-96 overflow-y-auto rounded-xl bg-slate-50 p-4 text-[15px] leading-relaxed whitespace-pre-wrap text-slate-800">
              {text || <em className="text-slate-400">No answer written.</em>}
            </div>
            {showScores && scores && (
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {CRITERIA.map(([k, label]) => (
                  <div key={k} className="rounded-xl border border-slate-100 p-3">
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="mt-1 text-lg font-bold">{scores[k]}</dd>
                  </div>
                ))}
                <div className="rounded-xl bg-indigo-50 p-3">
                  <dt className="text-xs text-indigo-600">Task band</dt>
                  <dd className="mt-1 text-lg font-bold text-indigo-700">{taskBand(scores).toFixed(1)}</dd>
                </div>
              </dl>
            )}
            {showScores && general && i === 0 && rubricScores && (
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {rubric.map((c, ci) => (
                  <div key={c.name} className="rounded-xl border border-slate-100 p-3">
                    <dt className="text-xs text-slate-500">{c.name}</dt>
                    <dd className="mt-1 text-lg font-bold">
                      {rubricScores[ci] ?? "—"}
                      <span className="text-sm font-normal text-slate-400"> / {c.max}</span>
                    </dd>
                  </div>
                ))}
                <div className="rounded-xl bg-indigo-50 p-3">
                  <dt className="text-xs text-indigo-600">Writing</dt>
                  <dd className="mt-1 text-lg font-bold text-indigo-700">
                    {formatPoints(rubricScores.reduce((s, x) => s + x, 0))}
                    <span className="text-sm font-normal"> / {rubric.reduce((s, c) => s + c.max, 0)}</span>
                  </dd>
                </div>
              </dl>
            )}
          </div>
        );
      })}
    </section>
  );
}
