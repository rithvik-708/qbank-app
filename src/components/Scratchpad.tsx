"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

/** Block-wide notes, saved to the session a second after typing stops. */
export default function Scratchpad({ sessionId, initial, onClose }: { sessionId: string; initial: string; onClose: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(text);
  latest.current = text;

  const save = async (value: string) => {
    setState("saving");
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scratchpad: value }),
        keepalive: true,
      });
      setState(res.ok ? "saved" : "error");
    } catch {
      setState("error");
    }
  };

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      void save(latest.current);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <aside data-qb-panel className="fixed bottom-0 right-0 top-0 z-40 flex w-full max-w-sm flex-col border-l border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
      <div className="flex items-center gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
        <h2 className="font-semibold">Scratchpad</h2>
        <span className="text-xs text-zinc-500">{state === "saving" ? "Saving…" : state === "error" ? "Not saved" : "Saved"}</span>
        <button className="btn btn-ghost ml-auto" onClick={() => onClose(latest.current)} aria-label="Close scratchpad"><X className="h-4 w-4" /></button>
      </div>
      <textarea
        autoFocus
        className="flex-1 resize-none bg-transparent p-3 font-mono text-sm outline-none"
        placeholder="Notes for this block: calculations, differentials, things to look up…"
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            timer.current = null;
            void save(v);
          }, 1000);
        }}
      />
    </aside>
  );
}
