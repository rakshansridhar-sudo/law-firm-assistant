/** Shared shapes used by both the browser and the server. */

/** One document in the case file. Kept only in browser memory. */
export type CaseDocument = {
  id: string; // "D1", "D2", ...
  name: string; // what staff call it, e.g. "Client meeting notes"
  fileName: string; // original file name, or "Pasted text"
  text: string; // plain text; paragraphs separated by blank lines
  origin: "sample" | "pasted" | "uploaded";
};

/** A pointer from an AI claim back to the exact words in a document. */
export type Source = {
  docId: string; // which document, e.g. "D3"
  quote: string; // exact words copied from that document
};

/** The three AI paperwork tasks. */
export type TaskId = "summary" | "review" | "letter";

export type ItemStatus = "pending" | "approved" | "rejected";

/** One AI suggestion that a person must approve, edit or reject. */
export type ReviewItem = {
  id: string;
  section: string; // grouping heading, e.g. "Timeline"
  title: string;
  text: string; // current text (may have been edited by staff)
  aiText: string; // what the AI originally wrote, kept for comparison
  sources: Source[];
  status: ItemStatus;
  edited: boolean;
  draft?: string; // unsaved text in the edit box, kept so it survives switching tabs
};

/** The result of running one task, either prepared in advance or from live AI. */
export type TaskResult = {
  task: TaskId;
  origin: "prepared" | "live";
  model?: string; // which Claude model, for live results
  createdAt: string; // ISO time
  caseFileKey: string; // fingerprint of the case file this was made from
  items: ReviewItem[];
  notInFile: string[]; // questions the file could not answer
};

/** One line in the review log. */
export type LogEntry = {
  at: string; // ISO time
  task: TaskId;
  action: string; // e.g. "Approved", "Rejected", "Exported"
  item?: string; // item title, if the action was on one item
};
