"use client";

import { useRef, useState } from "react";
import { LIMITS, allowedExtension, checkNewDocument, cleanText } from "@/lib/limits";
import { SAMPLE_DOCUMENTS } from "@/lib/sample-case";
import type { CaseDocument } from "@/lib/types";
import DocumentViewer from "./DocumentViewer";

type Props = {
  docs: CaseDocument[];
  setDocs: (docs: CaseDocument[]) => void;
};

/** Next free id: D1, D2, ... */
function nextId(docs: CaseDocument[]): string {
  const max = docs.reduce((n, d) => Math.max(n, Number(d.id.slice(1)) || 0), 0);
  return `D${max + 1}`;
}

/**
 * Case file screen: load the fictional sample case, or add made-up documents
 * by pasting text or uploading a .txt, .docx or text-based .pdf file.
 */
export default function CaseFile({ docs, setDocs }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const selected = docs.find((d) => d.id === selectedId) ?? docs[0] ?? null;
  const totalChars = docs.reduce((n, d) => n + d.text.length, 0);

  function add(doc: Omit<CaseDocument, "id">) {
    const problem = checkNewDocument(docs, doc.text);
    if (problem) {
      setError(problem);
      return false;
    }
    const withId = { ...doc, id: nextId(docs) };
    setDocs([...docs, withId]);
    setSelectedId(withId.id);
    setError("");
    return true;
  }

  function switchMode(next: "paste" | "upload") {
    setMode(next);
    setError("");
  }

  function loadSample() {
    if (docs.length && !window.confirm("Replace the current case file with the sample case?")) return;
    setDocs(SAMPLE_DOCUMENTS);
    setSelectedId("D1");
    setError("");
  }

  function onPaste(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = cleanText(text);
    if (!name.trim()) return setError("Give the document a name.");
    if (add({ name: name.trim(), fileName: "Pasted text", text: cleaned, origin: "pasted" })) {
      setName("");
      setText("");
    }
  }

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return setError("Choose a file first.");
    // Quick checks here; the server checks again.
    if (!allowedExtension(file.name)) return setError("Only .txt, .docx and .pdf files can be added.");
    if (file.size > LIMITS.maxFileBytes) return setError("That file is larger than 2 MB.");
    if (docs.length >= LIMITS.maxDocuments) return setError(`A case file can hold up to ${LIMITS.maxDocuments} documents.`);

    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) return setError(data.error ?? "That file could not be read.");
      const docName = name.trim() || file.name.replace(/\.[^.]+$/, "");
      if (add({ name: docName.slice(0, LIMITS.maxNameChars), fileName: file.name, text: data.text, origin: "uploaded" })) {
        setName("");
        if (fileInput.current) fileInput.current.value = "";
      }
    } catch {
      setError("The upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function clearAll() {
    if (!window.confirm("Clear the whole case file?")) return;
    setDocs([]);
    setSelectedId(null);
  }

  function remove(id: string) {
    const doc = docs.find((d) => d.id === id);
    if (!doc || !window.confirm(`Remove “${doc.name}” from the case file?`)) return;
    setDocs(docs.filter((d) => d.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  return (
    <section className="work" aria-labelledby="case-title">
      <div>
        <h2 id="case-title">Case file</h2>
        <p className="intro">
          Load the fictional sample case, or add made-up documents. Everything stays in this browser tab and is cleared
          when you refresh.
        </p>
        <div className="tools">
          <button type="button" className="primary" onClick={loadSample}>
            Load sample case (Carter)
          </button>
          {docs.length > 0 && (
            <button
              type="button"
              className="danger"
              onClick={clearAll}
            >
              Clear case file
            </button>
          )}
          <span className="muted small">
            {docs.length} of {LIMITS.maxDocuments} documents · {totalChars.toLocaleString()} of{" "}
            {LIMITS.maxTotalChars.toLocaleString()} characters
          </span>
        </div>

        {docs.length === 0 ? (
          <p className="status">No documents yet.</p>
        ) : (
          <ul className="doc-list" aria-label="Documents in the case file">
            {docs.map((d) => (
              <li key={d.id} aria-current={selected?.id === d.id ? "true" : undefined}>
                <div className="doc-meta">
                  <strong>
                    {d.id} · {d.name}
                  </strong>
                  <span>
                    {d.fileName} · {d.origin === "sample" ? "sample case" : d.origin} ·{" "}
                    {d.text.length.toLocaleString()} characters
                  </span>
                </div>
                <div className="row-actions">
                  <button type="button" onClick={() => setSelectedId(d.id)} aria-label={`View ${d.name}`}>
                    View
                  </button>
                  <button type="button" className="danger" onClick={() => remove(d.id)} aria-label={`Remove ${d.name}`}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="panel" style={{ marginTop: 20 }}>
          <h3>Add a made-up document</h3>
          <p className="muted small" style={{ marginTop: 0 }}>
            Never use real client information. Text-based PDFs only (scans can&apos;t be read in version 1). Up to 2 MB
            per file.
          </p>
          <div className="segmented" role="group" aria-label="How to add">
            <button type="button" aria-pressed={mode === "paste"} onClick={() => switchMode("paste")}>
              Paste text
            </button>
            <button type="button" aria-pressed={mode === "upload"} onClick={() => switchMode("upload")}>
              Upload file
            </button>
          </div>

          <form className="add-form" onSubmit={mode === "paste" ? onPaste : onUpload}>
            <div>
              <label htmlFor="doc-name">Document name{mode === "upload" && " (optional)"}</label>
              <input
                id="doc-name"
                value={name}
                maxLength={LIMITS.maxNameChars}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {mode === "paste" ? (
              <div>
                <label htmlFor="doc-text">Text</label>
                <textarea
                  id="doc-text"
                  value={text}
                  maxLength={LIMITS.maxDocumentChars}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="doc-file">File (.txt, .docx or .pdf)</label>
                <input
                  id="doc-file"
                  ref={fileInput}
                  type="file"
                  accept=".txt,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                />
              </div>
            )}
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            <div>
              <button type="submit" disabled={busy}>
                {busy ? "Reading file…" : "Add to case file"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <aside className="panel source" aria-label="Document text">
        <h3>{selected ? selected.name : "Document text"}</h3>
        {selected ? <DocumentViewer doc={selected} /> : <p className="muted">Choose a document to read it here.</p>}
      </aside>
    </section>
  );
}
