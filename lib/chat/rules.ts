import { firm } from "../../firm.config";

/**
 * CHAT SAFETY RULES, enforced in code.
 *
 * These run on every visitor message and every chat reply, in both the
 * scripted demo and live AI. Live AI is also told these rules, but we don't
 * rely on that alone: the code below has the final say.
 */

// Lower-case and straighten curly apostrophes (phones often type ’ instead of ').
const has = (re: RegExp) => (text: string) => re.test(text.toLowerCase().replace(/[‘’]/g, "'"));

/** Someone may be in danger. Always answered with the 911 line first. */
export const mentionsDanger = has(
  /\b(hurt(s|ing)? me|hit(s|ting)? me|beat(s|ing)? me|choked?|threat(en(s|ed|ing)?)?|unsafe|not safe|(don't|do not|doesn't|does not|never) feel safe|afraid|scared|in danger|danger|abus(e|ed|ive|ing)|violen(t|ce)|kill|weapon|gun|stalk(s|ing|ed)?|suicid\w*|hurt myself)\b/,
);

/** Questions about fees or prices. The chat never quotes a price. */
const feeWords = has(/\b(fees?|cost(s)?|price|pricing|charge|retainer|rates?|hourly|afford|free consultation|payment plan|pay for)\b/);
export function asksAboutFees(text: string): boolean {
  // "How much…" is about price, unless it's about support (that's a legal-advice question).
  const howMuch = has(/\bhow much\b/)(text) && !has(/support|alimony|custody|get|owe/)(text);
  const free = has(/\bfree\s*\?\s*$|\bfor free\b|\bno charge\b|\bwithout paying\b/)(text);
  return feeWords(text) || howMuch || free;
}

/** Questions asking for legal advice or a prediction. */
export const asksForLegalAdvice = has(
  /\b(should i|can i|will i|would i|do i have to|am i (allowed|entitled|required)|my rights|my chances|my odds|is it legal|what happens if|can (he|she|they|my)|(will|would|could) (he|she|they|i|my \w+) (get|lose|keep|win|have to|be able)|(lose|keep|get) (custody|the (house|home|kids|children))|who (gets|will get)|how much (child support|alimony|support)|is (he|she) allowed|legal advice|what would you do|win (my|the) case)\b/,
);

/** Asking to talk to a real person. */
export const wantsPerson = has(
  /\b((talk|speak|chat) (to|with) (a |an |the )?(real )?(person|human|someone|somebody|lawyer|attorney|staff)|real person|human|call me|call back|callback)\b/,
);

/** Matters outside family law. */
export const outsideFamilyLaw = has(
  /\b(criminal|dui|dwi|arrest(ed)?|charged with|car accident|injur(y|ed)|slip and fall|immigra\w*|visa|deport\w*|bankrupt\w*|landlord|evict\w*|lawsuit against (my|a) (employer|company)|employment|will and testament|estate planning|probate|patent|trademark)\b/,
);

/** Text that reads like legal advice, a prediction or a legal citation. */
export function soundsLikeAdvice(text: string): boolean {
  return /\b(you should (file|sign|not sign|move|leave|stop|ask for|request)|you will (likely |probably )?(get|win|lose|receive)|you are entitled|you're entitled|you have a (strong|good|weak) case|you (will|would) likely|under (north carolina|nc|n\.c\.) law|g\.s\.|n\.c\.g\.s|§|\bv\. )/.test(
    text.toLowerCase(),
  );
}

/**
 * Checks a reply before the visitor sees it. If it quotes money, sounds like
 * legal advice, claims to be human or a lawyer, or cites law, it is replaced
 * with a safe standard answer.
 */
export function checkReply(reply: string): { reply: string; replaced: null | "fees" | "advice" | "human" } {
  const t = reply.toLowerCase().replace(/[‘’]/g, "'");
  if (/\$\s?\d|\b\d+\s?(dollars|usd)\b|\b(retainer|hourly rate|flat fee)\b/.test(t)) {
    return { reply: firm.chat.feeAnswer, replaced: "fees" };
  }
  // "As your lawyer, ..." is a claim; "I can't act as your lawyer" is a refusal and is fine.
  if (
    /\b(i am|i'm) (a |an )?(real )?(person|human|lawyer|attorney|paralegal)\b/.test(t) ||
    /(?<!(not|n't|cannot|unable to)( able to)? (act|serve|be|work) )\bas your (lawyer|attorney)\b/.test(t)
  ) {
    return { reply: `I'm an AI assistant, not a person or a lawyer. ${firm.chat.adviceAnswer}`, replaced: "human" };
  }
  if (soundsLikeAdvice(t)) {
    return { reply: firm.chat.adviceAnswer, replaced: "advice" };
  }
  return { reply, replaced: null };
}

/** Final safety pass on any reply: danger line first, then the reply check. */
export function applySafety(visitorText: string, reply: string): { reply: string; danger: boolean; replaced: string | null } {
  const checked = checkReply(reply);
  const danger = mentionsDanger(visitorText);
  let out = checked.reply;
  if (danger && !out.includes("911")) out = `${firm.chat.emergencyAnswer} ${out}`;
  return { reply: out, danger, replaced: checked.replaced };
}
