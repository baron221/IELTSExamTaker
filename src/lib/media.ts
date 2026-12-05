import "server-only";
import path from "node:path";

export const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export const MEDIA_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

/** Stored names look like "a1b2c3d4e5f6-my-audio.mp3". Anything else is rejected. */
export const SAFE_NAME = /^[a-f0-9]{12}-[a-z0-9-]{1,60}\.([a-z0-9]{2,4})$/;
