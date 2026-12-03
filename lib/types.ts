/** Shared shapes used by both the browser and the server. */

/** One document in the case file. Kept only in browser memory. */
export type CaseDocument = {
  id: string; // "D1", "D2", ...
  name: string; // what staff call it, e.g. "Client meeting notes"
  fileName: string; // original file name, or "Pasted text"
  text: string; // plain text; paragraphs separated by blank lines
  origin: "sample" | "pasted" | "uploaded";
};
