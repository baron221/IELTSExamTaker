import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { parseGeneralTemplate } from "@/lib/import/general";
import { parseTestTemplate } from "@/lib/import/template";

const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

/** Pull the plain text out of a Word document, a PDF or a .txt file. */
async function extractText(file: File): Promise<string> {
  const ext = path.extname(file.name).toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }
  if (ext === ".pdf") {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await pdfText(pdf, { mergePages: true });
    return text;
  }
  if (ext === ".txt") return buffer.toString("utf8");
  throw new Error(ext === ".doc" ? "Old .doc files are not supported — save as .docx in Word first." : "Upload a .docx, .pdf or .txt file.");
}

/**
 * Staff upload a test written with the template; the response is the test
 * content (JSON) plus warnings. Nothing is saved — the editor shows it for review.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "student") return Response.json({ error: "Only staff can import tests." }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_IMPORT_BYTES) return Response.json({ error: "File is larger than 20 MB." }, { status: 413 });

  let text: string;
  try {
    text = await extractText(file);
  } catch (e) {
    const message = (e as Error).message;
    const known = /not supported|Upload a/.test(message);
    return Response.json({ error: known ? message : "Could not read this file. Is it a valid Word or PDF document?" }, { status: 415 });
  }
  if (!text.trim()) {
    return Response.json(
      { error: "No text found in the file. Scanned PDFs (pictures of pages) cannot be read — use the Word file instead." },
      { status: 422 },
    );
  }

  // The exam type chosen in the editor decides how the document is read.
  const general = form?.get("format") === "general";
  return Response.json(general ? parseGeneralTemplate(text) : parseTestTemplate(text));
}
