import { z } from "zod";
import { LIMITS } from "./limits";

/**
 * Checks what the browser sends to the server. Anything that doesn't fit
 * these rules is rejected before it reaches Claude.
 */
export const DocumentInput = z.object({
  id: z.string().regex(/^D\d{1,3}$/),
  name: z.string().trim().min(1).max(LIMITS.maxNameChars),
  fileName: z.string().max(200),
  text: z.string().trim().min(1).max(LIMITS.maxDocumentChars),
  origin: z.enum(["sample", "pasted", "uploaded"]),
});

export const AnalyzeInput = z
  .object({
    task: z.enum(["summary", "review", "letter"]),
    documents: z.array(DocumentInput).min(1).max(LIMITS.maxDocuments),
  })
  .refine((v) => v.documents.reduce((n, d) => n + d.text.length, 0) <= LIMITS.maxTotalChars, {
    message: "The case file is too long.",
  })
  .refine((v) => new Set(v.documents.map((d) => d.id)).size === v.documents.length, {
    message: "Document ids must be unique.",
  });

/** Biggest request body we accept, in bytes (text plus JSON overhead). */
export const MAX_BODY_BYTES = LIMITS.maxTotalChars * 4 + 20_000;

/** Reads a JSON body, refusing anything too large. */
export async function readJson(req: Request): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new Error("too-large");
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new Error("too-large");
  return JSON.parse(text);
}
