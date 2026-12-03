"use client";

import { useRef, useState } from "react";
import { hasPrepared, hasSampleCase, preparedResult } from "@/lib/prepared";
import { findQuote } from "@/lib/quotes";
import {
  TASK_LABELS,
  applyAction,
  caseFileKey,
  copyText,
  exportText,
  lockStatus,
  originLabel,
  saveDraft,
  toReviewItems,
  type ReviewAction,
} from "@/lib/review";
import type { CaseDocument, LogEntry, Source, TaskId, TaskResult } from "@/lib/types";
import DocumentViewer from "./DocumentViewer";
import ReviewItemCard from "./ReviewItemCard";
import ReviewLog from "./ReviewLog";

const TEXT: Record<TaskId, { title: string; intro: string }> = {
  summary: {
    title: "Case summary",
    intro: "A timeline, the facts staff look up most, and documents the file mentions but doesn't contain.",
  },
  review: {
    title: "Agreement review",
    intro:
      "Blanks, facts that conflict between documents, and terms an attorney should check. The attorney decides what they mean.",
  },
  letter: {
    title: "Draft letter",
    intro: "A first draft of a client letter based only on the case file. Edit it here. An attorney signs the final letter.",
  },
};

type Props = {
  task: TaskId;
  docs: CaseDocument[];
  result: TaskResult | null;
  setResult: (r: TaskResult | null) => void;
  log: LogEntry[];
  addLog: (e: LogEntry) => void;
  goToCaseFile: () => void;
  live: boolean;
};

/** One AI paperwork task: run it, review each item against its source, then copy or export. */
export default function TaskView({ task, docs, result, setResult, log, addLog, goToCaseFile, live }: Props) {
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const [viewing, setViewing] = useState<Source | null>(null);
  const [pickedDoc, setPickedDoc] = useState<string>("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const { title, intro } = TEXT[task];
  const lock = result ? lockStatus(result.items) : { locked: true, reason: "There is nothing to review yet." };
  const reviewed = result ? result.items.filter((i) => i.status !== "pending").length : 0;
  const caseChanged = result && result.caseFileKey !== caseFileKey(docs);
  const sampleLoaded = hasSampleCase(docs);

  // Which document the right-hand panel shows, and what to highlight in it.
  const shownDoc = docs.find((d) => d.id === (viewing?.docId ?? pickedDoc)) ?? docs[0] ?? null;
  const highlight = viewing && shownDoc?.id === viewing.docId ? findQuote(shownDoc.text, viewing.quote) : null;

  function now() {
    return new Date().toISOString();
  }

  function loadPrepared() {
    if (!confirmReplace()) return;
    const r = preparedResult(task, docs);
    if (!r) return setError("Prepared examples only exist for the unchanged sample case.");
    setError("");
    setResult(r);
    setViewing(null);
    addLog({ at: now(), task, action: "Loaded prepared example" });
  }

  function confirmReplace(): boolean {
    if (result && result.items.some((i) => i.status !== "pending")) {
      return window.confirm("Replace the current results? Review decisions on them will be cleared from the screen.");
    }
    return true;
  }

  async function runLive() {
    if (busy || !confirmReplace()) return;
    setBusy(true);
    setError("");
    setNotice("");
    abort.current = new AbortController();
    addLog({ at: now(), task, action: "Started live AI run" });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, documents: docs }),
        signal: abort.current.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The live AI run failed.");
      setResult({
        task,
        origin: "live",
        model: data.model,
        createdAt: now(),
        caseFileKey: caseFileKey(docs),
        items: toReviewItems(task, data.items),
        notInFile: data.notInFile,
      });
      setViewing(null);
      addLog({ at: now(), task, action: `Live AI result received (${data.items.length} items)` });
    } catch (e) {
      const stopped = e instanceof DOMException && e.name === "AbortError";
      setError(stopped ? "Stopped. Earlier results, if any, are unchanged." : e instanceof Error ? e.message : "The live AI run failed.");
      addLog({ at: now(), task, action: stopped ? "Live AI run stopped" : "Live AI run failed" });
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  function act(itemId: string, action: ReviewAction) {
    if (!result) return;
    try {
      const out = applyAction(result, itemId, action, docs);
      setResult(out.result);
      addLog(out.entry);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
  }

  async function copy() {
    if (!result || lock.locked) return;
    try {
      await navigator.clipboard.writeText(copyText(result));
      setNotice("Approved work copied.");
      addLog({ at: now(), task, action: "Copied approved work" });
    } catch {
      setNotice("This browser blocked copying. Use Export instead.");
    }
  }

  function exportFile() {
    if (!result || lock.locked) return;
    const entry = { at: now(), task, action: "Exported approved work" };
    const text = exportText(result, docs, [...log, entry]);
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${task}-${entry.at.slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    addLog(entry);
    setNotice("Exported. Check your downloads.");
  }

  // Group items under their section headings, keeping the AI's order.
  const sections: { name: string; items: TaskResult["items"] }[] = [];
  for (const item of result?.items ?? []) {
    const last = sections[sections.length - 1];
    if (last && last.name === item.section) last.items.push(item);
    else sections.push({ name: item.section, items: [item] });
  }

  return (
    <section className="work" aria-labelledby={`${task}-title`}>
      <div>
        <h2 id={`${task}-title`}>{title}</h2>
        <p className="intro">{intro}</p>

        {docs.length === 0 ? (
          <div className="panel" style={{ marginTop: 16 }}>
            <p style={{ marginTop: 0 }}>The case file is empty.</p>
            <button type="button" className="primary" onClick={goToCaseFile}>
              Go to the case file
            </button>
          </div>
        ) : (
          <>
            <div className="tools">
              {live && (
                <button type="button" className="primary" onClick={runLive} disabled={busy}>
                  {busy ? "Running…" : result?.origin === "live" ? "Run live AI again" : "Run with live AI"}
                </button>
              )}
              {busy && (
                <button type="button" onClick={() => abort.current?.abort()}>
                  Stop
                </button>
              )}
              {hasPrepared(task) && (
                <button type="button" onClick={loadPrepared} disabled={!sampleLoaded || busy}>
                  {result ? "Reload prepared example" : "Show prepared example"}
                </button>
              )}
              {result && <span className={`chip ${result.origin}`}>{originLabel(result)}</span>}
            </div>
            {busy && (
              <p className="status" role="status">
                Claude is reading the case file. This can take up to a minute.
              </p>
            )}
            {!live && !sampleLoaded && (
              <p className="status">
                Prepared examples only exist for the unchanged sample case. Live AI (with an API key) works on any
                made-up documents.
              </p>
            )}
          </>
        )}

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        {result && (
          <>
            {caseChanged && (
              <p className="warn" role="note">
                The case file changed after this result was made. Quotes were re-checked against the current file, but new
                documents aren&apos;t covered.
              </p>
            )}
            <div className="tools">
              <span className="count" aria-live="polite">
                {reviewed} of {result.items.length} reviewed
              </span>
              <button type="button" className="primary" onClick={copy} disabled={lock.locked} aria-describedby={`${task}-lock`}>
                Copy approved work
              </button>
              <button type="button" onClick={exportFile} disabled={lock.locked} aria-describedby={`${task}-lock`}>
                Export (.txt)
              </button>
            </div>
            <p id={`${task}-lock`} className="status" aria-live="polite">
              {lock.locked ? `🔒 ${lock.reason}` : notice || "Unlocked: every item has been reviewed."}
            </p>

            {sections.map((s) => (
              <div key={s.name} className="section">
                {sections.length > 1 && <h3 className="section-title">{s.name}</h3>}
                <div className="items">
                  {s.items.map((item) => (
                    <ReviewItemCard
                      key={item.id}
                      item={item}
                      docs={docs}
                      letter={task === "letter"}
                      onAction={(a) => act(item.id, a)}
                      onDraft={(text) => result && setResult(saveDraft(result, item.id, text))}
                      onShowSource={(src) => setViewing(src)}
                    />
                  ))}
                </div>
              </div>
            ))}

            {result.notInFile.length > 0 && (
              <div className="section">
                <h3 className="section-title">Not in the file</h3>
                <p className="muted small" style={{ marginTop: 0 }}>
                  The AI was asked to say when the file doesn&apos;t answer something, instead of guessing.
                </p>
                <ul className="not-in-file">
                  {result.notInFile.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      <aside className="panel source" aria-label="Source documents">
        <h3>Source document</h3>
        {shownDoc ? (
          <>
            <label htmlFor={`${task}-doc`} className="visually-hidden">
              Choose a document
            </label>
            <select
              id={`${task}-doc`}
              value={shownDoc.id}
              onChange={(e) => {
                setPickedDoc(e.target.value);
                setViewing(null);
              }}
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.name}
                </option>
              ))}
            </select>
            <DocumentViewer doc={shownDoc} highlight={highlight && highlight.found ? highlight : null} />
          </>
        ) : (
          <p className="muted">No documents.</p>
        )}
        <ReviewLog log={log} task={task} />
      </aside>
    </section>
  );
}
