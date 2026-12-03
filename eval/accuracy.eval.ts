/**
 * ACCURACY TEST: runs live AI on the fictional Carter case and compares the
 * results with eval/answer-key.ts. Needs ANTHROPIC_API_KEY in .env.local.
 * Run with: npm run eval   (costs a few cents per run)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { liveAvailable, modelName, runPaperworkTask } from "../lib/ai";
import { SAMPLE_DOCUMENTS } from "../lib/sample-case";
import type { TaskId } from "../lib/types";
import { formatReport, scoreTask, type Score } from "./score";

const TASKS: TaskId[] = ["summary", "review", "letter"];

test.skipIf(!liveAvailable())("live AI accuracy on the sample case", async () => {
  const scores: Score[] = [];
  let model = modelName();
  for (const task of TASKS) {
    const out = await runPaperworkTask(task, SAMPLE_DOCUMENTS);
    model = out.model;
    scores.push(scoreTask(task, out.items, SAMPLE_DOCUMENTS));
  }
  const when = new Date().toISOString();
  const report = formatReport(scores, { model, when });
  mkdirSync("eval/results", { recursive: true });
  const file = `eval/results/accuracy-${when.replace(/[:.]/g, "-")}.md`;
  writeFileSync(file, report);
  console.log(`\n${report}\nSaved to ${file}`);
  expect(scores.length).toBe(3);
});

test.runIf(!liveAvailable())("explains how to run", () => {
  console.log("Skipped: live AI is off. Set ANTHROPIC_API_KEY in .env.local (and DEMO_MODE=false) to run the accuracy test.");
});
