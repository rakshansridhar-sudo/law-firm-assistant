import type { CaseDocument, Source } from "./types";

/**
 * QUOTE CHECKING
 *
 * The AI must back every claim with an exact quote from a document. We never
 * trust that the quote is real: this code looks for it in the document text.
 *
 * Small differences that don't change meaning are ignored: capital letters,
 * extra spaces or line breaks, curly vs straight quote marks, and dash styles.
 * Anything else (a changed word, a changed number, "..." to skip words) fails.
 */

/** Quotes shorter than this (after tidying) are too vague to count. */
export const MIN_QUOTE_CHARS = 10;

export type QuoteCheck =
  | { found: true; start: number; end: number }
  | { found: false; reason: "missing-document" | "too-short" | "not-found" };

/**
 * Tidies text for comparison and remembers, for every tidied character,
 * where it came from in the original. That lets us highlight the exact
 * original passage after a match.
 */
export function normalizeWithMap(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let lastWasSpace = true; // drops leading spaces
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/\s/.test(ch)) {
      if (lastWasSpace) continue;
      ch = " ";
      lastWasSpace = true;
    } else {
      lastWasSpace = false;
      ch = ch
        .toLowerCase()
        .replace(/[‘’‚‛′]/, "'")
        .replace(/[“”„‟″]/, '"')
        .replace(/[‐‑‒–—―−]/, "-");
    }
    norm += ch;
    map.push(i);
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

export function normalize(text: string): string {
  return normalizeWithMap(text).norm;
}

/** Looks for `quote` inside `text`. Returns where it is in the original text. */
export function findQuote(text: string, quote: string): QuoteCheck {
  const q = normalize(quote);
  if (q.length < MIN_QUOTE_CHARS) return { found: false, reason: "too-short" };
  const { norm, map } = normalizeWithMap(text);
  const at = norm.indexOf(q);
  if (at === -1) return { found: false, reason: "not-found" };
  return { found: true, start: map[at], end: map[at + q.length - 1] + 1 };
}

/** Checks one source (document id + quote) against the current case file. */
export function checkSource(docs: CaseDocument[], source: Source): QuoteCheck {
  const doc = docs.find((d) => d.id === source.docId);
  if (!doc) return { found: false, reason: "missing-document" };
  return findQuote(doc.text, source.quote);
}

/** Plain-English explanation of a failed check, for the screen. */
export function describeFailure(reason: "missing-document" | "too-short" | "not-found"): string {
  switch (reason) {
    case "missing-document":
      return "That document isn't in the case file.";
    case "too-short":
      return "The quote is too short to check.";
    case "not-found":
      return "These exact words aren't in that document.";
  }
}
