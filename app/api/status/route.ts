import { liveAvailable, modelName } from "@/lib/ai";

// GET /api/status: tells the browser whether live AI is on. Never reveals the key.
export function GET() {
  return Response.json({ live: liveAvailable(), model: liveAvailable() ? modelName() : null });
}
