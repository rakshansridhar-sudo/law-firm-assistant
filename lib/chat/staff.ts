import { firm } from "../../firm.config";
import type { IntakeState } from "./types";

/** Checklist for staff, built from what the chat collected. */
export function nextSteps(s: IntakeState): { text: string; kind: "flag" | "todo" | "done" }[] {
  const f = s.fields;
  const steps: { text: string; kind: "flag" | "todo" | "done" }[] = s.flags.map((text) => ({ text, kind: "flag" }));
  if (s.fit === "refer") {
    steps.push({ text: "Outside the firm's practice areas. Visitor was pointed to a lawyer referral service.", kind: "done" });
    return steps;
  }
  const who = f.name || "the visitor";
  const how = [f.phone, f.email].filter(Boolean).join(" or ");
  steps.push({
    text: how ? `Call ${who} back at ${how}${f.callback_time ? ` (${f.callback_time})` : ""}.` : "Contact details not collected yet.",
    kind: how ? "todo" : "flag",
  });
  if (!s.wantsPerson) {
    steps.push(
      f.other_party
        ? { text: `Run a conflict check on ${f.other_party} before any consultation.`, kind: "todo" }
        : { text: "Conflict check: waiting for the other party's name.", kind: "todo" },
    );
    if (f.deadlines && f.deadlines !== "None reported") steps.push({ text: `Review reported deadlines: ${f.deadlines}`, kind: "todo" });
  }
  return steps;
}

/** A plain-text email to the attorney. */
export function intakeEmail(s: IntakeState): string {
  const f = s.fields;
  if (!f.name && !f.matter) return "Prepared once the visitor shares some details.";
  const pr = s.fit === "refer" ? "Refer out" : s.priority === "high" ? "HIGH PRIORITY" : "Normal";
  const line = (label: string, v: string) => `${label}: ${v || "-"}`;
  return [
    `To: ${firm.email}`,
    `Subject: Website chat intake: ${f.name || "Unknown"} · ${f.matter || "Family law"} · ${pr}`,
    "",
    "AI-prepared from a website chat. Check it against the chat before acting.",
    "",
    line("Name", f.name),
    line("Phone", f.phone),
    line("Email", f.email),
    line("Matter", f.matter),
    line("Children", f.children),
    `${line("Other party", f.other_party)}  (run conflict check)`,
    line("Court dates or deadlines", f.deadlines),
    line("Best time to call back", f.callback_time),
    line("Asked for a person", s.wantsPerson ? "Yes" : "No"),
    "",
    line("Summary", s.summary),
    ...(s.flags.length ? ["", "Flags:", ...s.flags.map((x) => `- ${x}`)] : []),
  ].join("\n");
}
