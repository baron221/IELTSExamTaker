"use client";

import { startTransition, useActionState, useMemo, useRef, useState, useTransition } from "react";
import { cx, ui } from "@/components/ui";
import { SAMPLE_GENERAL, SAMPLE_SPEAKING, SAMPLE_TEST } from "@/lib/sample-test";
import { DEFAULT_RUBRIC, DEFAULT_SECTION_POINTS } from "@/lib/scoring";
import { countQuestions, type ExamFormat, testContentSchema } from "@/lib/test-schema";
import { AnswerKey } from "./AnswerKey";
import { deleteTest, saveTest, type SaveTestState } from "../actions";

type Initial = {
  id: number;
  title: string;
  description: string;
  published: boolean;
  showAnswers: boolean;
  content: string;
};

const SAMPLE_JSON = JSON.stringify(SAMPLE_TEST, null, 2);
const SAMPLE_GENERAL_JSON = JSON.stringify(SAMPLE_GENERAL, null, 2);

type SectionName = "listening" | "reading" | "grammar" | "vocabulary" | "writing" | "speaking";
const SECTION_ORDER: SectionName[] = ["listening", "reading", "grammar", "vocabulary", "writing", "speaking"];
const LABEL: Record<SectionName, string> = {
  listening: "Listening",
  reading: "Reading",
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  writing: "Writing",
  speaking: "Speaking",
};

/**
 * Sections the teacher can switch on or off ("taken on the computer"), per exam type.
 * IELTS always has Listening and Reading; a General English test may leave out any section.
 */
const OPTIONAL: Record<ExamFormat, { key: SectionName; help: string }[]> = {
  ielts: [
    { key: "writing", help: "Students type their answers. Untick to leave Writing out of this test." },
    {
      key: "speaking",
      help: "Students record answers with a microphone; a teacher listens and grades. Untick to leave Speaking out.",
    },
  ],
  general: [
    { key: "listening", help: "Questions on screen; the teacher plays the recording in the room." },
    { key: "reading", help: "The text and its questions." },
    { key: "grammar", help: "Choose the correct word, complete the sentences…" },
    { key: "vocabulary", help: "Word forms, choose the correct word…" },
    { key: "writing", help: "Students type the text; the teacher marks it with the criteria." },
  ],
};
const SECTION_TEMPLATES: Record<ExamFormat, Partial<Record<SectionName, unknown>>> = {
  ielts: { writing: SAMPLE_TEST.writing, speaking: SAMPLE_SPEAKING },
  general: {
    listening: SAMPLE_GENERAL.listening,
    reading: SAMPLE_GENERAL.reading,
    grammar: SAMPLE_GENERAL.grammar,
    vocabulary: SAMPLE_GENERAL.vocabulary,
    writing: SAMPLE_GENERAL.writing,
  },
};
const TEMPLATE_FILE: Record<ExamFormat, string> = {
  ielts: "/templates/ielts-test-template.docx",
  general: "/templates/general-english-template.docx",
};

/** General English writing is marked out of the sum of its criteria (default 4 × 5 = 20). */
function writingMax(raw: Record<string, unknown>): number {
  const rubric = (raw.writing as { rubric?: { max?: unknown }[] } | undefined)?.rubric ?? DEFAULT_RUBRIC;
  return rubric.reduce((s, c) => s + (typeof c.max === "number" ? c.max : 0), 0);
}

function totalPoints(raw: Record<string, unknown>): number {
  let total = raw.writing ? writingMax(raw) : 0;
  for (const k of ["listening", "reading", "grammar", "vocabulary"]) {
    const s = raw[k] as { points?: unknown } | undefined;
    if (s) total += typeof s.points === "number" ? s.points : DEFAULT_SECTION_POINTS;
  }
  return total;
}

export function TestEditor({ test }: { test?: Initial }) {
  const [state, action, pending] = useActionState<SaveTestState, FormData>(saveTest, {});
  // Controlled fields: React resets uncontrolled form fields after an action completes.
  const [title, setTitle] = useState(test?.title ?? "");
  const [description, setDescription] = useState(test?.description ?? "");
  const [published, setPublished] = useState(test?.published ?? false);
  const [showAnswers, setShowAnswers] = useState(test?.showAnswers ?? true);
  const [content, setContent] = useState(test?.content ?? SAMPLE_JSON);
  const [deleting, startDelete] = useTransition();

  // Live validation as the teacher types.
  const check = useMemo(() => {
    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch (e) {
      return { ok: false as const, errors: [`Invalid JSON: ${(e as Error).message}`] };
    }
    const r = testContentSchema.safeParse(json);
    if (!r.success) {
      // Missing correct answers are the usual problem after importing a paper test: say it plainly.
      const isAnswer = (i: { path: PropertyKey[] }) => i.path[i.path.length - 1] === "answer";
      const noAnswer = new Set(r.error.issues.filter(isAnswer).map((i) => i.path.slice(0, -1).join("."))).size;
      const other = r.error.issues.filter((i) => !isAnswer(i));
      return {
        ok: false as const,
        errors: [
          ...(noAnswer ? [`${noAnswer} question(s) still need a correct answer — fill them in under “Answer key”.`] : []),
          ...other.slice(0, 8).map((i) => `${i.path.join(".") || "content"}: ${i.message}`),
        ],
      };
    }
    return { ok: true as const, counts: countQuestions(r.data), data: r.data };
  }, [content]);

  function formatJson() {
    try {
      setContent(JSON.stringify(JSON.parse(content), null, 2));
    } catch {}
  }

  // Classroom listening: the teacher plays the recording through the room speakers.
  const listening = check.ok ? check.data.listening : undefined;
  const classroomMode = Boolean(listening?.classroomMode);
  const listeningAudio = listening
    ? [listening.audioUrl, ...listening.parts.map((p) => p.audioUrl)].filter((u): u is string => Boolean(u))
    : [];

  // The JSON as typed (even if it does not validate yet), to see which sections it has.
  const raw = useMemo(() => {
    try {
      const j: unknown = JSON.parse(content);
      return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }, [content]);

  // IELTS (bands) or General English (points). Stored in the test content.
  const format: ExamFormat = raw?.format === "general" ? "general" : "ielts";

  // A section switched off is kept here, so switching it back on restores the teacher's text.
  const removed = useRef<Partial<Record<SectionName, unknown>>>({});

  /** Tick = the section is part of the computer exam; untick = it is left out of the test. */
  function toggleSection(key: SectionName, on: boolean) {
    if (!raw) return;
    const json = { ...raw };
    if (on) {
      json[key] = removed.current[key] ?? SECTION_TEMPLATES[format][key];
    } else {
      removed.current[key] = json[key];
      delete json[key];
    }
    // Keep sections in exam order so the JSON stays easy to read.
    const ordered: Record<string, unknown> = { format: json.format ?? format };
    for (const k of SECTION_ORDER) if (json[k] !== undefined) ordered[k] = json[k];
    for (const [k, v] of Object.entries(json)) if (!(k in ordered)) ordered[k] = v;
    setContent(JSON.stringify(ordered, null, 2));
  }

  /** Change one number of a section (time in minutes, or points). */
  function setSectionValue(key: string, field: "durationMinutes" | "points", n: number) {
    if (!raw || typeof raw[key] !== "object") return;
    const value = Number.isFinite(n) ? Math.round(n) : 0;
    setContent(JSON.stringify({ ...raw, [key]: { ...(raw[key] as object), [field]: value } }, null, 2));
  }

  /** IELTS ⇄ General English: the questions are replaced by a sample of the chosen type. */
  function chooseFormat(next: ExamFormat) {
    if (next === format) return;
    const untouched = content === SAMPLE_JSON || content === SAMPLE_GENERAL_JSON;
    if (
      !untouched &&
      !confirm(
        `Switch this test to ${next === "general" ? "General English" : "IELTS"}? The current questions are replaced with a sample — upload your file afterwards.`,
      )
    ) {
      return;
    }
    removed.current = {};
    setImportInfo(null);
    setContent(next === "general" ? SAMPLE_GENERAL_JSON : SAMPLE_JSON);
  }

  /* ---------- import from Word / PDF ---------- */
  const [importing, setImporting] = useState(false);
  const [importInfo, setImportInfo] = useState<{
    name: string;
    warnings: string[];
    notes: string[];
    error?: string;
  } | null>(null);

  async function importFile(file: File) {
    if (test && !confirm(`Replace this test's questions with the content of "${file.name}"?`)) return;
    setImporting(true);
    try {
      const body = new FormData();
      body.append("file", file);
      // IELTS template or a General English (university) test: read the document accordingly.
      body.append("format", format);
      const res = await fetch("/api/import", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as {
        content?: unknown;
        warnings?: string[];
        notes?: string[];
        title?: string;
        error?: string;
      };
      if (!res.ok || !data.content) throw new Error(data.error ?? "Import failed.");
      setContent(JSON.stringify(data.content, null, 2));
      removed.current = {};
      // Name the test after the document's first line, or else the file name.
      if (!title.trim()) setTitle(data.title ?? file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " "));
      setImportInfo({ name: file.name, warnings: data.warnings ?? [], notes: data.notes ?? [] });
    } catch (e) {
      setImportInfo({ name: file.name, warnings: [], notes: [], error: (e as Error).message });
    } finally {
      setImporting(false);
    }
  }

  function setClassroomMode(on: boolean) {
    try {
      const json = JSON.parse(content) as { listening?: Record<string, unknown> };
      if (!json.listening) return;
      json.listening.classroomMode = on;
      setContent(JSON.stringify(json, null, 2));
    } catch {}
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
      <form
        onSubmit={(e) => {
        // Dispatch manually: a plain form action makes React reset the form afterwards,
        // which visually clears controlled <select> fields.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className={"space-y-6"}
      >
        {test && <input type="hidden" name="id" value={test.id} />}
        <section className={cx(ui.card, "space-y-5 p-6")}>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-900">Exam type</legend>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Exam type">
              {(
                [
                  ["ielts", "IELTS", "Listening, Reading, Writing, Speaking · band scores 0–9"],
                  [
                    "general",
                    "General English",
                    "University course test: Listening, Reading, Grammar, Vocabulary, Writing · points (e.g. 5 × 20 = 100)",
                  ],
                ] as [ExamFormat, string, string][]
              ).map(([value, label, help]) => (
                <label
                  key={value}
                  className={cx(
                    "flex cursor-pointer items-start gap-3 rounded-xl p-4 text-sm ring-1 transition",
                    format === value ? "bg-indigo-50 ring-2 ring-indigo-500" : "bg-white ring-slate-200 hover:ring-slate-300",
                    !raw && "pointer-events-none opacity-50",
                  )}
                >
                  <input
                    type="radio"
                    name="examType"
                    value={value}
                    checked={format === value}
                    onChange={() => chooseFormat(value)}
                    className="mt-0.5 size-4 accent-indigo-600"
                  />
                  <span>
                    <span className="block font-semibold text-slate-900">{label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="title" className={ui.label}>
              Title
            </label>
            <input id="title" name="title" required value={title} onChange={(e) => setTitle(e.target.value)} className={ui.input} placeholder="Mock Test 3 — Academic" />
          </div>
          <div>
            <label htmlFor="description" className={ui.label}>
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input id="description" name="description" value={description} onChange={(e) => setDescription(e.target.value)} className={ui.input} />
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="published" checked={published} onChange={(e) => setPublished(e.target.checked)} className="size-4 accent-indigo-600" />
              Published (visible to students)
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="showAnswers" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} className="size-4 accent-indigo-600" />
              Show correct answers after submission
            </label>
          </div>
          {listening && (
            <label className="flex items-start gap-2 rounded-lg bg-indigo-50/60 p-3 text-sm text-slate-700 ring-1 ring-indigo-100">
              <input
                type="checkbox"
                checked={classroomMode}
                onChange={(e) => setClassroomMode(e.target.checked)}
                className="mt-0.5 size-4 accent-indigo-600"
              />
              <span>
                <span className="font-medium text-slate-900">Classroom listening</span>
                <span className="block text-xs text-slate-500">
                  The teacher plays the recording through the room speakers. Students see only the questions — no
                  audio plays on their computers. (A listening section without any audio files works this way too.)
                </span>
              </span>
            </label>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-900">Taken on the computer</legend>
            {format === "general" && (
              <p className="mb-2 text-xs text-slate-500">
                Tick the sections students take on the computer. Unticked sections are left out (e.g. done on paper).
              </p>
            )}
            <div className={cx("grid gap-3 sm:grid-cols-2", format === "general" && "lg:grid-cols-3")}>
              {OPTIONAL[format].map(({ key, help }) => [key, `${LABEL[key]} on computer`, help] as const).map(([key, label, help]) => (
                <label
                  key={key}
                  className={cx(
                    "flex items-start gap-2 rounded-lg p-3 text-sm ring-1",
                    raw?.[key] ? "bg-indigo-50/60 ring-indigo-200" : "bg-slate-50 ring-slate-200",
                    !raw && "opacity-50",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(raw?.[key])}
                    disabled={!raw}
                    onChange={(e) => toggleSection(key, e.target.checked)}
                    className="mt-0.5 size-4 accent-indigo-600"
                  />
                  <span>
                    <span className="font-medium text-slate-900">{label}</span>
                    <span className="block text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </div>
            {!raw && (
              <p className="mt-2 text-xs text-red-600">
                The test content has a JSON error. Import the file again, or fix it under &ldquo;Advanced&rdquo;.
              </p>
            )}
          </fieldset>

          {raw && SECTION_ORDER.some((k) => raw[k]) && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-slate-900">
                Time for each section <span className="font-normal text-slate-400">(minutes)</span>
              </legend>
              <div className="flex flex-wrap items-end gap-3">
                {SECTION_ORDER.filter((k) => raw[k] && typeof raw[k] === "object").map((k) => {
                  const minutes = (raw[k] as { durationMinutes?: unknown }).durationMinutes;
                  return (
                    <label key={k} className="text-sm text-slate-600">
                      <span className="mb-1 block font-medium">{LABEL[k]}</span>
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={typeof minutes === "number" ? minutes : ""}
                        onChange={(e) => setSectionValue(k, "durationMinutes", e.target.valueAsNumber)}
                        aria-label={`${k} time in minutes`}
                        className={cx(ui.input, "w-24")}
                      />
                    </label>
                  );
                })}
                <p className="pb-2.5 text-sm text-slate-500">
                  Total{" "}
                  <strong className="text-slate-900">
                    {SECTION_ORDER.reduce((s, k) => {
                      const m = (raw[k] as { durationMinutes?: unknown } | undefined)?.durationMinutes;
                      return s + (typeof m === "number" ? m : 0);
                    }, 0)}{" "}
                    min
                  </strong>
                </p>
              </div>
            </fieldset>
          )}

          {raw && format === "general" && SECTION_ORDER.some((k) => raw[k]) && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-slate-900">
                Points for each section{" "}
                <span className="font-normal text-slate-400">(shared equally between its questions)</span>
              </legend>
              <div className="flex flex-wrap items-end gap-3">
                {(["listening", "reading", "grammar", "vocabulary"] as const)
                  .filter((k) => raw[k] && typeof raw[k] === "object")
                  .map((k) => {
                    const pts = (raw[k] as { points?: unknown }).points;
                    return (
                      <label key={k} className="text-sm text-slate-600">
                        <span className="mb-1 block font-medium">{LABEL[k]}</span>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={typeof pts === "number" ? pts : DEFAULT_SECTION_POINTS}
                          onChange={(e) => setSectionValue(k, "points", e.target.valueAsNumber)}
                          aria-label={`${k} points`}
                          className={cx(ui.input, "w-24")}
                        />
                      </label>
                    );
                  })}
                {Boolean(raw.writing) && (
                  <div className="text-sm text-slate-600">
                    <span className="mb-1 block font-medium">Writing</span>
                    <span className="flex h-[42px] items-center rounded-lg bg-slate-50 px-3 text-slate-700 ring-1 ring-slate-200">
                      {writingMax(raw)} <span className="ml-1 text-xs text-slate-400">by criteria</span>
                    </span>
                  </div>
                )}
                <p className="pb-2.5 text-sm text-slate-500">
                  Total <strong className="text-slate-900">{totalPoints(raw)} points</strong>
                </p>
              </div>
            </fieldset>
          )}
        </section>

        <section className={cx(ui.card, "overflow-hidden")}>
          <div className="p-6">
            <h2 className="text-sm font-semibold text-slate-900">Questions — import from Word or PDF</h2>
            <p className="mt-1 text-sm text-slate-500">
              {format === "general"
                ? "Upload the test as it is printed for students (e.g. Assignment 3 Version A). Sections, tasks, questions, options, word limits and marking criteria are read automatically; paper-only parts are skipped. "
                : "Write the test in Word using the template, then upload it. The sections, questions, answers and times are read from the file automatically. "}
              <a href={TEMPLATE_FILE[format]} download className="font-semibold text-indigo-600 hover:text-indigo-500">
                Download the {format === "general" ? "General English" : "IELTS"} Word template
              </a>
            </p>
            <label
              className={cx(
                "mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50/40",
                importing && "pointer-events-none opacity-60",
              )}
            >
              <span className="font-medium text-slate-700">{importing ? "Reading the file…" : "Choose a .docx or .pdf file"}</span>
              <span className="mt-0.5 text-xs">Word files give the best result. Scanned PDFs cannot be read.</span>
              <input
                type="file"
                accept=".docx,.pdf,.txt"
                aria-label="Import test from Word or PDF"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importFile(f);
                  e.target.value = "";
                }}
              />
            </label>
            {importInfo && (
              <div
                role="status"
                className={cx(
                  "mt-3 rounded-lg px-4 py-3 text-sm ring-1",
                  importInfo.error
                    ? "bg-red-50 text-red-700 ring-red-200"
                    : importInfo.warnings.length
                      ? "bg-amber-50 text-amber-800 ring-amber-200"
                      : "bg-emerald-50 text-emerald-800 ring-emerald-200",
                )}
              >
                {importInfo.error ? (
                  <p>
                    <strong>{importInfo.name}:</strong> {importInfo.error}
                  </p>
                ) : (
                  <>
                    <p className="font-semibold">
                      ✓ Imported {importInfo.name}
                      {importInfo.warnings.length > 0 &&
                        ` — ${importInfo.warnings.length} thing(s) to fix in the document, then upload it again:`}
                    </p>
                    {importInfo.warnings.length > 0 && (
                      <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">
                        {importInfo.warnings.map((w, i) => (
                          <li key={i}>• {w}</li>
                        ))}
                      </ul>
                    )}
                    {importInfo.notes.map((n) => (
                      <p key={n} className="mt-2 font-medium">
                        Next: {n}
                      </p>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {raw && <AnswerKey raw={raw} onChange={(json) => setContent(JSON.stringify(json, null, 2))} />}

          <details className="border-t border-slate-100">
            <summary className="cursor-pointer px-6 py-3 text-sm font-medium text-slate-600 select-none hover:text-slate-900">
              Advanced: edit the test as JSON
            </summary>
            <div className="flex justify-end gap-1 px-5 pb-2">
              <button type="button" onClick={formatJson} className={cx(ui.btn, ui.btnGhost, "px-3 py-1.5 text-xs")}>
                Format
              </button>
              <button
                type="button"
                onClick={() =>
                  confirm("Replace the content with the sample test?") &&
                  setContent(format === "general" ? SAMPLE_GENERAL_JSON : SAMPLE_JSON)
                }
                className={cx(ui.btn, ui.btnGhost, "px-3 py-1.5 text-xs")}
              >
                Load sample
              </button>
            </div>
            <textarea
              name="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              aria-label="Test content JSON"
              className="block h-[36rem] w-full resize-y bg-slate-950 p-5 font-mono text-[13px] leading-relaxed text-slate-100 focus:outline-none"
            />
          </details>
          <div
            className={cx(
              "border-t px-5 py-3 text-sm",
              check.ok ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-red-100 bg-red-50 text-red-700",
            )}
            aria-live="polite"
          >
            {check.ok ? (
              <p>
                ✓ Valid —{" "}
                {[
                  check.counts.listening && `${check.counts.listening} listening questions`,
                  check.counts.reading && `${check.counts.reading} reading questions`,
                  check.counts.grammar && `${check.counts.grammar} grammar questions`,
                  check.counts.vocabulary && `${check.counts.vocabulary} vocabulary questions`,
                  check.counts.writing && `${check.counts.writing} writing task(s)`,
                  format === "general" && raw && `${totalPoints(raw)} points`,
                  check.counts.speaking && `${check.counts.speaking} speaking questions`,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {check.errors.map((e) => (
                  <li key={e}>• {e}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {state.errors && state.errors.length > 0 && (
          <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
            <p className="font-semibold">Couldn&apos;t save:</p>
            <ul className="mt-1 space-y-0.5">
              {state.errors.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pending || !check.ok} className={cx(ui.btn, ui.btnPrimary)}>
              {pending ? "Saving…" : test ? "Save changes" : "Create test"}
            </button>
            {state.ok && <span className="text-sm text-emerald-700">✓ Saved</span>}
          </div>
          {test && (
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (confirm("Delete this test and all of its submissions? This cannot be undone.")) {
                  startDelete(() => deleteTest(test.id));
                }
              }}
              className={cx(ui.btn, ui.btnDanger)}
            >
              Delete test
            </button>
          )}
        </div>
      </form>

      <aside className="space-y-6">
        {classroomMode && listeningAudio.length > 0 && <ClassroomAudio urls={listeningAudio} />}
        <MediaUploader />
        <FormatGuide />
      </aside>
    </div>
  );
}

/** Player for the teacher's computer, connected to the classroom speakers. */
function ClassroomAudio({ urls }: { urls: string[] }) {
  return (
    <section className={cx(ui.card, "p-5")}>
      <h2 className="text-sm font-semibold text-slate-900">Classroom audio</h2>
      <p className="mt-1 text-xs text-slate-500">
        Play this through the room speakers after the students have pressed Start Listening.
      </p>
      <ol className="mt-3 space-y-3">
        {urls.map((url, i) => (
          <li key={`${url}-${i}`}>
            {urls.length > 1 && <p className="mb-1 text-xs font-medium text-slate-600">Recording {i + 1}</p>}
            <audio controls preload="metadata" src={url} className="w-full" />
          </li>
        ))}
      </ol>
    </section>
  );
}

function MediaUploader() {
  const [uploads, setUploads] = useState<{ name: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Upload failed");
      setUploads((u) => [{ name: file.name, url: data.url! }, ...u]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cx(ui.card, "p-5")}>
      <h2 className="text-sm font-semibold text-slate-900">Audio & images</h2>
      <p className="mt-1 text-xs text-slate-500">Upload a file, then paste its URL into audioUrl or imageUrl.</p>
      <label
        className={cx(
          "mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50/40",
          busy && "pointer-events-none opacity-60",
        )}
      >
        <span className="font-medium text-slate-700">{busy ? "Uploading…" : "Choose a file"}</span>
        <span className="mt-0.5 text-xs">MP3, WAV, M4A, OGG, PNG, JPG, SVG · max 100 MB</span>
        <input
          type="file"
          accept="audio/*,image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {uploads.length > 0 && (
        <ul className="mt-4 space-y-2">
          {uploads.map((u) => (
            <li key={u.url} className="rounded-lg bg-slate-50 p-2.5 text-xs">
              <p className="truncate font-medium text-slate-700">{u.name}</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate text-slate-500">{u.url}</code>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(u.url)}
                  className="shrink-0 font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  Copy
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FormatGuide() {
  const rows: [string, string][] = [
    ["mcq", '{ n, prompt, options: ["…","…"], answer: "B" }'],
    ["tfng / ynng", '{ n, prompt, answer: "TRUE" | "FALSE" | "NOT GIVEN" }'],
    ["gap", '{ n, prompt: "Text ___ text", answer: ["word", "alt"] }'],
    ["matching", 'options: [{ key: "i", text }], questions: [{ n, prompt, answer: "i" }]'],
  ];
  return (
    <section className={cx(ui.card, "p-5 text-sm")}>
      <h2 className="font-semibold text-slate-900">JSON reference (advanced)</h2>
      <p className="mt-1 text-xs text-slate-500">
        Each group has <code>type</code>, <code>instructions</code> and <code>questions</code>. Number questions 1–40
        within a section.
      </p>
      <dl className="mt-3 space-y-3">
        {rows.map(([type, shape]) => (
          <div key={type}>
            <dt className="font-mono text-xs font-semibold text-indigo-700">{type}</dt>
            <dd className="mt-0.5 font-mono text-[11px] leading-relaxed break-words text-slate-600">{shape}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-slate-500">
        Sections: <code>listening.parts[]</code> (with <code>audioUrl</code>), <code>reading.passages[]</code> (with{" "}
        <code>paragraphs</code>), <code>writing.tasks[]</code>. Set <code>durationMinutes</code> on each.
      </p>
      <p className="mt-2 text-xs text-slate-500">
        Classroom listening: set <code>listening.classroomMode: true</code>, or leave out every{" "}
        <code>audioUrl</code>. Students then see only the questions.
      </p>
      <p className="mt-2 text-xs text-slate-500">
        Speaking: <code>speaking.parts[]</code> with <code>prepSeconds</code>, <code>answerSeconds</code> and{" "}
        <code>questions: [{"{ n, prompt }"}]</code>. Leave <code>writing</code> or <code>speaking</code> out (untick
        them above) when they are not taken on the computer.
      </p>
      <p className="mt-2 text-xs text-slate-500">
        General English: <code>format: &quot;general&quot;</code>, sections <code>grammar.parts[]</code> and{" "}
        <code>vocabulary.parts[]</code> (groups like listening), <code>points</code> per section (default 20), and{" "}
        <code>writing.rubric: [{"{ name, max }"}]</code> with <code>maxWords</code> on a task.
      </p>
    </section>
  );
}
