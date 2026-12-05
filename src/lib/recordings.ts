import "server-only";
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";

/** Students' speaking recordings. Private: served only to the student and to staff. */
export const RECORDINGS_DIR = path.join(process.cwd(), "data", "recordings");

/** A 10-minute Opus recording is about 5 MB; this leaves room for other codecs. */
export const MAX_RECORDING_BYTES = 25 * 1024 * 1024;

export const RECORDING_TYPES: Record<string, string> = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp4: "audio/mp4",
};

/** "a12-q3-0123456789ab.webm" = attempt 12, speaking question 3. Anything else is rejected. */
export const RECORDING_NAME = /^a(\d+)-q(\d{1,3})-[a-f0-9]{12}\.(webm|ogg|mp4)$/;

/** File extension for what the browser's MediaRecorder produced (Chrome: webm, Firefox: ogg, Safari: mp4). */
export function extensionFor(mime: string): string | null {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "audio/webm" || base === "video/webm") return "webm";
  if (base === "audio/ogg") return "ogg";
  if (base === "audio/mp4" || base === "video/mp4" || base === "audio/x-m4a") return "mp4";
  return null;
}

/** Delete every recording that belongs to the given attempts (after they are deleted). */
export async function removeRecordings(attemptIds: number[]): Promise<void> {
  if (attemptIds.length === 0) return;
  const ids = new Set(attemptIds);
  const files = await readdir(RECORDINGS_DIR).catch(() => [] as string[]);
  await Promise.all(
    files.map((f) => {
      const m = RECORDING_NAME.exec(f);
      return m && ids.has(Number(m[1])) ? unlink(path.join(RECORDINGS_DIR, f)).catch(() => {}) : null;
    }),
  );
}
