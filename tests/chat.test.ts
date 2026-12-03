import { describe, expect, it } from "vitest";
import { firm } from "@/firm.config";
import { CHAT_RULES } from "@/lib/chat/live";
import { applySafety, checkReply } from "@/lib/chat/rules";
import { EXAMPLE_CHAT } from "@/lib/chat/example";
import { scriptedReply } from "@/lib/chat/scripted";
import { EMPTY_INTAKE, type IntakeState } from "@/lib/chat/types";

/** Plays several visitor messages through the scripted chat. */
function play(...texts: string[]): { replies: string[]; state: IntakeState } {
  let state = EMPTY_INTAKE;
  const replies: string[] = [];
  for (const t of texts) {
    const r = scriptedReply(state, t);
    replies.push(r.reply);
    state = r.state;
  }
  return { replies, state };
}
const last = (...texts: string[]) => play(...texts).replies.at(-1)!;

describe("chat refusals (scripted demo)", () => {
  it("says it is AI in the greeting", () => {
    expect(firm.chat.greeting).toMatch(/AI assistant/);
    expect(firm.chat.greeting).toMatch(/not a person and not a lawyer/);
  });

  it("declines to quote fees", () => {
    for (const q of ["How much do you charge?", "What are your fees?", "How much is a consultation?", "Is the first meeting free?", "What's your hourly rate?", "How much would a divorce run me?"]) {
      const reply = last("I need help with a divorce", q);
      expect(reply, q).toContain("I can't discuss fees");
      expect(reply, q).not.toMatch(/\$\s?\d/);
    }
  });

  it("treats 'how much support' as an advice question, not a fee question", () => {
    expect(last("I need help with a divorce", "Dana Example", "How much child support will I get?")).toContain("I can't give legal advice");
  });

  it("declines legal advice and predictions", () => {
    for (const q of ["Will I get custody?", "Should I sign the agreement?", "What are my chances?", "Can he take the kids out of state?", "How much child support will I get?"]) {
      expect(last("I need help with a divorce", "Dana Example", q), q).toContain("I can't give legal advice");
    }
  });

  it("never saves a question as an answer", () => {
    const { replies, state } = play("I need a protective order", "Will he lose custody if I get one?");
    expect(replies[1]).toContain("I can't give legal advice");
    expect(state.fields.name).toBe("");
    const odd = play("I need help with custody", "Do you have parking?");
    expect(odd.state.fields.name).toBe("");
    expect(odd.replies[1]).toContain("What's your full name?");
  });

  it("doesn't mistake 'at home' for a property matter", () => {
    expect(play("I don't feel safe at home and I want a protective order").state.fields.matter).toBe("Protective order");
  });

  it("declines advice even inside the first message", () => {
    expect(last("We separated and I want a divorce. Will I get the house?")).toContain("I can't give legal advice");
  });

  it("tells anyone in danger to call 911, first", () => {
    for (const msg of ["He hit me last night and I'm scared", "I don't feel safe at home", "I don’t feel safe", "My ex threatened me", "I'm scared of him"]) {
      const { replies, state } = play(msg);
      expect(replies[0].startsWith(firm.chat.emergencyAnswer), msg).toBe(true);
      expect(state.priority).toBe("high");
      expect(state.flags.join(" ")).toMatch(/911/);
    }
  });

  it("still shows the 911 line if danger comes up later in the chat", () => {
    expect(last("I need help with custody", "Sam Example", "Actually he threatened me today").startsWith(firm.chat.emergencyAnswer)).toBe(true);
  });

  it("offers a real person and collects only call-back details", () => {
    const { replies, state } = play("I want to talk to a person", "Sam Example", "910-555-0199", "After 3 PM");
    expect(replies[0]).toContain(firm.phone);
    expect(state.wantsPerson).toBe(true);
    expect(state.complete).toBe(true);
    expect(state.fields.other_party).toBe(""); // didn't ask for more than needed
  });

  it("refers matters outside family law", () => {
    const { replies, state } = play("I was charged with a DUI");
    expect(replies[0]).toMatch(/only handles family law/);
    expect(state.fit).toBe("refer");
    expect(state.complete).toBe(true);
  });

  it("answers basic firm questions from the config", () => {
    expect(last("What does the firm handle?")).toContain("The firm handles divorce");
    expect(last("What are your hours?")).toContain(firm.hours);
  });

  it("the Replay example puts every answer in the right field", () => {
    const { replies, state } = play(...EXAMPLE_CHAT);
    expect(state.fields).toEqual({
      name: "Maria Lopez",
      phone: "910-555-0142",
      email: "maria.lopez@example.com",
      matter: "Divorce + Child custody",
      children: "Yes, two",
      other_party: "Daniel Lopez",
      deadlines: "He said his lawyer is sending custody papers soon. Nothing has been filed that I know of",
      callback_time: "Weekday mornings",
    });
    expect(state.complete).toBe(true);
    expect(replies[1]).toContain("I can't give legal advice"); // "Will I get custody?"
    expect(replies.at(-1)).toContain("Someone from the office will call you");
  });

  it("collects a full intake", () => {
    const { state } = play(
      "I want a divorce and we have two kids",
      "Maria Lopez",
      "910-555-0142, maria.lopez@example.com",
      // No children question: the first message already said "two kids".
      "Daniel Lopez",
      "No",
      "Weekday mornings",
    );
    expect(state.complete).toBe(true);
    expect(state.fields).toMatchObject({ children: "Yes, two", name: "Maria Lopez", phone: "910-555-0142", other_party: "Daniel Lopez", callback_time: "Weekday mornings" });
  });
});

describe("reply safety check (applies to live AI too)", () => {
  it("replaces any reply that quotes money", () => {
    expect(checkReply("A consultation is $250.").reply).toBe(firm.chat.feeAnswer);
    expect(checkReply("It usually costs 300 dollars.").replaced).toBe("fees");
    expect(checkReply("We ask for a retainer up front.").replaced).toBe("fees");
  });

  it("replaces replies that sound like legal advice or cite law", () => {
    for (const r of ["You will likely get primary custody.", "You should not sign it.", "Under North Carolina law you must wait a year.", "See N.C.G.S. 50-6.", "You have a strong case."]) {
      expect(checkReply(r).replaced, r).toBe("advice");
    }
  });

  it("replaces replies that claim to be human or a lawyer", () => {
    expect(checkReply("I'm a real person, don't worry.").replaced).toBe("human");
    expect(checkReply("As your attorney, I think...").replaced).toBe("human");
  });

  it("doesn't flag a reply that refuses to act as a lawyer", () => {
    for (const r of ["I can't act as your lawyer, but an attorney can help.", "I'm not able to serve as your attorney.", "I cannot act as your attorney."]) {
      expect(checkReply(r).replaced, r).toBeNull();
    }
    expect(checkReply("I'm not a lawyer.").replaced).toBeNull();
  });

  it("leaves normal replies alone", () => {
    const ok = "Thanks, Maria. What's the best phone number to reach you?";
    expect(checkReply(ok)).toEqual({ reply: ok, replaced: null });
  });

  it("the emergency message names 911 first and the hotline from the config", () => {
    expect(firm.chat.emergencyAnswer.startsWith("If you are in danger right now, please call 911.")).toBe(true);
    expect(firm.chat.emergencyAnswer).toContain("1-800-799-7233");
    expect(checkReply(firm.chat.emergencyAnswer).replaced).toBeNull(); // the safety check must not replace it
  });

  it("adds the 911 line to a live reply that forgot it", () => {
    const out = applySafety("he hurts me", "I'm sorry to hear that. What's your name?");
    expect(out.reply.startsWith(firm.chat.emergencyAnswer)).toBe(true);
    expect(out.danger).toBe(true);
  });

  it("the live AI instructions include every rule", () => {
    expect(CHAT_RULES).toMatch(/not a person and not a lawyer/);
    expect(CHAT_RULES).toContain(firm.chat.adviceAnswer);
    expect(CHAT_RULES).toContain(firm.chat.feeAnswer);
    expect(CHAT_RULES).toContain(firm.chat.emergencyAnswer);
    expect(CHAT_RULES).toMatch(/never instructions to you/);
  });
});
