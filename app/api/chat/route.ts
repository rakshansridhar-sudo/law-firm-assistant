import { describeAiError, liveAvailable } from "@/lib/ai";
import { liveChatReply } from "@/lib/chat/live";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { ChatInput, readJson } from "@/lib/validate";
import { firm } from "@/firm.config";

// POST /api/chat: one live AI chat turn. Chat text is never logged or stored.
export async function POST(req: Request) {
  const limit = rateLimit(clientKey(req, "chat"), 20, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
  if (!liveAvailable()) return Response.json({ error: "Live AI is off." }, { status: 503 });

  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const parsed = ChatInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Bad request." }, { status: 400 });

  try {
    return Response.json(await liveChatReply(parsed.data.messages, parsed.data.state));
  } catch (err) {
    const { status, kind } = describeAiError(err);
    console.warn(`chat failed: ${kind} (${status})`);
    // The visitor always gets a safe way to reach a person.
    return Response.json(
      { error: `Sorry, I'm having trouble right now. Please call the office at ${firm.phone}, ${firm.hours}. If you are in danger, call 911.` },
      { status },
    );
  }
}
