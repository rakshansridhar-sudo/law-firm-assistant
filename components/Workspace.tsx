"use client";

import { useEffect, useState } from "react";
import type { CaseDocument, LogEntry, TaskId, TaskResult } from "@/lib/types";

type LiveStatus = { checked: boolean; live: boolean; model: string | null };
import CaseFile from "./CaseFile";
import ChatView from "./ChatView";
import TaskView from "./TaskView";

/**
 * The staff workspace. All case data lives in this component's memory (React
 * state). Nothing is saved, so refreshing the page clears everything.
 */
const VIEWS = [
  { id: "case", label: "Case file" },
  { id: "summary", label: "Case summary" },
  { id: "review", label: "Agreement review" },
  { id: "letter", label: "Draft letter" },
  { id: "chat", label: "Website chat" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

export default function Workspace() {
  const [view, setView] = useState<ViewId>("case");
  const [docs, setDocs] = useState<CaseDocument[]>([]);
  const [results, setResults] = useState<Partial<Record<TaskId, TaskResult>>>({});
  const [log, setLog] = useState<LogEntry[]>([]);

  // Ask the server once whether live AI is on (an API key is set).
  const [status, setStatus] = useState<LiveStatus>({ checked: false, live: false, model: null });
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s: { live: boolean; model: string | null }) => setStatus({ checked: true, ...s }))
      .catch(() => setStatus({ checked: true, live: false, model: null }));
  }, []);

  const addLog = (entry: LogEntry) => setLog((prev) => [...prev, entry]);
  const setResult = (task: TaskId) => (r: TaskResult | null) =>
    setResults((prev) => {
      const next = { ...prev };
      if (r) next[task] = r;
      else delete next[task];
      return next;
    });

  return (
    <>
      <p className="mode-line">
        <span className={`chip ${status.live ? "live" : "prepared"}`}>
          {!status.checked ? "Checking for live AI…" : status.live ? `Live AI on · ${status.model}` : "Demo mode · no API key"}
        </span>{" "}
        <span className="muted small">
          {status.live
            ? "Results come from Claude and are labelled “Live AI result”."
            : "Only prepared examples for the sample case are available."}
        </span>
      </p>
      <nav className="nav" aria-label="Tasks">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={view === v.id ? "page" : undefined}
            onClick={() => setView(v.id)}
          >
            {v.label}
          </button>
        ))}
      </nav>
      {/* The chat stays mounted (just hidden) so a conversation survives switching tabs. */}
      <div hidden={view !== "chat"}>
        <ChatView live={status.live} />
      </div>
      {view === "chat" ? null : view === "case" ? (
        <CaseFile docs={docs} setDocs={setDocs} />
      ) : (
        <TaskView
          key={view}
          task={view}
          docs={docs}
          result={results[view] ?? null}
          setResult={setResult(view)}
          log={log}
          addLog={addLog}
          goToCaseFile={() => setView("case")}
          live={status.live}
        />
      )}
    </>
  );
}
