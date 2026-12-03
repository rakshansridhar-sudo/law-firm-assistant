"use client";

import { useState } from "react";
import { soundsLikeAdvice } from "@/lib/chat/rules";
import { checkSource, describeFailure } from "@/lib/quotes";
import type { ReviewAction } from "@/lib/review";
import type { CaseDocument, ReviewItem, Source } from "@/lib/types";

const STATUS_TEXT = { pending: "Needs review", approved: "Approved", rejected: "Rejected" } as const;

/**
 * One AI suggestion with its sources and the Approve / Edit / Reject / Undo
 * buttons. Sources whose quote can't be found are shown in red.
 */
export default function ReviewItemCard({
  item,
  docs,
  letter = false,
  onAction,
  onDraft,
  onShowSource,
}: {
  item: ReviewItem;
  docs: CaseDocument[];
  letter?: boolean; // the letter is edited in place, in a large box
  onAction: (action: ReviewAction) => void;
  onDraft: (text: string | undefined) => void;
  onShowSource: (source: Source) => void;
}) {
  const [editing, setEditing] = useState(item.draft !== undefined);
  const draft = item.draft ?? item.text;
  const setDraft = (text: string) => onDraft(text);
  const pending = item.status === "pending";
  const showEditor = pending && (editing || letter);
  const checks = item.sources.map((s) => ({ source: s, check: checkSource(docs, s) }));
  const failed = checks.filter((c) => !c.check.found);
  const docName = (id: string) => docs.find((d) => d.id === id)?.name ?? id;
  const titleId = `${item.id}-title`;

  function startEdit() {
    setDraft(item.text);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    onDraft(undefined);
  }

  function saveEdit() {
    onAction({ type: "edit", text: draft });
    setEditing(false);
  }

  function undo() {
    setEditing(false);
    onAction({ type: "undo" });
  }

  return (
    <article className={`item ${item.status}`} aria-labelledby={titleId}>
      <div className="item-head">
        <strong id={titleId}>{item.title}</strong>
        <span className={`state ${item.status}`}>
          {STATUS_TEXT[item.status]}
          {item.status === "approved" && item.edited && " with edits"}
        </span>
      </div>

      {showEditor ? (
        <textarea
          className={letter ? "letter" : undefined}
          value={draft}
          aria-label={`Edit ${item.title}`}
          onChange={(e) => setDraft(e.target.value)}
        />
      ) : (
        <p className="item-text">{item.text}</p>
      )}

      {soundsLikeAdvice(item.text) && (
        <div className="src-bad" role="note">
          <strong>This reads like legal advice or cites law.</strong> The AI isn&apos;t supposed to do that. An attorney
          should decide what to say.
        </div>
      )}

      <div className="sources" aria-label="Sources">
        {checks.map(({ source, check }, i) =>
          check.found ? (
            <button key={i} type="button" className="src" onClick={() => onShowSource(source)}>
              <span className="src-doc">
                {source.docId} · {docName(source.docId)}
              </span>
              <span className="src-quote">“{source.quote}”</span>
            </button>
          ) : (
            <div key={i} className="src-bad" role="note">
              <strong>Quote not found. Check this yourself.</strong> {describeFailure(check.reason)}
              <span className="src-quote">
                {source.docId}: “{source.quote}”
              </span>
            </div>
          ),
        )}
        {item.sources.length === 0 && (
          <div className="src-bad" role="note">
            <strong>No source given. Check this yourself.</strong>
          </div>
        )}
      </div>

      <div className="acts">
        {pending && !showEditor && (
          <>
            <button type="button" onClick={() => onAction({ type: "approve" })}>
              Approve{failed.length ? " anyway" : ""}
            </button>
            <button type="button" onClick={startEdit}>
              Edit
            </button>
            <button type="button" className="danger" onClick={() => onAction({ type: "reject" })}>
              Reject
            </button>
          </>
        )}
        {showEditor && (
          <>
            <button type="button" className="primary" onClick={saveEdit} disabled={!draft.trim()}>
              {draft.trim() === item.aiText ? "Approve" : "Save and approve"}
            </button>
            {draft !== item.aiText && (
              <button type="button" onClick={() => setDraft(item.aiText)}>
                Reset to AI version
              </button>
            )}
            {letter ? (
              <button type="button" className="danger" onClick={() => onAction({ type: "reject" })}>
                Reject
              </button>
            ) : (
              <button type="button" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </>
        )}
        {!pending && (
          <button type="button" onClick={undo}>
            Undo
          </button>
        )}
      </div>
    </article>
  );
}
