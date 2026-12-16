"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Layers } from "lucide-react";

/** Shows "Add to Notebook" / "Make Flashcard" over a text selection inside its children. */
export default function SelectionActions({ children, onNotebook, onFlashcard }: {
  children: React.ReactNode;
  onNotebook: (text: string) => void;
  onFlashcard: (text: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<{ x: number; y: number; text: string } | null>(null);

  useEffect(() => {
    const clear = () => setPop(null);
    window.addEventListener("scroll", clear, true);
    return () => window.removeEventListener("scroll", clear, true);
  }, []);

  function onMouseUp() {
    // Let the browser finish updating the selection first.
    setTimeout(() => {
      const sel = window.getSelection();
      const root = ref.current;
      if (!sel || sel.isCollapsed || !sel.rangeCount || !root) return setPop(null);
      const r = sel.getRangeAt(0);
      if (!root.contains(r.commonAncestorContainer)) return setPop(null);
      const text = sel.toString().trim();
      if (!text) return setPop(null);
      const box = r.getBoundingClientRect();
      setPop({ x: Math.min(window.innerWidth - 260, Math.max(8, box.left + box.width / 2 - 125)), y: Math.max(8, box.top - 44), text });
    }, 0);
  }

  const act = (fn: (t: string) => void) => () => {
    if (!pop) return;
    fn(pop.text);
    setPop(null);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div ref={ref} onMouseUp={onMouseUp} className="relative">
      {children}
      {pop && (
        <div
          className="fixed z-40 flex gap-1 rounded-lg border border-zinc-300 bg-white p-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: pop.x, top: pop.y }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button className="btn btn-ghost py-1 text-xs" onClick={act(onNotebook)}><BookmarkPlus className="h-4 w-4" /> Add to Notebook</button>
          <button className="btn btn-ghost py-1 text-xs" onClick={act(onFlashcard)}><Layers className="h-4 w-4" /> Make Flashcard</button>
        </div>
      )}
    </div>
  );
}
