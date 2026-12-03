"use client";

import { useEffect, useRef } from "react";
import type { CaseDocument } from "@/lib/types";

/**
 * Shows one document's text, paragraph by paragraph. If `highlight` is given
 * (character positions in the text), that exact passage is marked and
 * scrolled into view.
 */
export default function DocumentViewer({
  doc,
  highlight,
}: {
  doc: CaseDocument;
  highlight?: { start: number; end: number } | null;
}) {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    markRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [doc.id, highlight?.start, highlight?.end]);

  // Split into paragraphs but remember where each one starts in the full text.
  const paragraphs: { start: number; text: string }[] = [];
  const re = /[^\n]+(?:\n(?!\n)[^\n]*)*/g;
  for (let m = re.exec(doc.text); m; m = re.exec(doc.text)) paragraphs.push({ start: m.index, text: m[0] });

  let markPlaced = false;
  return (
    <div>
      <p className="file-name">
        {doc.id} · {doc.fileName}
      </p>
      {paragraphs.map((para) => {
        const end = para.start + para.text.length;
        if (!highlight || highlight.end <= para.start || highlight.start >= end) {
          return (
            <p key={para.start} className="para">
              {para.text}
            </p>
          );
        }
        const from = Math.max(0, highlight.start - para.start);
        const to = Math.min(para.text.length, highlight.end - para.start);
        const first = !markPlaced;
        markPlaced = true;
        return (
          <p key={para.start} className="para">
            {para.text.slice(0, from)}
            <mark ref={first ? markRef : undefined}>{para.text.slice(from, to)}</mark>
            {para.text.slice(to)}
          </p>
        );
      })}
    </div>
  );
}
