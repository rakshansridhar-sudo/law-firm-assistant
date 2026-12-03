/**
 * THE ONLY PLACE THE APP TALKS TO CLAUDE.
 *
 * Runs on the server only: it reads ANTHROPIC_API_KEY from the server's
 * environment, which is never sent to the browser. Uses Anthropic's official
 * SDK with "structured output": Claude must answer in the exact shape of the
 * Zod schema below, and the SDK checks the answer against it.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { PAPERWORK_RULES, TASKS, buildUserMessage } from "./prompts";
import type { CaseDocument, TaskId } from "./types";

export const DEFAULT_MODEL = "claude-opus-5-5";

/** Live AI is on when a key is set and demo mode isn't forced. */
export function liveAvailable(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY) && process.env.DEMO_MODE !== "true";
}

export function modelName(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Models that support Anthropic's automatic fallback: if the model declines a
 * request, the API retries it on another model inside the same call.
 */
const FALLBACK_MODELS = ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"];

let client: Anthropic | null = null;
export function getClient(): Anthropic {
  // Reads ANTHROPIC_API_KEY from the environment. Retries brief errors twice.
  client ??= new Anthropic({ timeout: 120_000 });
  return client;
}

/** The answer shape Claude must follow for a paperwork task. */
function schemaFor(task: TaskId) {
  const source = z.object({
    doc_id: z.string().describe('Document id, e.g. "D1"'),
    quote: z.string().describe("Words copied exactly from that document"),
  });
  const item = z.object({
    section: z.enum(TASKS[task].sections),
    title: z.string(),
    text: z.string(),
    sources: z.array(source),
  });
  return z.object({ items: z.array(item), not_in_file: z.array(z.string()) });
}

export type RawItem = { section: string; title: string; text: string; sources: { docId: string; quote: string }[] };
export type AnalysisOutput = { items: RawItem[]; notInFile: string[]; model: string };

/** A problem we can explain to staff in plain English. */
export class AiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Sends the case file to Claude for one task and returns the parsed answer. */
export async function runPaperworkTask(
  task: TaskId,
  docs: CaseDocument[],
  signal?: AbortSignal,
): Promise<AnalysisOutput> {
  const model = modelName();
  const useFallback = FALLBACK_MODELS.includes(model);

  const response = await getClient().beta.messages.parse(
    {
      model,
      max_tokens: 16_000,
      system: PAPERWORK_RULES,
      messages: [{ role: "user", content: buildUserMessage(task, docs) }],
      output_config: { effort: "high", format: betaZodOutputFormat(schemaFor(task)) },
      ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    },
    { signal },
  );

  if (response.stop_reason === "refusal") throw new AiError("Claude declined this request.", 422);
  if (response.stop_reason === "max_tokens") throw new AiError("Claude's answer was too long and got cut off.", 502);
  const out = response.parsed_output;
  if (!out) throw new AiError("Claude's answer wasn't in the expected format. Try again.", 502);

  return {
    model: response.model,
    // Keep sizes sensible no matter what comes back.
    items: out.items.slice(0, 30).map((i) => ({
      section: i.section,
      title: i.title.slice(0, 200),
      text: i.text.slice(0, 8000),
      sources: i.sources.slice(0, 10).map((s) => ({ docId: s.doc_id.slice(0, 10), quote: s.quote.slice(0, 1000) })),
    })),
    notInFile: out.not_in_file.slice(0, 15).map((n) => n.slice(0, 300)),
  };
}

/** Turns any error into a safe, plain-English message and HTTP status. Never includes document text. */
export function describeAiError(err: unknown): { message: string; status: number; kind: string } {
  if (err instanceof AiError) return { message: err.message, status: err.status, kind: "AiError" };
  if (err instanceof Anthropic.AuthenticationError)
    return { message: "The server's Anthropic API key was rejected. Check ANTHROPIC_API_KEY.", status: 500, kind: "auth" };
  if (err instanceof Anthropic.PermissionDeniedError)
    return { message: "The API key isn't allowed to use this model.", status: 500, kind: "permission" };
  if (err instanceof Anthropic.NotFoundError)
    return { message: `The model "${modelName()}" wasn't found. Check ANTHROPIC_MODEL.`, status: 500, kind: "not_found" };
  if (err instanceof Anthropic.RateLimitError)
    return { message: "Claude is busy or the usage limit was reached. Try again in a minute.", status: 429, kind: "rate_limit" };
  if (err instanceof Anthropic.BadRequestError)
    return { message: "Claude couldn't accept this request.", status: 502, kind: "bad_request" };
  if (err instanceof Anthropic.APIConnectionTimeoutError)
    return { message: "Claude took too long to answer. Try again.", status: 504, kind: "timeout" };
  if (err instanceof Anthropic.APIConnectionError)
    return { message: "The server couldn't reach Claude. Check the network.", status: 502, kind: "connection" };
  if (err instanceof Anthropic.APIUserAbortError) return { message: "Stopped.", status: 499, kind: "aborted" };
  if (err instanceof Anthropic.APIError) return { message: "Claude had a problem. Try again.", status: 502, kind: "api" };
  return { message: "Something went wrong on the server.", status: 500, kind: "unknown" };
}
