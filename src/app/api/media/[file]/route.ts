import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { MEDIA_TYPES, SAFE_NAME, UPLOAD_DIR } from "@/lib/media";
import { serveFile } from "@/lib/serve-file";

/**
 * Serves uploaded media to signed-in users, with HTTP Range support
 * so browsers can stream audio and resume from a saved position.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/media/[file]">) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });

  const { file } = await params;
  const match = SAFE_NAME.exec(file);
  if (!match) return new Response("Not found", { status: 404 });

  const type = MEDIA_TYPES[match[1]] ?? "application/octet-stream";
  const headers: Record<string, string> = { "Content-Type": type, "Cache-Control": "private, max-age=3600" };
  // SVGs can carry scripts: never let them run in our origin.
  if (type === "image/svg+xml") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'";

  return serveFile(request, path.join(UPLOAD_DIR, file), headers);
}
