"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { attempts, type SectionKey, SECTIONS, tests } from "@/db/schema";
import {
  advanceSection,
  availableSections,
  loadAttemptWithTest,
  mergeAnswers,
  syncExpiredSections,
} from "@/lib/attempts";
import { requireUser } from "@/lib/auth";

/** Load an attempt that belongs to the signed-in user. */
async function ownAttempt(attemptId: number) {
  const user = await requireUser();
  const row = await loadAttemptWithTest(attemptId);
  if (!row || row.attempt.userId !== user.id) throw new Error("Attempt not found");
  return row;
}

function isSection(value: unknown): value is SectionKey {
  return typeof value === "string" && (SECTIONS as readonly string[]).includes(value);
}

/** Start a new attempt, or resume the one already in progress for this test. */
export async function startAttempt(formData: FormData) {
  const user = await requireUser();
  const testId = Number(formData.get("testId"));
  const [test] = await db.select().from(tests).where(eq(tests.id, testId)).limit(1);
  if (!test || (!test.published && user.role === "student")) throw new Error("Test not available");

  const [existing] = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(eq(attempts.testId, testId), eq(attempts.userId, user.id), eq(attempts.status, "in_progress")))
    .limit(1);
  if (existing) redirect(`/exam/${existing.id}`);

  const [created] = await db
    .insert(attempts)
    .values({ testId, userId: user.id, currentSection: availableSections(test.content)[0] })
    .returning({ id: attempts.id });
  redirect(`/exam/${created.id}`);
}

/** The candidate pressed "Start" on a section's instruction screen: the clock starts now. */
export async function beginSection(attemptId: number, section: SectionKey) {
  const { attempt } = await ownAttempt(attemptId);
  if (attempt.status === "in_progress" && attempt.currentSection === section && !attempt.sectionStartedAt) {
    await db
      .update(attempts)
      .set({ sectionStartedAt: new Date() })
      .where(and(eq(attempts.id, attemptId), eq(attempts.currentSection, section)));
  }
  refresh();
}

/** Autosave. Returns ok:false once the section has closed so the client can reload. */
export async function saveAnswers(attemptId: number, section: SectionKey, answers: Record<string, string>) {
  if (!isSection(section)) return { ok: false };
  const { attempt, test } = await ownAttempt(attemptId);
  const { ok } = await mergeAnswers(attempt, test.content, section, answers);
  return { ok, savedAt: Date.now() };
}

/** Finish the current section (button or timer) and move on. */
export async function finishSection(attemptId: number, section: SectionKey, answers: Record<string, string>) {
  if (!isSection(section)) return;
  const row = await ownAttempt(attemptId);
  const { attempt: saved } = await mergeAnswers(row.attempt, row.test.content, section, answers);

  let attempt = saved;
  if (attempt.status === "in_progress" && attempt.currentSection === section) {
    attempt = await advanceSection(attempt, row.test.content);
  }
  attempt = await syncExpiredSections(attempt, row.test.content);

  if (attempt.status !== "in_progress") redirect(`/student/results/${attemptId}`);
  refresh();
}
