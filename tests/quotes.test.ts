import { describe, expect, it } from "vitest";
import { checkSource, findQuote } from "@/lib/quotes";
import { SAMPLE_DOCUMENTS } from "@/lib/sample-case";

const notes = SAMPLE_DOCUMENTS[0].text; // D1, client meeting notes

describe("quote checking", () => {
  it("finds an exact quote and returns its position", () => {
    const quote = "Dana does not know the balance.";
    const r = findQuote(notes, quote);
    expect(r.found).toBe(true);
    if (r.found) expect(notes.slice(r.start, r.end)).toBe(quote);
  });

  it("ignores case, extra spaces, line breaks and curly quote marks", () => {
    expect(findQuote(notes, "DANA   does not\nknow the balance").found).toBe(true);
    expect(findQuote("Owen's lawyer wrote", "Owen’s lawyer wrote").found).toBe(true);
    expect(findQuote("pages 3–5 attached", "pages 3-5 attached").found).toBe(true);
  });

  it("highlights the original text even when spacing differs", () => {
    const text = "Line one.\n\nThe   parties  separated on May 1.";
    const r = findQuote(text, "the parties separated on May 1");
    expect(r.found && text.slice(r.start, r.end)).toBe("The   parties  separated on May 1");
  });

  it("fails when a number or word is changed", () => {
    expect(findQuote(notes, "separated on September 21, 2026")).toEqual({ found: false, reason: "not-found" });
    expect(findQuote(notes, "Dana knows the balance.")).toEqual({ found: false, reason: "not-found" });
  });

  it("fails when words are skipped with an ellipsis", () => {
    expect(findQuote(notes, "Met with Dana Carter ... September 12, 2026").found).toBe(false);
  });

  it("rejects quotes too short to mean anything", () => {
    expect(findQuote(notes, "Dana")).toEqual({ found: false, reason: "too-short" });
    expect(findQuote(notes, "   ")).toEqual({ found: false, reason: "too-short" });
  });

  it("fails when the quote is real but in a different document", () => {
    // This sentence is in D3 (the agreement), not D1.
    const r = checkSource(SAMPLE_DOCUMENTS, { docId: "D1", quote: "The parties separated on September 21, 2026" });
    expect(r).toEqual({ found: false, reason: "not-found" });
    expect(checkSource(SAMPLE_DOCUMENTS, { docId: "D3", quote: "The parties separated on September 21, 2026" }).found).toBe(true);
  });

  it("fails when the document is not in the case file", () => {
    expect(checkSource(SAMPLE_DOCUMENTS, { docId: "D9", quote: "Dana does not know the balance." })).toEqual({
      found: false,
      reason: "missing-document",
    });
  });
});
