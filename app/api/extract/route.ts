import { extractFileText } from "@/lib/extract";
import { LIMITS } from "@/lib/limits";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

// POST /api/extract: receives one uploaded file, returns its plain text.
// Nothing is stored. Contents are never logged.
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "extract"), 20, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  // Reject oversized uploads before reading them.
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > LIMITS.maxFileBytes + 64 * 1024) {
    return Response.json({ error: "That file is larger than 2 MB." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return Response.json({ error: "The upload could not be read." }, { status: 400 });
  }
  if (!(file instanceof File)) return Response.json({ error: "No file was received." }, { status: 400 });

  try {
    const result = await extractFileText(file.name, new Uint8Array(await file.arrayBuffer()));
    if ("error" in result) return Response.json(result, { status: 422 });
    return Response.json(result);
  } catch (err) {
    // Log only the kind of error, never the file contents.
    console.warn("extract failed:", err instanceof Error ? err.name : "unknown");
    return Response.json({ error: "That file could not be read. Try pasting the text instead." }, { status: 422 });
  }
}
