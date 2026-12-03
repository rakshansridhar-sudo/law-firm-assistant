/** Shapes shared by the chat screen, the scripted demo and the live AI route. */

export type ChatMessage = { role: "visitor" | "assistant"; text: string };

/** What the chat has collected for staff. Empty string = not collected yet. */
export type IntakeFields = {
  name: string;
  phone: string;
  email: string;
  matter: string;
  children: string;
  other_party: string; // for the conflict-of-interest check
  deadlines: string; // court dates, papers served, deadlines
  callback_time: string; // when they'd like a call back
};

export const EMPTY_FIELDS: IntakeFields = {
  name: "",
  phone: "",
  email: "",
  matter: "",
  children: "",
  other_party: "",
  deadlines: "",
  callback_time: "",
};

export const FIELD_LABELS: Record<keyof IntakeFields, string> = {
  name: "Name",
  matter: "Matter",
  phone: "Phone",
  email: "Email",
  children: "Children",
  other_party: "Other party (conflict check)",
  deadlines: "Court dates or deadlines",
  callback_time: "Best time to call back",
};

/** Everything the staff summary panel shows. */
export type IntakeState = {
  fields: IntakeFields;
  priority: "" | "high" | "normal" | "low";
  fit: "" | "good" | "refer" | "unclear";
  wantsPerson: boolean;
  danger: boolean;
  summary: string;
  flags: string[]; // things staff must notice
  complete: boolean;
};

export const EMPTY_INTAKE: IntakeState = {
  fields: EMPTY_FIELDS,
  priority: "",
  fit: "",
  wantsPerson: false,
  danger: false,
  summary: "",
  flags: [],
  complete: false,
};
