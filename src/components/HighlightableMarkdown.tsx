"use client";

import { useEffect, useRef } from "react";
import Markdown from "./Markdown";
import type { Highlight } from "@/lib/types";

const HL_NAME = "qb-hl";

/** Character offset of (node, offset) inside root's text content. */
function offsetOf(root: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(root, 0);
  r.setEnd(node, offset);
  return r.toString().length;
}

function rangeFor(root: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let startNode: Text | null = null;
  let startOff = 0;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const len = n.data.length;
    if (!startNode && start < pos + len) {
      startNode = n;
      startOff = start - pos;
    }
    if (startNode && end <= pos + len) {
      const r = document.createRange();
      r.setStart(startNode, startOff);
      r.setEnd(n, end - pos);
      return r;
    }
    pos += len;
  }
  return null;
}

function merge(list: Highlight[]): Highlight[] {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const out: Highlight[] = [];
  for (const h of sorted) {
    const last = out[out.length - 1];
    if (last && h.start <= last.end) last.end = Math.max(last.end, h.end);
    else out.push({ ...h });
  }
  return out;
}

/**
 * Markdown whose text can be highlighted by selecting it; clicking a highlight removes it.
 * Highlights are painted with the CSS Custom Highlight API so React's DOM is never mutated.
 */
export default function HighlightableMarkdown({
  md,
  highlights,
  onChange,
}: {
  md: string;
  highlights: Highlight[];
  onChange: (next: Highlight[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || typeof CSS === "undefined" || !("highlights" in CSS)) return;
    const ranges = highlights.map((h) => rangeFor(root, h.start, h.end)).filter((r): r is Range => !!r);
    CSS.highlights.set(HL_NAME, new window.Highlight(...ranges));
    return () => {
      CSS.highlights.delete(HL_NAME);
    };
  }, [highlights, md]);

  function onMouseUp() {
    const root = ref.current;
    const sel = window.getSelection();
    if (!root || !sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return;

    if (r.collapsed) {
      const pos = offsetOf(root, r.startContainer, r.startOffset);
      const hit = highlights.find((h) => pos > h.start && pos < h.end);
      if (hit) onChange(highlights.filter((h) => h !== hit));
      return;
    }
    const start = offsetOf(root, r.startContainer, r.startOffset);
    const end = offsetOf(root, r.endContainer, r.endOffset);
    if (end - start < 1) return;
    onChange(merge([...highlights, { start, end }]));
    sel.removeAllRanges();
  }

  return (
    <div ref={ref} onMouseUp={onMouseUp} className="select-text">
      <Markdown>{md}</Markdown>
    </div>
  );
}
