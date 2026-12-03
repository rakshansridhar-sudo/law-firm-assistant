"use client";

import { useState } from "react";
import type { CaseDocument, LogEntry, TaskId, TaskResult } from "@/lib/types";
import CaseFile from "./CaseFile";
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
] as const;
type ViewId = (typeof VIEWS)[number]["id"];

export default function Workspace() {
  const [view, setView] = useState<ViewId>("case");
  const [docs, setDocs] = useState<CaseDocument[]>([]);
  const [results, setResults] = useState<Partial<Record<TaskId, TaskResult>>>({});
  const [log, setLog] = useState<LogEntry[]>([]);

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
      {view === "case" ? (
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
        />
      )}
    </>
  );
}
