import { describe, expect, it } from "vitest";
import { extractFileText } from "@/lib/extract";
import { LIMITS, allowedExtension, checkNewDocument } from "@/lib/limits";
import { AnalyzeInput } from "@/lib/validate";

const enc = (s: string) => new TextEncoder().encode(s);
const doc = (text: string, id = "D1") => ({ id, name: "Note", fileName: "n.txt", text, origin: "pasted" as const });

describe("file type limits", () => {
  it("allows only .txt, .docx and .pdf", () => {
    expect(allowedExtension("notes.TXT")).toBe(".txt");
    expect(allowedExtension("a.docx")).toBe(".docx");
    expect(allowedExtension("a.pdf")).toBe(".pdf");
    for (const bad of ["a.doc", "a.png", "a.exe", "a.pdf.exe", "noextension", "a.html"]) expect(allowedExtension(bad)).toBeNull();
  });

  it("rejects a file whose contents don't match its extension", async () => {
    expect(await extractFileText("fake.pdf", enc("not really a pdf"))).toEqual({ error: "That file doesn't look like a real PDF." });
    expect(await extractFileText("fake.docx", enc("plain text"))).toEqual({
      error: "That file doesn't look like a real Word (.docx) file.",
    });
    expect(await extractFileText("bin.txt", new Uint8Array([72, 0, 73]))).toEqual({ error: "That .txt file contains binary data." });
  });

  it("rejects files over 2 MB and empty files", async () => {
    expect(await extractFileText("big.txt", new Uint8Array(LIMITS.maxFileBytes + 1).fill(65))).toEqual({
      error: "That file is larger than 2 MB.",
    });
    expect(await extractFileText("empty.txt", new Uint8Array())).toEqual({ error: "That file is empty." });
  });

  it("reads a normal text file", async () => {
    expect(await extractFileText("n.txt", enc("Line one.\r\n\r\n\r\n\r\nLine two.  "))).toEqual({ text: "Line one.\n\nLine two." });
  });
});

describe("case file limits", () => {
  it("limits documents, length per document and total length", () => {
    const ten = Array.from({ length: LIMITS.maxDocuments }, () => ({ text: "x" }));
    expect(checkNewDocument(ten, "new")).toMatch(/up to 10 documents/);
    expect(checkNewDocument([], "x".repeat(LIMITS.maxDocumentChars + 1))).toMatch(/too long/);
    const nearlyFull = Array.from({ length: 4 }, () => ({ text: "x".repeat(25_000) }));
    expect(checkNewDocument(nearlyFull, "x".repeat(1000))).toMatch(/limit is 100,000 characters in total/);
    expect(checkNewDocument([], "  ")).toMatch(/no text/);
    expect(checkNewDocument([], "fine")).toBeNull();
  });

  it("the server rejects requests that break the limits", () => {
    expect(AnalyzeInput.safeParse({ task: "summary", documents: [doc("ok")] }).success).toBe(true);
    expect(AnalyzeInput.safeParse({ task: "hack", documents: [doc("ok")] }).success).toBe(false);
    expect(AnalyzeInput.safeParse({ task: "summary", documents: [] }).success).toBe(false);
    expect(AnalyzeInput.safeParse({ task: "summary", documents: [doc("x".repeat(30_001))] }).success).toBe(false);
    const eleven = Array.from({ length: 11 }, (_, i) => doc("ok", `D${i + 1}`));
    expect(AnalyzeInput.safeParse({ task: "summary", documents: eleven }).success).toBe(false);
    const tooMuch = Array.from({ length: 4 }, (_, i) => doc("x".repeat(26_000), `D${i + 1}`));
    expect(AnalyzeInput.safeParse({ task: "summary", documents: tooMuch }).success).toBe(false);
    expect(AnalyzeInput.safeParse({ task: "summary", documents: [doc("a"), doc("b")] }).success).toBe(false); // same id twice
  });
});

describe("rate limit", () => {
  it("allows the limit, then refuses with a wait time", async () => {
    const { rateLimit } = await import("@/lib/rate-limit");
    for (let i = 0; i < 3; i++) expect(rateLimit("test:1", 3, 60_000).ok).toBe(true);
    const blocked = rateLimit("test:1", 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(rateLimit("test:2", 3, 60_000).ok).toBe(true); // other visitors unaffected
  });
});
