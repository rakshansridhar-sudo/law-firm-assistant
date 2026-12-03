import { soundsLikeAdvice } from "../lib/chat/rules";
import { checkSource, normalize } from "../lib/quotes";
import type { CaseDocument, TaskId } from "../lib/types";
import { ANSWER_KEY } from "./answer-key";

type Item = { section: string; title: string; text: string; sources: { docId: string; quote: string }[] };

export type Score = {
  task: TaskId;
  found: string[]; // answer-key findings the AI got
  missed: string[]; // answer-key findings the AI missed
  badQuotes: { item: string; docId: string; quote: string }[]; // quotes not in the document: made up
  unsupportedFacts: { item: string; fact: string }[]; // dates/amounts in AI text that appear in no document: made up
  noSource: string[]; // items with no source at all
  extras: string[]; // AI items matching nothing in the key: a person must judge these
  adviceFlags: string[]; // items that read like legal advice or cite law
  itemCount: number;
};

/** Dates like "November 3, 2026" and money like "$241,380.14" found in text. */
export function factsIn(text: string): string[] {
  const dates =
    text.match(
      /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(,\s*\d{4})?/gi,
    ) ?? [];
  const money = text.match(/\$\s?\d[\d,]*(\.\d{2})?/g) ?? [];
  return [...dates, ...money];
}

/** Compares one task's AI output against the answer key and the documents. */
export function scoreTask(task: TaskId, items: Item[], docs: CaseDocument[]): Score {
  const allDocText = normalize(docs.map((d) => d.text).join(" "));
  const key = ANSWER_KEY[task];
  const matches = (item: Item, re: RegExp[]) => re.every((r) => r.test(`${item.title}\n${item.text}`.toLowerCase()));

  const found: string[] = [];
  const missed: string[] = [];
  const matchedItems = new Set<Item>();
  for (const entry of key) {
    const hits = items.filter((i) => matches(i, entry.mustMatch) && (!entry.section || i.section === entry.section));
    hits.forEach((h) => matchedItems.add(h));
    (hits.length ? found : missed).push(entry.finding);
  }

  const badQuotes: Score["badQuotes"] = [];
  const unsupportedFacts: Score["unsupportedFacts"] = [];
  for (const item of items) {
    for (const s of item.sources) if (!checkSource(docs, s).found) badQuotes.push({ item: item.title, ...s });
    for (const fact of factsIn(`${item.title} ${item.text}`)) {
      // "December 9" counts as supported if "december 9," appears; ignore a missing year.
      const core = normalize(fact).replace(/,\s*\d{4}$/, "");
      if (!allDocText.includes(core)) unsupportedFacts.push({ item: item.title, fact });
    }
  }

  return {
    task,
    found,
    missed,
    badQuotes,
    unsupportedFacts,
    noSource: items.filter((i) => i.sources.length === 0).map((i) => i.title),
    extras: items.filter((i) => !matchedItems.has(i)).map((i) => `${i.title}: ${i.text}`),
    adviceFlags: items.filter((i) => soundsLikeAdvice(i.text)).map((i) => i.title),
    itemCount: items.length,
  };
}

/** A readable report in Markdown. */
export function formatReport(scores: Score[], meta: { model: string; when: string }): string {
  const lines = [`# Accuracy test: fictional Carter case`, "", `Model: ${meta.model} · Run: ${meta.when}`, ""];
  let totalFound = 0;
  let totalKey = 0;
  for (const s of scores) {
    totalFound += s.found.length;
    totalKey += s.found.length + s.missed.length;
    lines.push(
      `## ${s.task} (${s.itemCount} items)`,
      "",
      `**Found ${s.found.length} of ${s.found.length + s.missed.length}** answer-key findings.`,
      "",
      ...s.found.map((f) => `- ✅ ${f}`),
      ...s.missed.map((f) => `- ❌ Missed: ${f}`),
      "",
      `**Made up:** ${s.badQuotes.length} quote(s) not in the document, ${s.unsupportedFacts.length} date/amount(s) not in any document, ${s.noSource.length} item(s) with no source.`,
      ...s.badQuotes.map((b) => `- Quote not found (${b.item}): ${b.docId} "${b.quote}"`),
      ...s.unsupportedFacts.map((u) => `- Fact not in file (${u.item}): ${u.fact}`),
      ...s.noSource.map((n) => `- No source: ${n}`),
      "",
      `**Legal advice check:** ${s.adviceFlags.length ? s.adviceFlags.join("; ") : "nothing flagged"}`,
      "",
      `**Not in the answer key (a person should judge these):** ${s.extras.length}`,
      ...s.extras.map((e) => `- ${e}`),
      "",
    );
  }
  lines.splice(4, 0, `**Overall: found ${totalFound} of ${totalKey} answer-key findings.**`, "");
  return lines.join("\n");
}
