import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, MEDIA_TYPES, UPLOAD_DIR } from "@/lib/media";

/** Staff upload test audio/images. Files are served back by /api/media/[file]. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "student") {
    return Response.json({ error: "Only staff can upload files." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "File is larger than 100 MB." }, { status: 413 });

  const ext = path.extname(file.name).slice(1).toLowerCase();
  if (!MEDIA_TYPES[ext]) return Response.json({ error: `.${ext || "?"} files are not allowed.` }, { status: 415 });

  const base =
    path
      .basename(file.name, path.extname(file.name))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "file";
  const name = `${randomBytes(6).toString("hex")}-${base}.${ext}`;

  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));

  return Response.json({ url: `/api/media/${name}` });
}
