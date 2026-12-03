import { describe, expect, it } from "vitest";
import { preparedResult } from "@/lib/prepared";
import { applyAction, copyText, exportText, lockStatus } from "@/lib/review";
import { SAMPLE_DOCUMENTS } from "@/lib/sample-case";
import type { TaskResult } from "@/lib/types";

const docs = SAMPLE_DOCUMENTS;
const fresh = () => preparedResult("summary", docs)!;

/** Applies the same action to every item. */
function decideAll(r: TaskResult, type: "approve" | "reject"): TaskResult {
  for (const item of r.items) r = applyAction(r, item.id, { type }, docs).result;
  return r;
}

describe("prepared results", () => {
  it.each(["summary", "review", "letter"] as const)("every %s quote passes the quote check", async (task) => {
    const { checkSource } = await import("@/lib/quotes");
    const r = preparedResult(task, docs)!;
    expect(r.items.length).toBeGreaterThan(0);
    for (const item of r.items) for (const s of item.sources) expect(checkSource(docs, s).found, s.quote).toBe(true);
  });

  it("the letter is signed with the firm name from the config file", async () => {
    const { firm } = await import("@/firm.config");
    expect(preparedResult("letter", docs)!.items[0].text).toContain(firm.name);
  });

  it("are only offered for the unchanged sample case", () => {
    expect(preparedResult("summary", docs.slice(1))).toBeNull();
    const changed = docs.map((d) => (d.id === "D1" ? { ...d, text: d.text + " Extra." } : d));
    expect(preparedResult("summary", changed)).toBeNull();
  });
});

describe("review lock", () => {
  it("starts locked with every item pending", () => {
    const r = fresh();
    expect(r.items.every((i) => i.status === "pending")).toBe(true);
    expect(lockStatus(r.items).locked).toBe(true);
  });

  it("stays locked while even one item is pending", () => {
    let r = fresh();
    for (const item of r.items.slice(0, -1)) r = applyAction(r, item.id, { type: "approve" }, docs).result;
    const lock = lockStatus(r.items);
    expect(lock.locked).toBe(true);
    expect(lock.reason).toContain("1 of");
    expect(() => exportText(r, docs, [])).toThrow();
  });

  it("unlocks when every item is approved or rejected", () => {
    let r = fresh();
    r = applyAction(r, r.items[0].id, { type: "reject" }, docs).result;
    for (const item of r.items.slice(1)) r = applyAction(r, item.id, { type: "approve" }, docs).result;
    expect(lockStatus(r.items).locked).toBe(false);
  });

  it("stays locked if everything was rejected (nothing to copy)", () => {
    expect(lockStatus(decideAll(fresh(), "reject").items).locked).toBe(true);
  });

  it("locks again after an undo", () => {
    let r = decideAll(fresh(), "approve");
    expect(lockStatus(r.items).locked).toBe(false);
    r = applyAction(r, r.items[2].id, { type: "undo" }, docs).result;
    expect(r.items[2].status).toBe("pending");
    expect(lockStatus(r.items).locked).toBe(true);
  });

  it("won't decide an item twice without undo", () => {
    const r = applyAction(fresh(), "summary-1", { type: "approve" }, docs).result;
    expect(() => applyAction(r, "summary-1", { type: "reject" }, docs)).toThrow();
  });
});

describe("editing, copy and export", () => {
  it("an edit approves the item and keeps the AI version for comparison", () => {
    const out = applyAction(fresh(), "summary-2", { type: "edit", text: "First meeting with Dana (in person)." }, docs);
    const item = out.result.items[1];
    expect(item.status).toBe("approved");
    expect(item.edited).toBe(true);
    expect(item.aiText).toBe("First meeting with Dana.");
    expect(out.entry.action).toBe("Edited and approved");
  });

  it("copies only approved items", () => {
    let r = fresh();
    r = applyAction(r, "summary-1", { type: "reject" }, docs).result;
    for (const item of r.items.slice(1)) r = applyAction(r, item.id, { type: "approve" }, docs).result;
    expect(copyText(r)).not.toContain("September 12, 2026");
    expect(copyText(r)).toContain("November 3, 2026");
  });

  it("export includes sources, the demo label and the review log", () => {
    let r = fresh();
    const log = [];
    for (const item of r.items) {
      const out = applyAction(r, item.id, { type: "approve" }, docs, new Date("2026-12-03T10:00:00Z"));
      r = out.result;
      log.push(out.entry);
    }
    const text = exportText(r, docs, log);
    expect(text).toContain("DEMO ONLY");
    expect(text).toContain("Prepared example");
    expect(text).toContain('Source: D1 Client meeting notes: "Met with Dana Carter on November 3, 2026."');
    expect(text).toContain("2026-12-03T10:00:00.000Z  Approved: November 3, 2026");
  });

  it("logs when a person approves an item whose quote failed", () => {
    const r = fresh();
    r.items[0] = { ...r.items[0], sources: [{ docId: "D1", quote: "This sentence is not in the notes at all." }] };
    const out = applyAction(r, r.items[0].id, { type: "approve" }, docs);
    expect(out.entry.action).toContain("source not verified");
  });
});
