import { firm } from "../firm.config";
import { SAMPLE_DOCUMENTS } from "./sample-case";
import { caseFileKey, toReviewItems } from "./review";
import type { CaseDocument, TaskId, TaskResult } from "./types";

/**
 * PREPARED RESULTS for the fictional Carter case (from the original prototype).
 *
 * Demo mode shows these when there is no API key. They were written in
 * advance, not produced live, and the screen labels them that way. Every quote
 * still goes through the same quote check as live AI output.
 */
type Raw = { section: string; title: string; text: string; sources: { docId: string; quote: string }[] };
const src = (docId: string, quote: string) => ({ docId, quote });

const PREPARED: Partial<Record<TaskId, { items: Raw[]; notInFile: string[] }>> = {
  summary: {
    items: [
      {
        section: "Timeline",
        title: "September 12, 2026 (date disputed)",
        text: "Dana says the couple separated when Owen moved out. The proposed agreement says September 21.",
        sources: [
          src("D1", "She and Owen separated on September 12, 2026, when Owen moved to an apartment across town."),
          src("D3", "The parties separated on September 21, 2026"),
        ],
      },
      {
        section: "Timeline",
        title: "November 3, 2026",
        text: "First meeting with Dana.",
        sources: [src("D1", "Met with Dana Carter on November 3, 2026.")],
      },
      {
        section: "Timeline",
        title: "November 18, 2026",
        text: "Owen's lawyer, Ellis Grant, sent a proposed separation agreement.",
        sources: [
          src("D2", "From Ellis Grant, counsel for Owen Carter. Sent November 18, 2026."),
          src("D2", "Attached is a proposed separation agreement."),
        ],
      },
      {
        section: "Timeline",
        title: "December 9, 2026",
        text: "Comments on the proposal are due, at the other lawyer's request. This is a requested date, not a court deadline.",
        sources: [src("D2", "Please send your client's comments by December 9, 2026.")],
      },
      {
        section: "Key facts",
        title: "Children",
        text: "Eli, 9, and Nora, 6. Both stay with Dana on school nights.",
        sources: [src("D1", "Two children: Eli, 9, and Nora, 6. Both stay with Dana on school nights.")],
      },
      {
        section: "Key facts",
        title: "Home",
        text: "Both spouses are borrowers on the mortgage. Balance $241,380.14; monthly payment $1,842.07. Dana wants to stay until Nora finishes elementary school.",
        sources: [
          src("D4", "Borrowers: Dana Carter and Owen Carter."),
          src("D4", "Principal balance: $241,380.14. Monthly payment: $1,842.07."),
          src("D1", "Dana wants to stay in the house until Nora finishes elementary school."),
        ],
      },
      {
        section: "Key facts",
        title: "Dana's income",
        text: "Gross pay of $2,310.00 every two weeks (pay stub dated October 30, 2026).",
        sources: [
          src("D5", "Gross pay this period (every two weeks): $2,310.00."),
          src("D5", "Pay date: October 30, 2026."),
        ],
      },
      {
        section: "Missing documents",
        title: "Tax returns and bank statements",
        text: "Dana said she would bring these to the next meeting. They are not in the file yet.",
        sources: [src("D1", "Dana will bring tax returns and bank statements to the next meeting.")],
      },
      {
        section: "Missing documents",
        title: "Statement for Owen's 401(k)",
        text: "The file mentions Owen's 401(k) but has no statement, and Dana doesn't know the balance.",
        sources: [src("D1", "Owen has a 401(k) through work. Dana does not know the balance.")],
      },
    ],
    notInFile: [
      "The date of marriage is not in the file.",
      "Owen's income is not in the file.",
      "The balance of Owen's 401(k) is not in the file.",
    ],
  },

  review: {
    items: [
      {
        section: "Conflicting facts",
        title: "Separation dates don't match",
        text: "The agreement says the parties separated on September 21, 2026. The client meeting notes say September 12, 2026.",
        sources: [
          src("D3", "The parties separated on September 21, 2026"),
          src("D1", "She and Owen separated on September 12, 2026"),
        ],
      },
      {
        section: "Conflicting facts",
        title: "Weekend schedule doesn't match",
        text: "The agreement says the children are with Owen every other weekend. His lawyer's email says he wants every weekend.",
        sources: [
          src("D3", "The children will be with Husband every other weekend."),
          src("D2", "Mr. Carter would like to have the children every weekend starting in January."),
        ],
      },
      {
        section: "Conflicts with the client's stated goals",
        title: "Leaving the home within 60 days",
        text: "Dana wants to stay in the house until Nora finishes elementary school. The agreement has her leave within 60 days of signing and the home sold.",
        sources: [
          src("D1", "Dana wants to stay in the house until Nora finishes elementary school."),
          src("D3", "Wife will leave the home within 60 days of signing."),
        ],
      },
      {
        section: "Terms for the attorney to check",
        title: "Gives up retirement claims with no balance on file",
        text: "Each party gives up claims to the other's retirement accounts. Dana doesn't know the balance of Owen's 401(k), and no statement is in the file.",
        sources: [
          src("D3", "Each party gives up any claim to the other's retirement accounts."),
          src("D1", "Owen has a 401(k) through work. Dana does not know the balance."),
        ],
      },
      {
        section: "Terms for the attorney to check",
        title: "Permanent waiver of alimony and post-separation support",
        text: "Both parties would permanently waive alimony and post-separation support. Flagged for attorney review.",
        sources: [src("D3", "Each party permanently waives alimony and post-separation support.")],
      },
      {
        section: "Blanks",
        title: "Child support amount is blank",
        text: "No monthly child support amount is filled in.",
        sources: [src("D3", "Husband will pay $____ per month.")],
      },
    ],
    notInFile: [
      "The balance of Owen's 401(k) is not in the file, so the value of the retirement waiver can't be estimated from it.",
      "The agreement doesn't say who pays the mortgage until the home is sold.",
    ],
  },

  letter: {
    items: [
      {
        section: "Letter",
        title: "Letter to Dana Carter",
        text: [
          "Dear Dana,",
          "We received a proposed separation agreement from Owen's lawyer. They have asked for your comments by December 9, 2026.",
          "To help us review it, please send us:",
          "- Your tax returns\n- Your recent bank statements\n- Anything you have about Owen's 401(k)",
          "The proposal gives a separation date of September 21, 2026. Our notes from our meeting say September 12, 2026. Please tell us which date is right and send anything that shows it.",
          "We will set up a time to go over the proposal with you.",
          `Sincerely,\n${firm.letterSignature}\n${firm.name}`,
        ].join("\n\n"),
        sources: [
          src("D2", "Attached is a proposed separation agreement."),
          src("D2", "Please send your client's comments by December 9, 2026."),
          src("D1", "Dana will bring tax returns and bank statements to the next meeting."),
          src("D1", "Owen has a 401(k) through work."),
          src("D3", "The parties separated on September 21, 2026"),
          src("D1", "She and Owen separated on September 12, 2026"),
        ],
      },
    ],
    notInFile: [],
  },
};

/** True if every sample document is in the case file, unchanged. */
export function hasSampleCase(docs: CaseDocument[]): boolean {
  return SAMPLE_DOCUMENTS.every((s) => docs.some((d) => d.id === s.id && d.text === s.text));
}

export function hasPrepared(task: TaskId): boolean {
  return Boolean(PREPARED[task]);
}

/** Builds a fresh, fully pending copy of the prepared result for a task. */
export function preparedResult(task: TaskId, docs: CaseDocument[], now: Date = new Date()): TaskResult | null {
  const p = PREPARED[task];
  if (!p || !hasSampleCase(docs)) return null;
  return {
    task,
    origin: "prepared",
    createdAt: now.toISOString(),
    caseFileKey: caseFileKey(docs),
    items: toReviewItems(task, p.items),
    notInFile: [...p.notInFile],
  };
}
