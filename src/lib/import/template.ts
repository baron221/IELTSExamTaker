/**
 * Plain-text test template — what teachers type in Word (or export to PDF).
 *
 *   LISTENING (30 minutes)
 *   Classroom: yes                      ← optional
 *   PART 1: Membership form
 *   Audio: /api/media/abc-part1.mp3     ← optional
 *   Questions 1-6
 *   Complete the form. Write ONE WORD AND/OR A NUMBER.
 *   1. Surname: ___ = Pemberton
 *   2. Phone: ___ = 07700 918456 / 07700918456
 *   Questions 7-8
 *   Choose the correct letter, A, B or C.
 *   7. On which day are the classes?
 *   A. Tuesday
 *   B. Thursday *                       ← "*" marks the answer (or a line "Answer: B")
 *   C. Saturday
 *
 *   READING (60 minutes)
 *   PASSAGE 1: Rooftop Farming
 *   A. First paragraph…                 ← "A." labels are optional
 *   B. Second paragraph…
 *   Questions 1-3
 *   Choose the correct heading for each paragraph.
 *   i. The cost of …                    ← options before the questions = matching
 *   ii. …
 *   1. Paragraph A = ii
 *   Questions 4-6
 *   4. Statement… = TRUE                ← TRUE/FALSE/NOT GIVEN or YES/NO/NOT GIVEN
 *
 *   WRITING (60 minutes)
 *   TASK 1
 *   Min words: 150
 *   Image: /api/media/abc-chart.png
 *   The chart below shows…
 *
 *   SPEAKING (15 minutes)
 *   PART 1: About you
 *   Answer time: 45                     ← seconds
 *   Preparation: 60                     ← seconds (optional)
 *   1. What is your name?
 *
 * Question numbers must be typed (Word's automatic numbering is not part of the text).
 * Lines starting with "#" are notes and are ignored.
 */

/** Short rules printed at the top of the downloadable template. */
export const TEMPLATE_NOTES = [
  "# HOW TO USE THIS TEMPLATE — lines starting with # are notes and are ignored. You can delete them.",
  "# 0. The first line (above LISTENING/READING…) is the test's name, e.g. A1 Midterm — Group 101. It is optional.",
  "# 1. Start each section with a heading: LISTENING, READING, WRITING or SPEAKING, and the time, e.g. LISTENING (30 minutes). Leave out sections you don't need.",
  "# 2. Parts: PART 1 (Listening, Speaking), PASSAGE 1 (Reading), TASK 1 (Writing). A title may follow a colon.",
  "# 3. Start each group of questions with a line like: Questions 1-6. The lines after it are the instructions.",
  "# 4. Type the question numbers yourself (1. 2. 3.) — do not use Word's automatic numbering.",
  "# 5. Answers: write = answer at the end of the question (several accepted answers: = colour / color),",
  "#    or put * after the correct option (B. Thursday *), or add a line: Answer: B",
  "# 6. Multiple choice: options A. B. C. under the question. Matching: the option list (i. ii. iii. or A. B. C.) BEFORE the questions.",
  "# 7. True/False/Not given and Yes/No/Not given are detected from the answers. Use ___ for a gap.",
  "# 8. Optional settings lines: Audio:, Classroom: yes, Title:, Options title:, Subtitle:, Min words:, Image:, Preparation: (seconds), Answer time: (seconds).",
  "# Save as .docx (best) or PDF, then upload it in the test editor.",
];

type Sec = "listening" | "reading" | "writing" | "speaking";
const SECTION_KEYS: Sec[] = ["listening", "reading", "writing", "speaking"];
const DEFAULT_MINUTES: Record<Sec, number> = { listening: 30, reading: 60, writing: 60, speaking: 15 };

const SECTION_RE = /^(LISTENING|READING|WRITING|SPEAKING)\b(.*)$/i;
// Words that may follow a section name in a heading ("Listening section (30 minutes)").
const HEADING_WORDS = /\b(?:section|test|part|paper|min|mins|minute|minutes|daqiqa|daq|bo'lim|bo‘lim|qism)\b/gi;

/** "LISTENING", "Reading (60 min)", "Speaking section – 10 minutes" — but not "Reading is fun". */
function sectionHeading(line: string): RegExpExecArray | null {
  const m = SECTION_RE.exec(line);
  if (!m || line.length >= 60) return null;
  return /[a-z]{2,}/i.test(m[2].replace(HEADING_WORDS, "")) ? null : m;
}
const PART_RE = /^(PART|PASSAGE|TASK)\s+(\d{1,2})\s*(?:[:.\-–—]\s*(.*))?$/i;
export const GROUP_RE = /^QUESTIONS?\s+(\d{1,3})(?:\s*(?:-|–|—|to|and)\s*(\d{1,3}))?\b\s*[:.]?\s*(.*)$/i;
const QUESTION_RE = /^(\d{1,3})\s*[.)]\s*(.*)$/;
const OPTION_RE = /^\(?([A-H]|[ivx]{1,5})[.)]\s+(.+)$/;
const ANSWER_RE = /^(?:ANSWER|JAVOB|KEY)\s*[:=]\s*(.+)$/i;
const SETTING_RE =
  /^(AUDIO|IMAGE|MIN(?:IMUM)?\s*WORDS|PREPARATION|PREP|ANSWER\s*TIME|SPEAKING\s*TIME|CLASSROOM|SUBTITLE|OPTIONS\s*TITLE|TITLE)\s*:\s*(.*)$/i;
const INLINE_ANSWER_RE = /\s+=\s+(.+)$/;
const BLANK_RE = /_{3,}|\.{4,}|…{2,}/;
const CORRECT_MARK_RE = /\s*(\*|✓|✔|\(correct\))\s*$/i;
const LABEL_RE = /^\[?([A-Z])[\].)]\s+(.*)$/;

export type ImportResult = {
  /** Test content in the JSON format the editor and validator use. */
  content: Record<string, unknown>;
  /** Problems found, with line numbers, for the teacher to fix in the document. */
  warnings: string[];
  /** The line above the first section, if any — used as the test's name. */
  title?: string;
  /** Things to do in the editor (not mistakes in the document), e.g. answers still to fill in. */
  notes?: string[];
};

type RawOption = { key: string; text: string; correct: boolean };
type RawQuestion = { n: number; text: string[]; options: RawOption[]; answer?: string; line: number };
type RawGroup = {
  instructions: string[];
  options: RawOption[];
  questions: RawQuestion[];
  line: number;
  title?: string;
  optionsTitle?: string;
};

export const cleanLine = (s: string) => s.replace(/ /g, " ").replace(/[ \t]+/g, " ").trim();
export const minutesIn = (s: string) => Number(/(\d{1,3})\s*(?:min|minute|minutes|mins|daqiqa|daq)\b/i.exec(s)?.[1] ?? 0) || null;

function seconds(value: string): number | null {
  const m = /(\d+(?:\.\d+)?)\s*(min|minute|minutes|daqiqa|daq|s|sec|seconds|soniya)?/i.exec(value);
  if (!m) return null;
  const n = Number(m[1]);
  return Math.round(m[2] && /^(min|daq)/i.test(m[2]) ? n * 60 : n);
}

/** Split accepted gap answers: "07700 918456 / 07700918456" → two answers. */
export function splitAnswers(a: string): string | string[] {
  const list = a
    .split(/\s*(?:\/|\||\bOR\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 1 ? list : (list[0] ?? "");
}

function tfAnswer(a: string): string | null {
  const s = a.trim().toUpperCase().replace(/[.\s]+$/, "");
  if (["TRUE", "T"].includes(s)) return "TRUE";
  if (["FALSE", "F"].includes(s)) return "FALSE";
  if (["YES", "Y"].includes(s)) return "YES";
  if (["NO", "N"].includes(s)) return "NO";
  if (["NOT GIVEN", "NG", "N/G", "NOTGIVEN"].includes(s)) return "NOT GIVEN";
  return null;
}

export function parseTestTemplate(text: string): ImportResult {
  const warnings: string[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map(cleanLine);

  const content: Record<Sec, Record<string, unknown> | undefined> = {
    listening: undefined,
    reading: undefined,
    writing: undefined,
    speaking: undefined,
  };

  type LPart = { title: string; audioUrl?: string; groups: RawGroup[] };
  type RPassage = { title: string; subtitle?: string; text: string[]; groups: RawGroup[]; line: number };
  type WTask = { prompt: string[]; imageUrl?: string; minWords?: number; line: number };
  type SPart = {
    title: string;
    instructions: string[];
    prepSeconds: number;
    answerSeconds: number;
    questions: { n: number; prompt: string[] }[];
  };

  let section: Sec | null = null;
  let title: string | undefined;
  // Current containers.
  let lPart: LPart | null = null;
  let rPassage: RPassage | null = null;
  let wTask: WTask | null = null;
  let sPart: SPart | null = null;
  let group: RawGroup | null = null;

  const lParts: LPart[] = [];
  const rPassages: RPassage[] = [];
  const wTasks: WTask[] = [];
  const sParts: SPart[] = [];

  const currentQuestion = () => group?.questions.at(-1);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const ln = i + 1;
    // "# …" lines are notes for the teacher (the downloadable template starts with them).
    if (line.startsWith("#")) continue;
    if (!line) {
      // A blank line ends a reading paragraph (DOCX keeps paragraph breaks)…
      if (section === "reading" && rPassage && !group && rPassage.text.at(-1) !== "") rPassage.text.push("");
      // …and separates paragraphs of a writing task.
      if (section === "writing" && wTask?.prompt.length && wTask.prompt.at(-1) !== "") wTask.prompt.push("");
      continue;
    }

    // ---- Section heading ----
    const sec = sectionHeading(line);
    if (sec) {
      section = sec[1].toLowerCase() as Sec;
      if (content[section]) warnings.push(`Line ${ln}: ${sec[1]} appears twice — the parts are added to the first one.`);
      content[section] ??= { durationMinutes: minutesIn(line) ?? DEFAULT_MINUTES[section] };
      lPart = rPassage = wTask = sPart = null;
      group = null;
      continue;
    }
    if (!section) {
      // The first line above all sections is the test's name ("A1 Midterm — Group 101").
      if (title === undefined && line.length <= 120) {
        title = line.replace(/^(?:test\s*)?(?:title|name|nomi)\s*:\s*/i, "");
        continue;
      }
      warnings.push(`Line ${ln}: text before the first section heading (LISTENING, READING, WRITING or SPEAKING) was skipped.`);
      continue;
    }

    // ---- Part / passage / task heading ----
    const part = PART_RE.exec(line);
    if (part) {
      const title = part[3]?.trim() ?? "";
      group = null;
      if (section === "listening") lParts.push((lPart = { title: title || `Part ${part[2]}`, groups: [] }));
      if (section === "reading") rPassages.push((rPassage = { title, text: [], groups: [], line: ln }));
      if (section === "writing") wTasks.push((wTask = { prompt: [], line: ln }));
      if (section === "speaking")
        sParts.push(
          (sPart = {
            title: title || `Part ${part[2]}`,
            instructions: [],
            prepSeconds: 0,
            answerSeconds: 60,
            questions: [],
          }),
        );
      continue;
    }

    // ---- Settings ("Audio:", "Min words:", …) ----
    const setting = SETTING_RE.exec(line);
    if (setting) {
      const key = setting[1].toUpperCase().replace(/\s+/g, " ");
      const value = setting[2].trim();
      const sec = content[section]!;
      if (key === "CLASSROOM" && section === "listening") sec.classroomMode = /^(yes|true|on|ha|1)/i.test(value);
      else if (key === "AUDIO" && section === "listening") {
        if (lPart) lPart.audioUrl = value;
        else sec.audioUrl = value;
      } else if (key === "IMAGE" && wTask) wTask.imageUrl = value;
      else if (key.startsWith("MIN") && wTask) wTask.minWords = Number(/\d+/.exec(value)?.[0] ?? 0);
      else if ((key === "PREPARATION" || key === "PREP") && sPart) sPart.prepSeconds = seconds(value) ?? 0;
      else if ((key === "ANSWER TIME" || key === "SPEAKING TIME") && sPart) sPart.answerSeconds = seconds(value) ?? 60;
      else if (key === "SUBTITLE" && rPassage && !group) rPassage.subtitle = value;
      else if (key === "TITLE" && group) group.title = value;
      else if (key.startsWith("OPTIONS") && group) group.optionsTitle = value;
      else warnings.push(`Line ${ln}: "${setting[1]}:" does not belong here and was ignored.`);
      continue;
    }

    // ---- Writing: everything in a task is its prompt ----
    if (section === "writing") {
      if (!wTask) wTasks.push((wTask = { prompt: [], line: ln }));
      wTask.prompt.push(line);
      continue;
    }

    // ---- Speaking: instructions, then numbered questions ----
    if (section === "speaking") {
      if (!sPart) {
        sParts.push(
          (sPart = { title: "Part 1", instructions: [], prepSeconds: 0, answerSeconds: 60, questions: [] }),
        );
      }
      const q = QUESTION_RE.exec(line);
      if (q) sPart.questions.push({ n: Number(q[1]), prompt: [q[2]] });
      else if (sPart.questions.length) sPart.questions.at(-1)!.prompt.push(line);
      else sPart.instructions.push(line);
      continue;
    }

    // ---- Listening / Reading: question groups ----
    const groupHead = GROUP_RE.exec(line);
    if (section === "listening" && !lPart) lParts.push((lPart = { title: "Part 1", groups: [] }));
    if (section === "reading" && !rPassage) rPassages.push((rPassage = { title: "", text: [], groups: [], line: ln }));
    const groups = section === "listening" ? lPart!.groups : rPassage!.groups;

    if (groupHead) {
      groups.push((group = { instructions: groupHead[3] ? [groupHead[3]] : [], options: [], questions: [], line: ln }));
      continue;
    }

    // Reading text before the first "Questions …" line is the passage.
    if (section === "reading" && !group) {
      if (!rPassage!.title) rPassage!.title = line;
      else rPassage!.text.push(line);
      continue;
    }

    // Listening questions written straight after the part heading.
    const q = QUESTION_RE.exec(line);
    if (!group) {
      if (!q) {
        warnings.push(`Line ${ln}: "${line.slice(0, 50)}" is outside any "Questions …" block and was skipped.`);
        continue;
      }
      groups.push((group = { instructions: [], options: [], questions: [], line: ln }));
    }

    if (q) {
      let body = q[2];
      let answer: string | undefined;
      const inline = INLINE_ANSWER_RE.exec(body);
      if (inline) {
        answer = inline[1].trim();
        body = body.slice(0, inline.index).trim();
      }
      group.questions.push({ n: Number(q[1]), text: body ? [body] : [], options: [], answer, line: ln });
      continue;
    }

    const ans = ANSWER_RE.exec(line);
    if (ans) {
      const cq = currentQuestion();
      if (cq) cq.answer = ans[1].trim();
      else warnings.push(`Line ${ln}: "Answer:" comes before any question.`);
      continue;
    }

    const opt = OPTION_RE.exec(line);
    if (opt) {
      const correct = CORRECT_MARK_RE.test(opt[2]);
      const o = { key: opt[1], text: opt[2].replace(CORRECT_MARK_RE, "").trim(), correct };
      const cq = currentQuestion();
      if (cq) cq.options.push(o);
      else group.options.push(o);
      continue;
    }

    // Continuation of the previous line (wrapped text in PDFs, multi-line prompts).
    const cq = currentQuestion();
    if (cq) {
      if (cq.options.length) cq.options.at(-1)!.text += ` ${line}`;
      else cq.text.push(line);
    } else if (group.options.length) {
      group.options.at(-1)!.text += ` ${line}`;
    } else {
      group.instructions.push(line);
    }
  }

  /* ---------------- Build the JSON ---------------- */
  const label = (s: Sec) => s[0].toUpperCase() + s.slice(1);

  function buildGroup(s: Sec, g: RawGroup): Record<string, unknown> | null {
    const where = `${label(s)} (line ${g.line})`;
    if (g.questions.length === 0) {
      warnings.push(`${where}: a "Questions …" block has no numbered questions.`);
      return null;
    }
    const instructions = g.instructions.join("\n");
    const prompt = (q: RawQuestion) => q.text.join(" ").trim();
    const missing = (q: RawQuestion) =>
      warnings.push(`${label(s)} question ${q.n} (line ${q.line}): no answer — add "= answer" or a line "Answer: …".`);

    // Multiple choice: options under the questions.
    if (g.questions.some((q) => q.options.length)) {
      return {
        type: "mcq",
        instructions,
        questions: g.questions.map((q) => {
          const keys = q.options.map((o) => o.key.toUpperCase());
          let answer = q.options.find((o) => o.correct)?.key.toUpperCase() ?? q.answer?.trim().toUpperCase() ?? "";
          if (answer && !keys.includes(answer)) {
            const byText = q.options.find((o) => o.text.toLowerCase() === q.answer?.trim().toLowerCase());
            answer = byText?.key.toUpperCase() ?? answer;
          }
          if (!answer) missing(q);
          if (q.options.length < 2) warnings.push(`${label(s)} question ${q.n}: needs at least two options (A., B., …).`);
          return { n: q.n, prompt: prompt(q), options: q.options.map((o) => o.text), answer };
        }),
      };
    }

    // Matching: an option list before the questions.
    if (g.options.length) {
      const keys = new Map(g.options.map((o) => [o.key.toLowerCase(), o.key]));
      return {
        type: "matching",
        instructions,
        ...(g.optionsTitle ? { optionsTitle: g.optionsTitle } : {}),
        options: g.options.map((o) => ({ key: o.key, text: o.text })),
        questions: g.questions.map((q) => {
          const a = q.answer?.trim() ?? "";
          if (!a) missing(q);
          return { n: q.n, prompt: prompt(q), answer: keys.get(a.toLowerCase()) ?? a };
        }),
      };
    }

    // TRUE/FALSE/NOT GIVEN or YES/NO/NOT GIVEN.
    const tf = g.questions.map((q) => (q.answer ? tfAnswer(q.answer) : null));
    if (g.questions.every((q, i) => tf[i] || !q.answer) && tf.some(Boolean)) {
      const yn = tf.some((a) => a === "YES" || a === "NO");
      return {
        type: yn ? "ynng" : "tfng",
        instructions,
        questions: g.questions.map((q, i) => {
          if (!tf[i]) missing(q);
          return { n: q.n, prompt: prompt(q), answer: tf[i] ?? "" };
        }),
      };
    }

    // Gap fill (default).
    return {
      type: "gap",
      instructions,
      ...(g.title ? { title: g.title } : {}),
      questions: g.questions.map((q) => {
        if (!q.answer) missing(q);
        return { n: q.n, prompt: prompt(q).replace(BLANK_RE, "___").replace(/_{4,}/g, "___"), answer: splitAnswers(q.answer ?? "") };
      }),
    };
  }

  const out: Record<string, unknown> = {};
  for (const s of SECTION_KEYS) {
    const sec = content[s];
    if (!sec) continue;

    if (s === "listening") {
      if (!lParts.length) warnings.push("Listening: no PART found.");
      sec.parts = lParts.map((p) => ({
        title: p.title,
        ...(p.audioUrl ? { audioUrl: p.audioUrl } : {}),
        groups: p.groups.map((g) => buildGroup(s, g)).filter(Boolean),
      }));
    }

    if (s === "reading") {
      if (!rPassages.length) warnings.push("Reading: no PASSAGE found.");
      sec.passages = rPassages.map((p) => {
        // Paragraphs: blank lines separate them (DOCX). PDFs often have no blank lines, so a
        // line ending a sentence also ends a paragraph there.
        const blocks: string[] = [];
        let cur: string[] = [];
        const hasBlankLines = p.text.includes("");
        for (const t of p.text) {
          if (t === "") {
            if (cur.length) blocks.push(cur.join(" "));
            cur = [];
            continue;
          }
          if (LABEL_RE.test(t) && cur.length) {
            blocks.push(cur.join(" "));
            cur = [];
          }
          cur.push(t);
          if (!hasBlankLines && /[.!?"”]$/.test(t)) {
            blocks.push(cur.join(" "));
            cur = [];
          }
        }
        if (cur.length) blocks.push(cur.join(" "));
        // "A. text", "B. text", … in order → labelled paragraphs.
        const labelled =
          blocks.length > 1 &&
          blocks.every((b, i) => LABEL_RE.exec(b)?.[1] === String.fromCharCode(65 + i));
        const paragraphs = labelled ? blocks.map((b) => LABEL_RE.exec(b)![2]) : blocks;
        if (!p.title) warnings.push(`Reading passage (line ${p.line}): no title.`);
        if (!paragraphs.length) warnings.push(`Reading passage "${p.title}" (line ${p.line}): no text.`);
        return {
          title: p.title || "Reading passage",
          ...(p.subtitle ? { subtitle: p.subtitle } : {}),
          paragraphs,
          labelled,
          groups: p.groups.map((g) => buildGroup(s, g)).filter(Boolean),
        };
      });
    }

    if (s === "writing") {
      if (!wTasks.length) warnings.push("Writing: no TASK found.");
      sec.tasks = wTasks.map((t, i) => {
        if (!t.prompt.length) warnings.push(`Writing task ${i + 1} (line ${t.line}): no task text.`);
        return {
          prompt: t.prompt.join("\n").trim(),
          ...(t.imageUrl ? { imageUrl: t.imageUrl } : {}),
          minWords: t.minWords || (i === 0 && wTasks.length > 1 ? 150 : 250),
        };
      });
    }

    if (s === "speaking") {
      if (!sParts.length) warnings.push("Speaking: no PART found.");
      sec.parts = sParts.map((p) => {
        if (!p.questions.length) warnings.push(`Speaking "${p.title}": no numbered questions.`);
        return {
          title: p.title,
          instructions: p.instructions.join("\n"),
          prepSeconds: p.prepSeconds,
          answerSeconds: p.answerSeconds,
          questions: p.questions.map((q) => ({ n: q.n, prompt: q.prompt.join("\n") })),
        };
      });
    }
    out[s] = sec;
  }

  if (!Object.keys(out).length) {
    warnings.push("No sections found. Start each section with a heading line: LISTENING, READING, WRITING or SPEAKING.");
  }
  return { content: out, warnings, ...(title ? { title } : {}) };
}

/* ------------------------------------------------------------------ */
/* Test → template text (for the downloadable sample and round trips). */
/* ------------------------------------------------------------------ */

type AnyGroup = {
  type: string;
  instructions?: string;
  title?: string;
  optionsTitle?: string;
  options?: { key: string; text: string }[];
  questions: { n: number; prompt: string; options?: string[]; answer: string | string[] }[];
};

/** Write a test in the template format, so a teacher can see a complete, working example. */
export function testToTemplate(content: Record<string, unknown>): string {
  const out: string[] = [];
  const range = (g: AnyGroup) => {
    const ns = g.questions.map((q) => q.n);
    const [a, b] = [Math.min(...ns), Math.max(...ns)];
    return a === b ? `Question ${a}` : `Questions ${a}-${b}`;
  };
  const groupLines = (g: AnyGroup) => {
    out.push(range(g));
    if (g.instructions) out.push(...g.instructions.split("\n"));
    if (g.title) out.push(`Title: ${g.title}`);
    if (g.optionsTitle) out.push(`Options title: ${g.optionsTitle}`);
    if (g.type === "matching") for (const o of g.options ?? []) out.push(`${o.key}. ${o.text}`);
    for (const q of g.questions) {
      if (g.type === "mcq") {
        out.push(`${q.n}. ${q.prompt}`);
        (q.options ?? []).forEach((o, i) => {
          const key = String.fromCharCode(65 + i);
          out.push(`${key}. ${o}${key === q.answer ? " *" : ""}`);
        });
      } else {
        const ans = Array.isArray(q.answer) ? q.answer.join(" / ") : q.answer;
        out.push(`${q.n}. ${q.prompt} = ${ans}`);
      }
    }
  };

  const l = content.listening as
    | { durationMinutes: number; classroomMode?: boolean; audioUrl?: string; parts: { title: string; audioUrl?: string; groups: AnyGroup[] }[] }
    | undefined;
  if (l) {
    out.push(`LISTENING (${l.durationMinutes} minutes)`);
    if (l.classroomMode) out.push("Classroom: yes");
    if (l.audioUrl) out.push(`Audio: ${l.audioUrl}`);
    l.parts.forEach((p, i) => {
      out.push("", `PART ${i + 1}: ${p.title}`);
      if (p.audioUrl) out.push(`Audio: ${p.audioUrl}`);
      p.groups.forEach(groupLines);
    });
    out.push("");
  }

  const r = content.reading as
    | {
        durationMinutes: number;
        passages: { title: string; subtitle?: string; paragraphs: string[]; labelled: boolean; groups: AnyGroup[] }[];
      }
    | undefined;
  if (r) {
    out.push(`READING (${r.durationMinutes} minutes)`);
    r.passages.forEach((p, i) => {
      out.push("", `PASSAGE ${i + 1}: ${p.title}`);
      if (p.subtitle) out.push(`Subtitle: ${p.subtitle}`);
      out.push("");
      p.paragraphs.forEach((para, j) => out.push(p.labelled ? `${String.fromCharCode(65 + j)}. ${para}` : para, ""));
      p.groups.forEach(groupLines);
    });
    out.push("");
  }

  const w = content.writing as
    | { durationMinutes: number; tasks: { prompt: string; imageUrl?: string; minWords: number }[] }
    | undefined;
  if (w) {
    out.push(`WRITING (${w.durationMinutes} minutes)`);
    w.tasks.forEach((t, i) => {
      out.push("", `TASK ${i + 1}`, `Min words: ${t.minWords}`);
      if (t.imageUrl) out.push(`Image: ${t.imageUrl}`);
      out.push(...t.prompt.split("\n"));
    });
    out.push("");
  }

  const s = content.speaking as
    | {
        durationMinutes: number;
        parts: { title: string; instructions?: string; prepSeconds: number; answerSeconds: number; questions: { n: number; prompt: string }[] }[];
      }
    | undefined;
  if (s) {
    out.push(`SPEAKING (${s.durationMinutes} minutes)`);
    s.parts.forEach((p, i) => {
      out.push("", `PART ${i + 1}: ${p.title}`);
      if (p.prepSeconds) out.push(`Preparation: ${p.prepSeconds}`);
      out.push(`Answer time: ${p.answerSeconds}`);
      if (p.instructions) out.push(...p.instructions.split("\n"));
      for (const q of p.questions) {
        const [first, ...rest] = q.prompt.split("\n");
        out.push(`${q.n}. ${first}`, ...rest);
      }
    });
  }
  return out.join("\n").trim() + "\n";
}
