"use client";

import { useState } from "react";
import type { CaseDocument } from "@/lib/types";
import CaseFile from "./CaseFile";

/**
 * The staff workspace. All case data lives in this component's memory (React
 * state). Nothing is saved, so refreshing the page clears everything.
 */
const VIEWS = [{ id: "case", label: "Case file" }] as const;
type ViewId = (typeof VIEWS)[number]["id"];

export default function Workspace() {
  const [view, setView] = useState<ViewId>("case");
  const [docs, setDocs] = useState<CaseDocument[]>([]);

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
      {view === "case" && <CaseFile docs={docs} setDocs={setDocs} />}
    </>
  );
}
