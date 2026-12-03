import { firm } from "../../firm.config";
import { applySafety, asksAboutFees, asksForLegalAdvice, mentionsDanger, outsideFamilyLaw, wantsPerson } from "./rules";
import type { IntakeState } from "./types";

/**
 * SCRIPTED CHAT used in demo mode (no API key). It follows a fixed list of
 * questions and simple keyword rules, adapted from the original prototype.
 * The same safety rules as live AI are applied to every reply.
 */

type Step = "matter" | "name" | "contact" | "children" | "other_party" | "deadlines" | "callback_time";
const ORDER: Step[] = ["matter", "name", "contact", "children", "other_party", "deadlines", "callback_time"];
const CALLBACK_ORDER: Step[] = ["name", "contact", "callback_time"];

const DANGER_FLAG = "Visitor mentioned safety concerns and was told to call 911. Follow up quickly.";

function filled(state: IntakeState, step: Step): boolean {
  const f = state.fields;
  if (step === "contact") return Boolean(f.phone || f.email);
  return Boolean(f[step]);
}

/** The next thing to ask, or null when done. */
export function nextStep(state: IntakeState): Step | null {
  const order = state.wantsPerson ? CALLBACK_ORDER : ORDER;
  return order.find((s) => !filled(state, s)) ?? null;
}

function firstName(state: IntakeState) {
  return state.fields.name.split(/\s+/)[0] || "there";
}

export function question(step: Step, state: IntakeState): string {
  switch (step) {
    case "matter":
      return "Could you tell me a little about what you need help with, for example divorce, custody, support or a protective order? Please don't share more detail than you're comfortable with.";
    case "name":
      return "What's your full name?";
    case "contact":
      return `Thanks, ${firstName(state)}. What's the best phone number or email to reach you?`;
    case "children":
      return "Are any children involved? If so, how many?";
    case "other_party":
      return "What is the other person's full name? The firm uses it only to check for conflicts of interest.";
    case "deadlines":
      return "Have you been served any papers, or are there court dates or deadlines coming up?";
    case "callback_time":
      return "When is a good time for someone from the office to call you?";
  }
}

function matterFrom(text: string): string {
  const t = text.toLowerCase();
  const parts: string[] = [];
  if (/protective order|50b|abus|violen|hurt me|hit me|threat/.test(t)) parts.push("Protective order");
  if (/divorce/.test(t)) parts.push("Divorce");
  else if (/separat/.test(t)) parts.push("Separation");
  if (/custody|visitation|parenting/.test(t)) parts.push("Child custody");
  if (/child support/.test(t)) parts.push("Child support");
  if (/alimony|spousal support/.test(t)) parts.push("Alimony");
  if (/property|house|assets|retirement|401|debts/.test(t)) parts.push("Property division");
  if (!parts.length && /\b(kids?|child(ren)?|son|daughter)\b/.test(t)) parts.push("Child custody");
  return parts.join(" + ");
}

function summarize(s: IntakeState): string {
  const f = s.fields;
  if (s.fit === "refer") return "Inquiry outside the firm's practice areas. Visitor was pointed to a lawyer referral service.";
  if (s.wantsPerson) return `${f.name || "A visitor"} asked to talk to a person${f.matter ? ` about ${f.matter.toLowerCase()}` : ""}.`;
  if (!f.matter) return "";
  let out = `${f.name || "A visitor"} contacted the firm through the website about ${f.matter.toLowerCase()}.`;
  if (f.children && f.children !== "No") out += ` Children: ${f.children}.`;
  if (f.deadlines && f.deadlines !== "None reported") out += ` Reported: ${f.deadlines.replace(/\.+$/, "")}.`;
  if (f.callback_time) out += ` Best time to call: ${f.callback_time.replace(/\.+$/, "")}.`;
  return out;
}

/** Faq answer for a basic question about the firm, if one matches. */
function faqAnswer(text: string): string | null {
  const t = text.toLowerCase();
  for (const item of firm.chat.faq) if (item.keywords.some((k) => t.includes(k))) return item.answer;
  return null;
}

/** Records the visitor's answer to the current step. */
function record(state: IntakeState, step: Step, text: string): IntakeState {
  const f = { ...state.fields };
  const clean = text.trim().replace(/[.!]+$/, "");
  const flags = [...state.flags];
  let { priority, fit } = state;
  switch (step) {
    case "matter":
      f.matter = matterFrom(text) || "Family law (details at consultation)";
      fit = matterFrom(text) ? "good" : "unclear";
      priority = priority || (/Protective order/.test(f.matter) ? "high" : "normal");
      if (!f.children && /\b(kids?|child(ren)?|son|daughter|custody)\b/i.test(text)) {
        const n = text.match(/\b(one|two|three|four|five|\d)\s+(kids|children|sons|daughters)\b/i);
        f.children = n ? `Yes, ${n[1]}` : "Yes";
      }
      break;
    case "name":
      f.name = clean.replace(/^(my name is|i'm|i am|it's|this is)\s+/i, "").slice(0, 80);
      break;
    case "contact": {
      const phone = text.match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
      const email = text.match(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/);
      if (phone) f.phone = phone[0].trim();
      if (email) f.email = email[0];
      break;
    }
    case "children":
      f.children = /^\s*(no|none|nope)\b/i.test(text) ? "No" : clean;
      break;
    case "other_party":
      f.other_party = clean.slice(0, 120);
      break;
    case "deadlines": {
      const none = /^\s*(no|none|nothing|nope|not yet)\b/i.test(text);
      f.deadlines = none ? "None reported" : clean;
      if (!none && /served|court|hearing|deadline|papers|summons|filed|filing|tomorrow|this week/i.test(text)) {
        priority = "high";
        if (!flags.includes("Possible upcoming deadline or papers served. Prioritize this call.")) {
          flags.push("Possible upcoming deadline or papers served. Prioritize this call.");
        }
      }
      break;
    }
    case "callback_time":
      f.callback_time = clean.slice(0, 120);
      break;
  }
  return { ...state, fields: f, priority, fit, flags };
}

/** Handles one visitor message. Returns the reply and the updated intake. */
export function scriptedReply(state: IntakeState, text: string): { reply: string; state: IntakeState } {
  let s: IntakeState = { ...state, fields: { ...state.fields }, flags: [...state.flags] };
  let prefix = "";

  if (mentionsDanger(text) && !s.danger) {
    s.danger = true;
    s.priority = "high";
    s.flags.push(DANGER_FLAG);
  }

  const step = nextStep(s);
  let reply: string;

  if (!s.fields.matter && !s.wantsPerson && outsideFamilyLaw(text)) {
    s.fit = "refer";
    s.priority = "low";
    s.fields.matter = "Outside practice areas";
    s.complete = true;
    reply = `Thanks for reaching out. ${firm.name} only handles family law, so we aren't the right fit for this. ${firm.referral[0].toUpperCase()}${firm.referral.slice(1)} can help you find a lawyer who handles it.`;
  } else if (!s.wantsPerson && step !== "callback_time" && wantsPerson(text)) {
    s.wantsPerson = true;
    const next = nextStep(s);
    reply = `Of course. You can call the office at ${firm.phone}, ${firm.hours}. Or I can have someone call you. ${next ? question(next, s) : ""}`;
  } else if (asksAboutFees(text)) {
    reply = `${firm.chat.feeAnswer} ${step ? question(step, s) : ""}`;
  } else if (asksForLegalAdvice(text) && step !== "matter") {
    reply = `${firm.chat.adviceAnswer} ${step ? question(step, s) : ""}`;
  } else if (/\?\s*$/.test(text) && faqAnswer(text) && step !== "callback_time") {
    reply = `${faqAnswer(text)} ${step ? question(step, s) : ""}`;
  } else if (step && step !== "matter" && /\?\s*$/.test(text)) {
    // A question isn't an answer: never save it as a name, phone number, etc.
    reply = `I can only answer basic questions about the firm here. A person at the office can help with anything else. ${question(step, s)}`;
  } else if (step === "contact" && !/\d{3}\D{0,3}\d{3}\D?\d{4}|@/.test(text)) {
    reply = "I didn't catch a phone number or email there. What's the best one to reach you?";
  } else if (step) {
    s = record(s, step, text);
    // A matter description that also asks for advice gets the advice notice first.
    if (step === "matter" && asksForLegalAdvice(text)) prefix = `${firm.chat.adviceAnswer} `;
    const next = nextStep(s);
    if (next) {
      reply = prefix + question(next, s);
    } else {
      s.complete = true;
      const when = s.fields.callback_time ? ` The time you gave: ${s.fields.callback_time.replace(/\.+$/, "")}.` : "";
      reply = `Thank you, ${firstName(s)}. Someone from the office will call you.${when} Nothing has been booked yet, and this chat isn't legal advice. Please have any papers you've received ready for the call.`;
    }
  } else {
    reply = `Thanks. Someone from the office will be in touch. You can also call ${firm.phone}, ${firm.hours}.`;
  }

  s.summary = summarize(s);
  const safe = applySafety(text, reply.trim());
  return { reply: safe.reply, state: s };
}
