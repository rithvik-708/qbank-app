"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flag, RotateCcw, Target, XCircle } from "lucide-react";
import ImageGallery from "@/components/ImageGallery";
import Markdown from "@/components/Markdown";
import { splitObjective } from "@/lib/explanation";
import type { AnswerStats, Media } from "@/lib/types";

type Shown = {
  id: number;
  external_qid: string | null;
  subject: string | null;
  system_tag: string | null;
  stem_md: string;
  options: { label: string; text: string }[];
  stemMedia: Media[];
};

type Result = {
  isCorrect: boolean;
  correctLabel: string | null;
  explanation: string | null;
  media: Media[];
  stats: AnswerStats | null;
};

/** Answer choices are plain text, but some carry *italic* gene names. */
function inlineItalics(text: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith("*") && part.endsWith("*") ? <em key={i}>{part.slice(1, -1)}</em> : part,
  );
}

export default function BankQuestion({ q, last, flagged: initialFlag }: { q: Shown; last: boolean | null; flagged: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [flagged, setFlagged] = useState(initialFlag);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(Date.now());

  async function submit() {
    if (!selected || result || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/bank/${q.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label: selected, timeSec: (Date.now() - started.current) / 1000 }),
    });
    const d = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) return setError(d?.error ?? `Couldn't save (HTTP ${res.status})`);
    setResult(d);
  }

  function retry() {
    setSelected(null);
    setResult(null);
    started.current = Date.now();
  }

  async function toggleFlag() {
    const next = !flagged;
    setFlagged(next);
    const res = await fetch(`/api/bank/${q.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ flagged: next }),
    });
    if (!res.ok) {
      setFlagged(!next);
      setError("Couldn't update the flag.");
    }
  }

  // Keys: A–E / 1–5 select, Enter submit, F flag.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toUpperCase();
      const byNum = /^[1-9]$/.test(k) ? q.options[Number(k) - 1]?.label : undefined;
      const label = byNum ?? q.options.find((o) => o.label === k)?.label;
      if (label && !result) setSelected(label);
      else if (e.key === "Enter") void submit();
      else if (k === "F") void toggleFlag();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const { body, objective } = splitObjective(result?.explanation ?? null);
  const stats = result?.stats;

  return (
    <article className="card space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        <span className="font-mono">ID {q.external_qid ?? q.id}</span>
        <span>{[q.subject, q.system_tag].filter(Boolean).join(" · ")}</span>
        {last != null && !result && (
          <span className={last ? "text-green-600" : "text-red-600"}>last answered {last ? "correctly" : "incorrectly"}</span>
        )}
        <button className={`btn btn-ghost ml-auto px-2 py-1 text-xs ${flagged ? "text-orange-600" : ""}`} onClick={() => void toggleFlag()} title="Flag (F)">
          <Flag className={`h-4 w-4 ${flagged ? "fill-orange-500" : ""}`} /> {flagged ? "Flagged" : "Flag"}
        </button>
      </div>

      <Markdown>{q.stem_md}</Markdown>
      <ImageGallery media={q.stemMedia} />

      <ul className="divide-y divide-slate-200 rounded border border-slate-300 dark:divide-zinc-800 dark:border-zinc-700">
        {q.options.map((o) => {
          const isSel = selected === o.label;
          const isRight = result && o.label === result.correctLabel;
          let style = result ? "cursor-default" : "cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900";
          if (isSel) style += " bg-sky-50 dark:bg-sky-950/40";
          if (isRight) style = "bg-green-50 dark:bg-green-950/30";
          else if (result && isSel) style = "bg-red-50 dark:bg-red-950/30";
          const pct = stats?.total ? Math.round(((stats.counts[o.label] ?? 0) / stats.total) * 100) : null;
          return (
            <li key={o.label}>
              <div
                role="radio"
                aria-checked={isSel}
                tabIndex={0}
                onClick={() => !result && setSelected(o.label)}
                className={`flex items-start gap-3 px-3 py-2.5 transition-colors ${style}`}
              >
                {isRight ? (
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                ) : result && isSel ? (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                ) : (
                  <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${isSel ? "border-sky-600 bg-sky-600" : "border-zinc-400"}`} />
                )}
                <span className="font-semibold">{o.label}.</span>
                <span className="flex-1">{inlineItalics(o.text)}</span>
                {pct != null && <span className="text-xs text-zinc-500 tabular-nums">{pct}%</span>}
              </div>
            </li>
          );
        })}
      </ul>

      {!result ? (
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" onClick={() => void submit()} disabled={!selected || busy}>{busy ? "Checking…" : "Submit"}</button>
          <span className="text-xs text-zinc-500">Keys: A–E / 1–5 select · Enter submit · F flag</span>
        </div>
      ) : (
        <div className="space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className={`flex items-center rounded-lg px-4 py-3 font-semibold ${result.isCorrect ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"}`}>
            {result.isCorrect ? "Correct" : "Incorrect"} · Correct answer: {result.correctLabel ?? "?"}
            <button className="btn btn-ghost ml-auto px-2 py-1 text-xs font-normal" onClick={retry}><RotateCcw className="h-3.5 w-3.5" /> Try again</button>
          </div>
          {stats && stats.total > 0 && (
            <p className="text-xs text-zinc-500">
              {Math.round(((stats.counts[result.correctLabel ?? ""] ?? 0) / stats.total) * 100)}% of {stats.total} answer{stats.total === 1 ? "" : "s"} chose the correct option.
            </p>
          )}
          {body ? <Markdown>{body}</Markdown> : !objective && <p className="text-zinc-500">No explanation available.</p>}
          {objective && (
            <div className="rounded-lg border border-sky-300 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/40">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-sky-800 dark:text-sky-300">
                <Target className="h-4 w-4" /> Educational objective
              </div>
              <Markdown>{objective}</Markdown>
            </div>
          )}
          <ImageGallery media={result.media} />
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </article>
  );
}
