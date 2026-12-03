import type { CaseDocument } from "./types";

/**
 * The fictional Carter case from the original prototype.
 * Every name, date and number here is made up.
 */
const p = (...paragraphs: string[]) => paragraphs.join("\n\n");

export const SAMPLE_DOCUMENTS: CaseDocument[] = [
  {
    id: "D1",
    name: "Client meeting notes",
    fileName: "scan_0041.pdf",
    origin: "sample",
    text: p(
      "Met with Dana Carter on November 3, 2026. She and Owen separated on September 12, 2026, when Owen moved to an apartment across town.",
      "Two children: Eli, 9, and Nora, 6. Both stay with Dana on school nights.",
      "Dana wants to stay in the house until Nora finishes elementary school.",
      "Owen has a 401(k) through work. Dana does not know the balance.",
      "Dana will bring tax returns and bank statements to the next meeting.",
    ),
  },
  {
    id: "D2",
    name: "Email from Owen's lawyer",
    fileName: "FW_ proposal (2).eml",
    origin: "sample",
    text: p(
      "From Ellis Grant, counsel for Owen Carter. Sent November 18, 2026.",
      "Attached is a proposed separation agreement.",
      "Please send your client's comments by December 9, 2026.",
      "Mr. Carter would like to have the children every weekend starting in January.",
    ),
  },
  {
    id: "D3",
    name: "Proposed separation agreement",
    fileName: "agreement_v3_FINAL.docx",
    origin: "sample",
    text: p(
      "1. Separation. The parties separated on September 21, 2026, and have lived apart since then.",
      "2. Children. The parties have two minor children, Eli and Nora. The children will be with Husband every other weekend.",
      "3. Home. Wife will leave the home within 60 days of signing. The home will be sold and the proceeds divided equally.",
      "4. Retirement. Each party gives up any claim to the other's retirement accounts.",
      "5. Support. Each party permanently waives alimony and post-separation support.",
      "6. Child support. Husband will pay $____ per month.",
    ),
  },
  {
    id: "D4",
    name: "Mortgage statement",
    fileName: "IMG_2207.jpg",
    origin: "sample",
    text: p(
      "Statement date: October 30, 2026. Borrowers: Dana Carter and Owen Carter.",
      "Principal balance: $241,380.14. Monthly payment: $1,842.07.",
    ),
  },
  {
    id: "D5",
    name: "Dana's pay stub",
    fileName: "doc(7).pdf",
    origin: "sample",
    text: p("Employee: Dana Carter. Pay date: October 30, 2026.", "Gross pay this period (every two weeks): $2,310.00."),
  },
];
