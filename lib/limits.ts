/**
 * Limits on what can be added to a case file. Checked in the browser for quick
 * feedback AND again on the server, because browser checks can be bypassed.
 */
export const LIMITS = {
  maxFileBytes: 2 * 1024 * 1024, // 2 MB per uploaded file
  maxDocuments: 10, // documents in one case file
  maxDocumentChars: 30_000, // characters of text per document
  maxTotalChars: 100_000, // characters across the whole case file
  maxNameChars: 80, // document name length
  allowedExtensions: [".txt", ".docx", ".pdf"] as const,
};

export type AllowedExtension = (typeof LIMITS.allowedExtensions)[number];

/** Returns the lower-case extension if it is allowed, otherwise null. */
export function allowedExtension(fileName: string): AllowedExtension | null {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return null;
  const ext = fileName.slice(dot).toLowerCase();
  return (LIMITS.allowedExtensions as readonly string[]).includes(ext) ? (ext as AllowedExtension) : null;
}

/**
 * Checks whether a new document can be added to the case file.
 * Returns a plain-English problem, or null if it is fine.
 */
export function checkNewDocument(
  existing: { text: string }[],
  newText: string,
): string | null {
  if (!newText.trim()) return "The document has no text.";
  if (existing.length >= LIMITS.maxDocuments) return `A case file can hold up to ${LIMITS.maxDocuments} documents.`;
  if (newText.length > LIMITS.maxDocumentChars)
    return `That document is too long (${newText.length.toLocaleString()} characters). The limit is ${LIMITS.maxDocumentChars.toLocaleString()}.`;
  const total = existing.reduce((sum, d) => sum + d.text.length, 0) + newText.length;
  if (total > LIMITS.maxTotalChars)
    return `The case file would be too long. The limit is ${LIMITS.maxTotalChars.toLocaleString()} characters in total.`;
  return null;
}

/** Tidies extracted text: normal line endings, no runs of 3+ blank lines, trimmed. */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
