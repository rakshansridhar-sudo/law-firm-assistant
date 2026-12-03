"use client";

import { useEffect, useRef, useState } from "react";
import { firm } from "@/firm.config";
import { scriptedReply } from "@/lib/chat/scripted";
import { intakeEmail, nextSteps } from "@/lib/chat/staff";
import { EMPTY_INTAKE, FIELD_LABELS, type ChatMessage, type IntakeFields, type IntakeState } from "@/lib/chat/types";

/** A finished example conversation for the "Replay example" button. All made up. */
const EXAMPLE = [
  "What does the firm handle?",
  "My husband and I separated in September and I want a divorce. We have two kids. Will I get custody?",
  "Maria Lopez",
  "910-555-0142, maria.lopez@example.com",
  "Two, ages 7 and 4",
  "Daniel Lopez",
  "He said his lawyer is sending custody papers soon. Nothing has been filed that I know of.",
  "Weekday mornings",
];

type Line = ChatMessage | { role: "note"; text: string };

/**
 * Website chat. Left: what a visitor sees on the firm's site. Right: the
 * summary staff get. Uses live AI when the server has a key, otherwise the
 * scripted demo. Both use the same code safety rules.
 */
export default function ChatView({ live }: { live: boolean }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [intake, setIntake] = useState<IntakeState>(EMPTY_INTAKE);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"example" | "chat">("chat");
  const [copied, setCopied] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [lines, busy]);

  function start() {
    setMode("chat");
    setIntake(EMPTY_INTAKE);
    setLines([
      { role: "note", text: live ? "New chat · replies come from live AI" : "New chat · scripted demo (no API key)" },
      { role: "assistant", text: firm.chat.greeting },
    ]);
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function replayExample() {
    let state = EMPTY_INTAKE;
    const out: Line[] = [
      { role: "note", text: "Example conversation · scripted, not live AI" },
      { role: "assistant", text: firm.chat.greeting },
    ];
    for (const text of EXAMPLE) {
      const r = scriptedReply(state, text);
      state = r.state;
      out.push({ role: "visitor", text }, { role: "assistant", text: r.reply });
    }
    setMode("example");
    setLines(out);
    setIntake(state);
  }

  // Start with a fresh chat so the page shows something at rest.
  useEffect(() => start(), [live]);

  async function send(raw: string) {
    const text = raw.trim().slice(0, 1000);
    if (!text || busy || intake.complete || mode !== "chat") return;
    const withVisitor: Line[] = [...lines, { role: "visitor", text }];
    setLines(withVisitor);
    setInput("");

    if (!live) {
      const r = scriptedReply(intake, text);
      setIntake(r.state);
      setLines([...withVisitor, { role: "assistant", text: r.reply }]);
      return;
    }

    setBusy(true);
    try {
      // Send the conversation without notes or the opening greeting.
      const messages = withVisitor.filter((l): l is ChatMessage => l.role !== "note").slice(1).slice(-40);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, state: intake }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setIntake(data.state);
      setLines([...withVisitor, { role: "assistant", text: data.reply }]);
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : `Sorry, something went wrong. Please call ${firm.phone}.`;
      setLines([...withVisitor, { role: "note", text: msg }]);
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(intakeEmail(intake));
      setCopied("Copied");
    } catch {
      setCopied("Copy blocked");
    }
    setTimeout(() => setCopied(""), 1500);
  }

  const f = intake.fields;
  const showStarters = mode === "chat" && !lines.some((l) => l.role === "visitor");
  const priority =
    intake.fit === "refer"
      ? { text: "Refer out", cls: "refer" }
      : intake.priority === "high"
        ? { text: "High priority", cls: "high" }
        : intake.priority
          ? { text: `${intake.priority === "low" ? "Low" : "Normal"} priority`, cls: "normal" }
          : { text: "Not rated", cls: "" };

  return (
    <section aria-labelledby="chat-title">
      <div className="chat-top">
        <div>
          <h2 id="chat-title">Website chat</h2>
          <p className="intro">
            Visitors learn about the firm, leave contact details or ask for a person. It says it is AI, never gives legal
            advice or fees, and tells anyone in danger to call 911.
          </p>
        </div>
        <div className="tools" style={{ margin: 0 }}>
          <span className={`chip ${mode === "example" || !live ? "prepared" : "live"}`}>
            {mode === "example" ? "Scripted example" : live ? "Live AI" : "Scripted demo"}
          </span>
          <button type="button" onClick={replayExample}>
            Replay example
          </button>
          <button type="button" className="primary" onClick={start}>
            Start a new chat
          </button>
        </div>
      </div>

      <div className="panes">
        <section aria-label="Visitor view">
          <p className="pane-label">Visitor view · firm website</p>
          <div className="widget">
            <div className="w-head">
              <div className="logo" aria-hidden="true">
                {firm.initials}
              </div>
              <div>
                <strong>{firm.name}</strong>
                <small>{firm.location}</small>
              </div>
              <span className="online">AI assistant</span>
            </div>
            <div className="log" ref={logRef} aria-live="polite" aria-label="Conversation">
              {lines.map((l, i) => (
                <div key={i} className={`msg ${l.role}`}>
                  {l.role !== "note" && <span className="visually-hidden">{l.role === "visitor" ? "You: " : "Assistant: "}</span>}
                  {l.text}
                </div>
              ))}
              {busy && (
                <div className="typing" aria-label="Assistant is typing">
                  <span />
                  <span />
                  <span />
                </div>
              )}
            </div>
            {showStarters && (
              <div className="chips">
                {firm.chat.starters.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
            >
              <label htmlFor="chat-input" className="visually-hidden">
                Message
              </label>
              <input
                id="chat-input"
                ref={inputRef}
                value={input}
                maxLength={1000}
                autoComplete="off"
                disabled={busy || intake.complete || mode !== "chat"}
                placeholder={
                  mode !== "chat"
                    ? "Click “Start a new chat” to try it"
                    : intake.complete
                      ? "Chat finished. Start a new chat to try again."
                      : "Type your message…"
                }
                onChange={(e) => setInput(e.target.value)}
              />
              <button type="submit" className="primary" disabled={busy || !input.trim() || intake.complete || mode !== "chat"}>
                Send
              </button>
            </form>
            <p className="disclaimer">
              This assistant is AI, not a person or a lawyer, and can&apos;t give legal advice. In an emergency, call 911.
            </p>
          </div>
        </section>

        <section aria-label="Staff view">
          <p className="pane-label">Staff view · intake summary</p>
          <div className="sheet">
            <div className="sheet-head">
              <div>
                <h3 className="sheet-name">{f.name || "New website chat"}</h3>
                <p className="muted small" style={{ margin: 0 }}>
                  {f.matter ? `${f.matter} · ` : ""}AI-prepared from the chat. Check it before acting.
                </p>
              </div>
              <span className={`prio ${priority.cls}`}>{priority.text}</span>
            </div>
            <dl className="fields">
              {(Object.keys(FIELD_LABELS) as (keyof IntakeFields)[]).map((k) => (
                <div key={k}>
                  <dt>{FIELD_LABELS[k]}</dt>
                  <dd className={f[k] ? "" : "empty"}>{f[k] || "Not collected yet"}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3>Summary</h3>
              <p className={intake.summary ? "" : "muted"} style={{ margin: 0 }}>
                {intake.summary || "Fills in as the visitor answers."}
              </p>
            </div>
            <div>
              <h3>Next steps</h3>
              <ul className="checks">
                {nextSteps(intake).map((s, i) => (
                  <li key={i} className={s.kind}>
                    {s.text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="email">
              <div className="email-head">
                <h3>Email draft for the attorney</h3>
                <button type="button" onClick={copyEmail} disabled={!f.name && !f.matter}>
                  {copied || "Copy"}
                </button>
              </div>
              <pre>{intakeEmail(intake)}</pre>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
