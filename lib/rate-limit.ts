/**
 * A very small rate limiter: each visitor (by IP address) may make `limit`
 * requests per `windowMs` to a given route.
 *
 * Known limit: counts live in this server process's memory, so they reset on
 * restart and are not shared if the app runs on several servers at once.
 */
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    const retryAfterSec = Math.ceil((windowMs - (now - recent[0])) / 1000);
    return { ok: false, retryAfterSec };
  }
  recent.push(now);
  hits.set(key, recent);
  // Keep the map from growing forever.
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(k);
  }
  return { ok: true, retryAfterSec: 0 };
}

/** Best guess at the visitor's IP address, used only as a rate-limit key. */
export function clientKey(req: Request, route: string): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "local";
  return `${route}:${ip}`;
}

/** A standard "slow down" response. */
export function tooManyRequests(retryAfterSec: number): Response {
  return Response.json(
    { error: `Too many requests. Please wait ${retryAfterSec} seconds and try again.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}
