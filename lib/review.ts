import { firm } from "../firm.config";
import { checkSource } from "./quotes";
import type { CaseDocument, ItemStatus, LogEntry, ReviewItem, TaskId, TaskResult } from "./types";

/**
 * HUMAN REVIEW RULES
 *
 * Every AI item starts as "pending". Staff approve, edit (which also approves)
 * or reject it, and can undo any decision. Each action goes in the review log.
 * Copy and export stay locked until no item is pending.
 */

export const TASK_LABELS: Record<TaskId, string> = {
  summary: "Case summary",
  review: "Agreement review",
  letter: "Draft letter",
};

export type ReviewAction =
  | { type: "approve" }
  | { type: "reject" }
  | { type: "undo" }
  | { type: "edit"; text: string };

/**
 * Applies one staff action to one item. Returns the updated result and the
 * log entry to record. Never changes the original objects.
 */
export function applyAction(
  result: TaskResult,
  itemId: string,
  action: ReviewAction,
  docs: CaseDocument[],
  now: Date = new Date(),
): { result: TaskResult; entry: LogEntry } {
  const item = result.items.find((i) => i.id === itemId);
  if (!item) throw new Error(`No item ${itemId}`);
  if (action.type !== "undo" && item.status !== "pending") throw new Error("Undo the earlier decision first.");
  if (action.type === "undo" && item.status === "pending") throw new Error("Nothing to undo.");

  let status: ItemStatus = item.status;
  let text = item.text;
  let label: string;
  switch (action.type) {
    case "approve":
      status = "approved";
      label = item.edited ? "Approved with edits" : "Approved";
      break;
    case "edit": {
      const newText = action.text.trim();
      if (!newText) throw new Error("The text can't be empty.");
      text = newText;
      status = "approved";
      label = newText === item.aiText ? "Approved" : "Edited and approved";
      break;
    }
    case "reject":
      status = "rejected";
      label = "Rejected";
      break;
    case "undo":
      status = "pending";
      label = `Undid "${item.status === "approved" ? "approve" : "reject"}"`;
      break;
  }

  // Approving something whose quote failed the check is allowed, but it is
  // written down so a reviewer can see it was a deliberate choice.
  const unverified = item.sources.some((s) => !checkSource(docs, s).found) || item.sources.length === 0;
  if (status === "approved" && unverified) label += " (source not verified: staff checked it)";

  const updated: ReviewItem = { ...item, status, text, edited: text !== item.aiText, draft: undefined };
  return {
    result: { ...result, items: result.items.map((i) => (i.id === itemId ? updated : i)) },
    entry: { at: now.toISOString(), task: result.task, action: label, item: item.title },
  };
}

/** Keeps unsaved text from the edit box. Not a decision, so it isn't logged. */
export function saveDraft(result: TaskResult, itemId: string, draft: string | undefined): TaskResult {
  return { ...result, items: result.items.map((i) => (i.id === itemId ? { ...i, draft } : i)) };
}

/** Is copy/export locked? If so, why (in plain English). */
export function lockStatus(items: ReviewItem[]): { locked: boolean; reason: string } {
  const pending = items.filter((i) => i.status === "pending").length;
  if (items.length === 0) return { locked: true, reason: "There is nothing to review yet." };
  if (pending > 0)
    return {
      locked: true,
      reason: `Copy and export unlock when every item is reviewed. ${pending} of ${items.length} still need review.`,
    };
  if (!items.some((i) => i.status === "approved"))
    return { locked: true, reason: "Every item was rejected, so there is nothing to copy or export." };
  return { locked: false, reason: "" };
}

/** Text placed on the clipboard: approved items only. */
export function copyText(result: TaskResult): string {
  const approved = result.items.filter((i) => i.status === "approved");
  if (result.task === "letter") return approved.map((i) => i.text).join("\n\n");
  return approved.map((i) => `${i.title}\n${i.text}`).join("\n\n");
}

export function originLabel(result: TaskResult): string {
  return result.origin === "prepared" ? "Prepared example (not live AI)" : `Live AI result (${result.model ?? "Claude"})`;
}

/** A plain-text file with the approved work, its sources and the review log. */
export function exportText(result: TaskResult, docs: CaseDocument[], log: LogEntry[], now: Date = new Date()): string {
  const { locked, reason } = lockStatus(result.items);
  if (locked) throw new Error(reason);
  const docName = (id: string) => docs.find((d) => d.id === id)?.name ?? "document not in case file";
  const lines: string[] = [
    `${TASK_LABELS[result.task]} · ${firm.name} (${firm.label})`,
    "DEMO ONLY. Draft for attorney review. Not legal advice.",
    `Source of this draft: ${originLabel(result)}, made ${result.createdAt}`,
    `Exported: ${now.toISOString()}`,
    "",
    "APPROVED ITEMS",
    "",
  ];
  for (const item of result.items.filter((i) => i.status === "approved")) {
    lines.push(`${item.title}${item.edited ? "  [edited by staff]" : ""}`, item.text);
    for (const s of item.sources) {
      const ok = checkSource(docs, s).found ? "" : "  [QUOTE NOT VERIFIED]";
      lines.push(`  Source: ${s.docId} ${docName(s.docId)}: "${s.quote}"${ok}`);
    }
    lines.push("");
  }
  const rejected = result.items.filter((i) => i.status === "rejected");
  if (rejected.length) lines.push(`Rejected by staff (not included): ${rejected.map((i) => i.title).join("; ")}`, "");
  if (result.notInFile.length) lines.push("NOT IN THE FILE", ...result.notInFile.map((n) => `- ${n}`), "");
  lines.push("REVIEW LOG");
  for (const e of log.filter((l) => l.task === result.task)) lines.push(`${e.at}  ${e.action}${e.item ? `: ${e.item}` : ""}`);
  return lines.join("\n");
}

/** A short fingerprint of the case file, to notice when it changes. */
export function caseFileKey(docs: CaseDocument[]): string {
  let h = 0;
  const s = docs.map((d) => `${d.id}\u0000${d.text}`).join("\u0001");
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return `${docs.length}:${(h >>> 0).toString(16)}`;
}

/** Builds pending review items from raw AI (or prepared) output. */
export function toReviewItems(
  task: TaskId,
  raw: { section: string; title: string; text: string; sources: { docId: string; quote: string }[] }[],
): ReviewItem[] {
  return raw.map((r, i) => ({
    id: `${task}-${i + 1}`,
    section: r.section,
    title: r.title,
    text: r.text,
    aiText: r.text,
    sources: r.sources,
    status: "pending",
    edited: false,
  }));
}
