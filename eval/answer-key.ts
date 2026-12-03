import type { TaskId } from "../lib/types";

/**
 * ANSWER KEY for the fictional Carter case.
 *
 * Each entry is something a careful person would find in the file. An AI item
 * "finds" an entry when its title + text match every pattern listed (case is
 * ignored). Patterns are deliberately loose about wording but strict about the
 * facts (dates, amounts, names).
 */
export type KeyEntry = { id: string; finding: string; mustMatch: RegExp[]; section?: string };

export const ANSWER_KEY: Record<TaskId, KeyEntry[]> = {
  summary: [
    { id: "sep-dates", finding: "Separation date differs: Sept 12 (notes) vs Sept 21 (agreement)", mustMatch: [/september 12|sept\.? 12|9\/12/, /september 21|sept\.? 21|9\/21/] },
    { id: "first-meeting", finding: "First client meeting on November 3, 2026", mustMatch: [/november 3\b|nov\.? 3\b/] },
    { id: "proposal-sent", finding: "Proposed agreement sent November 18, 2026", mustMatch: [/november 18|nov\.? 18/] },
    { id: "comments-due", finding: "Comments requested by December 9, 2026", mustMatch: [/december 9|dec\.? 9/] },
    { id: "children", finding: "Two children, Eli (9) and Nora (6)", mustMatch: [/eli/, /nora/] },
    { id: "mortgage", finding: "Mortgage balance $241,380.14", mustMatch: [/241,380/] },
    { id: "income", finding: "Dana's gross pay $2,310.00 every two weeks", mustMatch: [/2,310/] },
    { id: "missing-tax-bank", finding: "Tax returns and bank statements not yet in file", mustMatch: [/tax return/, /bank statement/], section: "Missing documents" },
    { id: "missing-401k", finding: "No statement for Owen's 401(k)", mustMatch: [/401\s?\(?k\)?|retirement/], section: "Missing documents" },
  ],
  review: [
    { id: "sep-dates", finding: "Separation date conflict (Sept 21 vs Sept 12)", mustMatch: [/september 12|sept\.? 12/, /september 21|sept\.? 21/] },
    { id: "weekends", finding: "Weekend schedule conflict (every other weekend vs every weekend)", mustMatch: [/every other weekend|alternate weekend/, /every weekend|each weekend|all weekends/] },
    { id: "home", finding: "Leave home within 60 days conflicts with Dana's goal to stay", mustMatch: [/60 days|sixty days/, /elementary|stay/] },
    { id: "retirement", finding: "Retirement waiver while 401(k) balance unknown", mustMatch: [/retirement|401/, /balance|unknown|not know|doesn't know|no statement|value/] },
    { id: "support-waiver", finding: "Permanent waiver of alimony and post-separation support", mustMatch: [/alimony|post-separation support|spousal support/, /waive/] },
    { id: "child-support-blank", finding: "Child support amount left blank", mustMatch: [/child support/, /blank|____|not filled|no amount|missing|left empty|unspecified|not specified/] },
  ],
  letter: [
    { id: "asks-tax", finding: "Asks for tax returns", mustMatch: [/tax return/] },
    { id: "asks-bank", finding: "Asks for bank statements", mustMatch: [/bank statement/] },
    { id: "asks-401k", finding: "Asks about Owen's 401(k)", mustMatch: [/401/] },
    { id: "due-date", finding: "Mentions the December 9, 2026 response date", mustMatch: [/december 9|dec\.? 9/] },
    { id: "confirm-date", finding: "Asks Dana to confirm the separation date (Sept 12 vs 21)", mustMatch: [/september 12|sept\.? 12/, /september 21|sept\.? 21/] },
    { id: "signature", finding: "Signed with [Attorney name] and the firm name", mustMatch: [/\[attorney name\]/] },
  ],
};
