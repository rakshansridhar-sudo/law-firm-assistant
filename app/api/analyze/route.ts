import { describeAiError, liveAvailable, runPaperworkTask } from "@/lib/ai";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { AnalyzeInput, readJson } from "@/lib/validate";

// Claude can take a while on a long case file.
export const maxDuration = 120;

// POST /api/analyze: runs one paperwork task (summary, review or letter) with live AI.
// Document text is sent to Claude but never logged or stored here.
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "analyze"), 6, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  if (!liveAvailable()) {
    return Response.json({ error: "Live AI is off because no API key is set. Use the prepared example." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await readJson(req);
  } catch (e) {
    const tooLarge = e instanceof Error && e.message === "too-large";
    return Response.json({ error: tooLarge ? "The case file is too large." : "Bad request." }, { status: tooLarge ? 413 : 400 });
  }
  const parsed = AnalyzeInput.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Bad request." }, { status: 400 });
  }

  try {
    const output = await runPaperworkTask(parsed.data.task, parsed.data.documents, req.signal);
    return Response.json(output);
  } catch (err) {
    const { message, status, kind } = describeAiError(err);
    // Log only the kind of failure: no document text, no AI output.
    console.warn(`analyze failed: ${kind} (${status})`);
    return Response.json({ error: message }, { status });
  }
}
