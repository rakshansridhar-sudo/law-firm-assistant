import { describe, expect, it } from "vitest";
import { formatReport, scoreTask } from "../eval/score";
import { preparedResult } from "@/lib/prepared";
import { SAMPLE_DOCUMENTS } from "@/lib/sample-case";

const docs = SAMPLE_DOCUMENTS;

describe("accuracy scorer", () => {
  it.each(["summary", "review", "letter"] as const)("gives the prepared %s full marks and nothing made up", (task) => {
    const s = scoreTask(task, preparedResult(task, docs)!.items, docs);
    expect(s.missed).toEqual([]);
    expect(s.badQuotes).toEqual([]);
    expect(s.unsupportedFacts).toEqual([]);
    expect(s.adviceFlags).toEqual([]);
  });

  it("catches made-up quotes, made-up facts, missing sources and misses", () => {
    const items = [
      { section: "Timeline", title: "March 4, 2026", text: "The couple married.", sources: [{ docId: "D1", quote: "They married on March 4, 2026." }] },
      { section: "Key facts", title: "Savings", text: "Joint savings of $50,000.", sources: [] },
      { section: "Key facts", title: "Children", text: "Eli and Nora.", sources: [{ docId: "D1", quote: "Two children: Eli, 9, and Nora, 6." }] },
    ];
    const s = scoreTask("summary", items, docs);
    expect(s.found).toEqual(["Two children, Eli (9) and Nora (6)"]);
    expect(s.missed.length).toBe(8);
    expect(s.badQuotes).toHaveLength(1);
    expect(s.unsupportedFacts.map((f) => f.fact)).toEqual(["March 4, 2026", "$50,000"]);
    expect(s.noSource).toEqual(["Savings"]);
    expect(s.extras).toHaveLength(2);
    const report = formatReport([s], { model: "test", when: "now" });
    expect(report).toContain("Found 1 of 9");
    expect(report).toContain("Quote not found");
  });

  it("flags advice in AI output", () => {
    const s = scoreTask("letter", [{ section: "Letter", title: "Letter", text: "You should not sign it.", sources: [] }], docs);
    expect(s.adviceFlags).toEqual(["Letter"]);
  });
});
