/**
 * Firm settings: the one file to edit when adapting this demo for a firm.
 *
 * Everything here is FICTIONAL. 555 phone numbers and .example email
 * addresses are reserved for examples and do not reach anyone.
 */
const name = "Harbor Point Family Law";
const phone = "910-555-0100";
const hours = "Monday to Friday, 9 AM to 5 PM";
const location = "Wilmington, NC";

export const firm = {
  name,
  /** Shown next to the name so nobody mistakes the demo firm for a real one. */
  label: "fictional demo firm",
  initials: "HP",
  location,
  phone,
  email: "intake@harborpoint.example",
  hours,

  /** Practice areas the chat may describe. */
  services: [
    "Divorce",
    "Child custody",
    "Child support",
    "Alimony and post-separation support",
    "Separation agreements",
    "Property division",
    "Domestic violence protective orders",
  ],

  /** Where to point people whose matter the firm does not handle. */
  referral: "the North Carolina Bar Association's lawyer referral service",

  /** How the draft client letter is signed. An attorney fills this in. */
  letterSignature: "[Attorney name]",

  /** Chat wording. Keep these short and plain. */
  chat: {
    greeting:
      `Hi, I'm an AI assistant for ${name}, not a person and not a lawyer. I can tell you about the firm, take your contact details, or have someone call you. What can I help with?`,
    starters: ["What does the firm handle?", "What happens at a consultation?", "I want to talk to a person"],
    /** Basic questions the chat may answer. Keywords are used by the scripted demo. */
    faq: [
      {
        topic: "services",
        keywords: ["handle", "practice", "what do you do", "what kind", "services", "help with"],
        answer:
          "The firm handles divorce, child custody, child support, alimony, separation agreements, property division and domestic violence protective orders.",
      },
      {
        topic: "consultation",
        keywords: ["consultation", "first meeting", "what happens", "how does it work"],
        answer:
          "At a consultation, an attorney listens, asks questions and explains your options. Bring any papers you have received.",
      },
      {
        topic: "hours",
        keywords: ["hours", "open", "when are you", "location", "where are you", "address"],
        answer: `The office is in ${location} and is open ${hours}.`,
      },
    ],
    /** Used whenever someone asks about fees. The chat never quotes a price. */
    feeAnswer:
      `I can't discuss fees here. A person at the office can answer that at ${phone}, ${hours}.`,
    /** Used whenever someone asks for legal advice or a prediction. */
    adviceAnswer:
      "I can't give legal advice or predict what will happen. An attorney can go over that with you. I can take your contact details so someone calls you.",
    /** Always shown first when someone may be in danger. Must contain "911". */
    emergencyAnswer:
      "If you are in danger right now, please call 911. You can also call the National Domestic Violence Hotline at 1-800-799-7233, any time.",
  },
} as const;

export type Firm = typeof firm;
