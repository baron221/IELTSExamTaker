# IELTS Exam Centre

Computer-delivered IELTS mock tests for a learning centre. Students take timed
Listening, Reading and Writing sections in an interface modelled on the real
computer-delivered test. Listening and Reading are marked automatically;
teachers grade Writing (four criteria) and enter a Speaking band.

## Quick start

```bash
npm install
npm run setup      # creates data/ielts.db and seeds demo users + a sample test
npm run dev        # http://localhost:3000
```

Create `.env.local` with a random `AUTH_SECRET` (at least 32 characters) before
running in production:

```
AUTH_SECRET=<random 64-char hex>
DATABASE_URL=file:./data/ielts.db
```

Demo accounts (created by `npm run db:seed`):

| Role    | Email               | Password   |
| ------- | ------------------- | ---------- |
| Admin   | admin@ielts.local   | admin123   |
| Teacher | teacher@ielts.local | teacher123 |
| Student | student@ielts.local | student123 |

Change or delete these accounts before real use.

## How it works

- **Exam flow:** sections run Listening → Reading → Writing. Each starts with an
  instructions screen; the clock starts when the candidate presses Start and is
  enforced on the server, so closing the tab does not stop it. Answers autosave.
- **Exam interface:** split-screen reading with a draggable divider, text
  highlighting, "review" marks, a question navigator, text size and colour
  settings (black on white, white on black, yellow on black), and audio that plays
  once with no pause or seek.
- **Scoring:** raw scores convert to bands using the standard Listening and
  Academic Reading tables; tests with fewer than 40 questions are scaled.
  Writing = (Task 1 + 2 × Task 2) / 3, overall = average of four skills rounded
  to the nearest half band.
- **Answer keys never reach the browser.** Only the current section's questions
  are sent, with answers stripped.

## Creating tests

Staff panel → Tests → New test. First choose the **exam type**:

| | IELTS | General English |
|---|---|---|
| Sections | Listening, Reading, Writing, Speaking | Listening, Reading, Grammar, Vocabulary, Writing |
| Result | Bands 0–9, overall band | Points per section (default 20), total e.g. 83 / 100 |
| Writing | 4 IELTS criteria per task (bands) | The test's marking criteria, e.g. 4 × 5 points |
| Word template | IELTS template | General English template (university assignment style) |

In both types the teacher ticks which sections are **taken on the computer**;
unticked sections are left out of the test and of the total.

### General English (university course tests)

Upload the test exactly as it is printed for students (e.g. *Assignment 3
Version A.docx*) after choosing **General English**. The importer
(`src/lib/import/general.ts`) understands:

- headings like `SECTION 1. LISTENING (20 points)` — points (and minutes, if given);
- tasks numbered inside a section (`1 Read the adverts…`, `2 Complete the sentences…`)
  and `Questions 6-10. …` blocks (questions numbered 1–5 inside them are renumbered);
- options on one line (`A  6 pm   B  7 pm   C  8 pm`) or one per line;
- "Underline / Circle the correct word" questions (`There's any / none …`) → two choices;
- tick boxes (`a jar □ carton □ of jam`) → two choices;
- matching lists placed after the questions (`Speaker 1 ___` … then `A …`, `B …`);
- the writing task, its word limit (`Write 70-100 words`) and marking criteria
  (`Task Achievement: ___ / 5 points`);
- an optional `ANSWER KEY` at the end (`Listening: 1 B, 2 C …`).

Exam rules, draft space and "MARKER USE ONLY" are skipped. Printed tests usually
have no answers, so the editor's **Answer key** panel lists every question:
click the right option or type the answer (several accepted answers separated by
`/`). The test can be saved once every question has an answer.

Each section's points are shared equally between its questions (10 questions ×
2 points = 20). Grammar answers that are whole sentences are compared ignoring
case, extra spaces and a final full stop. The teacher marks Writing with the
criteria on the submission page; the total appears when it is marked.

### Import from Word or PDF (IELTS)

Teachers write the test in Word and upload it. Click **Download the Word
template** in the editor: it explains the format and contains a complete example
test that imports as-is. In short:

```
A1 Midterm — Group 101          ← first line: the test's name (optional)
LISTENING (30 minutes)          ← section heading and its time
PART 1: At the library
Questions 1-4
Complete the notes. Write ONE WORD for each answer.
1. Opening day: ______ = Monday         ← "= answer" (several: = 5 / five)
5. What time does it close?
A) 6 pm
B) 7 pm *                               ← * marks the correct option
READING (60 min) … PASSAGE 1 …  WRITING … TASK 1 …  SPEAKING … PART 1 …
```

Question types are worked out automatically: options under a question → multiple
choice; an option list before the questions → matching; TRUE/FALSE/NOT GIVEN or
YES/NO/NOT GIVEN answers → those types; everything else → gap fill. Problems are
listed with their line number so the teacher can fix the document and upload it
again. `.docx` gives the best result; text PDFs work too, scanned PDFs and old
`.doc` files do not. Parsing happens on the server with no AI or internet access
(`src/lib/import/template.ts`, endpoint `POST /api/import`). After changing the
parser, rebuild the template with `npm run make:template`.

### Exam time

Under **Time for each section** the teacher sets the minutes for every section
in the test (filled in from the headings when a file is imported). Each
student's timer for a section starts when they open it and uses that time.

### Advanced: JSON

Under **Advanced: edit the test as JSON** the test can be edited directly; it is
validated live (see `src/lib/test-schema.ts`). Upload audio and images in the
editor's sidebar and paste the returned URL into `audioUrl` / `imageUrl`.
Supported question types: `mcq`, `tfng`, `ynng`, `gap`, `matching`.

### Classroom listening

For exams where all students sit in one room, tick **Classroom listening** in
the test editor (or set `listening.classroomMode: true`). Students' computers
then play no audio and show only the questions. The teacher plays the recording
through the room speakers from the **Classroom audio** player in the editor
sidebar. A listening section with no `audioUrl` at all works the same way, so
the teacher can also play the recording from a CD or USB stick.

Suggested order in the room: students press **Start Listening** → the teacher
starts the recording → students answer while listening.

### Writing and Speaking on the computer

In the test editor, **Writing on computer** and **Speaking on computer** decide
whether those sections are part of the test. Unticked, the section is left out
completely: students never see it, teachers don't grade it, and the overall band
is the average of the skills that *are* in the test (e.g. Listening + Reading).
A test with neither is scored automatically and shows as graded at once.

Speaking on the computer: each question has optional preparation time
(`prepSeconds`) and a time limit (`answerSeconds`). Students record their answer
with a microphone (they can listen back and record again until the section
ends); a teacher plays the recordings on the submission page and gives the
Speaking band. Recordings are stored privately in `data/recordings/` and removed
when the submission, test or student is deleted.

**Microphones need a secure page.** Browsers only allow the microphone on
`https://` or `http://localhost`. If students open the site by the server's IP
address over plain HTTP (e.g. `http://192.168.1.10:3000`), put it behind HTTPS
(for example a reverse proxy with a certificate), or in Chrome on each student
computer add the address at `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.

## Project layout

```
src/app/exam/          exam page + server actions (start, autosave, finish)
src/app/student/       student dashboard and results
src/app/admin/         staff panel: tests, submissions/grading, users
src/app/api/           media upload and range-aware media serving
src/components/exam/   exam UI (shell, questions, reading passage, audio)
src/lib/               auth, scoring, test schema, attempt logic
src/db/                Drizzle schema (SQLite via libSQL)
scripts/seed.ts        demo data
```

Uploaded files and the database live in `data/` (git-ignored). Back it up.
