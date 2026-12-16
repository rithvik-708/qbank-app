"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AArrowDown, AArrowUp, BarChart3, Calculator as CalculatorIcon, Check, ChevronLeft, ChevronRight, Clock, FlaskConical, Flag,
  Maximize, Minimize, NotebookPen, PanelLeftClose, PanelLeftOpen, Square, Target, X, XCircle,
} from "lucide-react";
import Calculator from "@/components/Calculator";
import FlashcardDialog, { type CardDraft } from "@/components/FlashcardDialog";
import SaveToNotebookDialog from "@/components/SaveToNotebookDialog";
import Scratchpad from "@/components/Scratchpad";
import SelectionActions from "@/components/SelectionActions";
import { splitObjective } from "@/lib/explanation";
import HighlightableMarkdown from "@/components/HighlightableMarkdown";
import ImageGallery from "@/components/ImageGallery";
import LabValuesModal from "@/components/LabValuesModal";
import Markdown from "@/components/Markdown";
import ThemeToggle from "@/components/ThemeToggle";
import type { AnswerStats, Attempt, Highlight, Media, Question } from "@/lib/types";

type Props = {
  sessionId: string;
  mode: "tutor" | "timed";
  durationSec: number | null;
  review: boolean;
  questions: Question[];
  attempts: Attempt[];
  initialIndex: number;
  scratchpad: string;
  stats: Record<number, AnswerStats>;
  examId: string | null;
};

const FONT_KEY = "qb-font-px";
const FONT_MIN = 13;
const FONT_MAX = 20;

type PatchBody = {
  selectedLabel?: string | null;
  isFlagged?: boolean;
  crossedOutLabels?: string[];
  highlights?: Highlight[];
  timeDeltaSec?: number;
};

const blank = (question_id: number): Attempt => ({
  question_id,
  selected_label: null,
  is_correct: null,
  is_flagged: false,
  crossed_out_labels: [],
  highlights_json: [],
  time_spent_sec: 0,
});

function fmt(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

export default function QuizRunner({
  sessionId, mode, durationSec, review, questions, attempts: initial, initialIndex, scratchpad, stats: initialStats, examId,
}: Props) {
  const router = useRouter();
  const [idx, setIdx] = useState(initialIndex);
  const [attempts, setAttempts] = useState<Record<number, Attempt>>(() =>
    Object.fromEntries(initial.map((a) => [a.question_id, a])),
  );
  const [pending, setPending] = useState<Record<number, string | null>>({});
  const [railOpen, setRailOpen] = useState(true);
  const [leftPct, setLeftPct] = useState(50);
  const [labsOpen, setLabsOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  const [padText, setPadText] = useState(scratchpad);
  const [stats, setStats] = useState(initialStats);
  const [fontPx, setFontPx] = useState(15);
  const [fullscreen, setFullscreen] = useState(false);
  const [noteSnippet, setNoteSnippet] = useState<string | null>(null);
  const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const unsaved = useRef(0); // seconds on the current question not yet sent to the server
  const splitRef = useRef<HTMLDivElement>(null);
  const q = questions[idx];
  const a = attempts[q.id] ?? blank(q.id);
  const qidRef = useRef(q.id);
  qidRef.current = q.id;

  const live = !review && !ending;
  const submitted = mode === "tutor" && !!a.selected_label;
  const revealed = review || submitted;
  const selected = revealed || mode === "timed" ? a.selected_label : (pending[q.id] ?? null);

  const totalSpent = useMemo(() => Object.values(attempts).reduce((s, x) => s + (x.time_spent_sec || 0), 0), [attempts]) + unsaved.current;
  const qSpent = (a.time_spent_sec || 0) + unsaved.current;
  const remaining = durationSec != null ? durationSec - totalSpent : null;

  // ─── persistence ───
  const patch = useCallback(
    async (questionId: number, body: PatchBody, keepalive = false) => {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/attempt`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ questionId, ...body }),
          keepalive,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
        // Server is authoritative for the answer and its correctness; local state for the rest.
        if (data?.stats) setStats((prev) => ({ ...prev, [questionId]: data.stats }));
        if (data?.attempt && "selectedLabel" in body) {
          setAttempts((prev) => ({
            ...prev,
            [questionId]: { ...(prev[questionId] ?? blank(questionId)), selected_label: data.attempt.selected_label, is_correct: data.attempt.is_correct },
          }));
        }
        setError(null);
        return data?.attempt as Attempt | undefined;
      } catch (e) {
        setError(`Couldn't save: ${(e as Error).message}`);
      }
    },
    [sessionId],
  );

  const update = useCallback((questionId: number, change: Partial<Attempt>) => {
    setAttempts((prev) => ({ ...prev, [questionId]: { ...(prev[questionId] ?? blank(questionId)), ...change } }));
  }, []);

  const flushTime = useCallback(
    (questionId: number | undefined, keepalive = false) => {
      const d = unsaved.current;
      if (!questionId || d <= 0) return;
      unsaved.current = 0;
      setAttempts((prev) => {
        const cur = prev[questionId] ?? blank(questionId);
        return { ...prev, [questionId]: { ...cur, time_spent_sec: (cur.time_spent_sec || 0) + d } };
      });
      void patch(questionId, { timeDeltaSec: d }, keepalive);
    },
    [patch],
  );

  // ─── actions ───
  const go = useCallback(
    (i: number) => {
      if (i < 0 || i >= questions.length || i === idx) return;
      if (live) flushTime(q.id);
      setIdx(i);
      if (review) {
        const url = new URL(window.location.href);
        url.searchParams.set("q", String(i + 1));
        window.history.replaceState(null, "", url);
      }
    },
    [questions.length, idx, live, flushTime, q.id, review],
  );

  const select = useCallback(
    (label: string) => {
      if (revealed || !live) return;
      if (mode === "tutor") {
        setPending((p) => ({ ...p, [q.id]: label }));
      } else {
        update(q.id, { selected_label: label });
        void patch(q.id, { selectedLabel: label });
      }
    },
    [revealed, live, mode, q.id, update, patch],
  );

  const toggleCross = useCallback(
    (label: string) => {
      const cur = a.crossed_out_labels ?? [];
      const next = cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label];
      update(q.id, { crossed_out_labels: next });
      void patch(q.id, { crossedOutLabels: next });
    },
    [a.crossed_out_labels, q.id, update, patch],
  );

  const toggleFlag = useCallback(() => {
    const next = !a.is_flagged;
    update(q.id, { is_flagged: next });
    void patch(q.id, { isFlagged: next });
  }, [a.is_flagged, q.id, update, patch]);

  const setHighlights = useCallback(
    (next: Highlight[]) => {
      update(q.id, { highlights_json: next });
      void patch(q.id, { highlights: next });
    },
    [q.id, update, patch],
  );

  const submit = useCallback(async () => {
    if (!live) return;
    if (mode === "tutor") {
      if (submitted || !selected) return;
      flushTime(q.id);
      await patch(q.id, { selectedLabel: selected });
    } else if (selected) {
      go(idx + 1);
    }
  }, [live, mode, submitted, selected, flushTime, q.id, patch, go, idx]);

  const endBlock = useCallback(
    async (auto = false) => {
      if (review) {
        router.push(examId ? `/exams/${examId}` : `/quiz/${sessionId}/review`);
        return;
      }
      const unanswered = questions.filter((x) => !attempts[x.id]?.selected_label).length;
      if (!auto && !window.confirm(unanswered ? `End block? ${unanswered} question(s) are unanswered.` : "End this block?")) return;
      setEnding(true);
      flushTime(qidRef.current);
      const res = await fetch(`/api/sessions/${sessionId}/complete`, { method: "POST" });
      const done = await res.json().catch(() => null);
      if (!res.ok) {
        setEnding(false);
        setError("Couldn't end the block. Try again.");
        return;
      }
      router.push(done?.url ?? `/quiz/${sessionId}/review`);
      router.refresh();
    },
    [review, questions, attempts, flushTime, sessionId, router, examId],
  );

  // ─── timer ───
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      unsaved.current += 1;
      setTick((n) => n + 1);
      if (unsaved.current >= 15) flushTime(qidRef.current);
    }, 1000);
    const onHide = () => document.visibilityState === "hidden" && flushTime(qidRef.current, true);
    const onUnload = () => flushTime(qidRef.current, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onUnload);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onUnload);
    };
  }, [live, flushTime]);

  useEffect(() => {
    if (live && remaining != null && remaining <= 0) void endBlock(true);
  }, [live, remaining, endBlock]);

  // ─── keyboard ───
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.ctrlKey || e.metaKey || e.altKey || labsOpen) return;
    if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
    if (document.querySelector("[data-qb-dialog]") || t?.closest?.("[data-qb-panel]")) return;
    if (document.querySelector(".yarl__root")) return; // lightbox owns the keyboard
    const k = e.key;
    if (k === "ArrowRight") return go(idx + 1);
    if (k === "ArrowLeft") return go(idx - 1);
    if (k === "Enter") {
      e.preventDefault();
      return void submit();
    }
    if (k === "f" || k === "F") return toggleFlag();
    const labels = q.options_json.map((o) => o.label);
    if (/^[1-9]$/.test(k) && labels[Number(k) - 1]) return select(labels[Number(k) - 1]);
    if (/^[a-eA-E]$/.test(k) && labels.includes(k.toUpperCase())) return select(k.toUpperCase());
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ─── font size + full screen ───
  useEffect(() => {
    const saved = Number(localStorage.getItem(FONT_KEY));
    if (saved >= FONT_MIN && saved <= FONT_MAX) setFontPx(saved);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const changeFont = (d: number) =>
    setFontPx((px) => {
      const next = Math.min(FONT_MAX, Math.max(FONT_MIN, px + d));
      try {
        localStorage.setItem(FONT_KEY, String(next));
      } catch {}
      return next;
    });
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  // ─── resizable split ───
  function startDrag(e: React.PointerEvent) {
    e.preventDefault();
    const box = splitRef.current?.getBoundingClientRect();
    if (!box) return;
    const move = (ev: PointerEvent) => setLeftPct(Math.min(75, Math.max(25, ((ev.clientX - box.left) / box.width) * 100)));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const media = q.media_json ?? [];
  const stemMedia = media.filter((m) => m.placement === "stem");
  const explMedia = media.filter((m) => m.placement !== "stem");
  const correctLabel = q.options_json.find((o) => o.is_correct)?.label;
  const qStats = revealed ? stats[q.id] : undefined;
  const { body: explanationBody, objective } = splitObjective(q.explanation_md);
  const source = {
    questionId: q.id,
    label: `Question ${q.external_qid ?? q.id}`,
    href: `/quiz/${sessionId}?q=${idx + 1}`,
    subject: q.subject,
  };
  const imageMd = (m: Media) => `![${m.caption || "Exhibit"}](${m.url})${m.caption ? `\n\n*${m.caption}*` : ""}`;

  return (
    <div className="flex h-screen flex-col">
      {/* ── exam header ── */}
      <header className="qb-bar flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5">
        <button className="qb-tool" onClick={() => setRailOpen((o) => !o)} title="Toggle question list">
          {railOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
          <span className="hidden sm:block">List</span>
        </button>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold">Item {idx + 1} of {questions.length}</div>
          <div className="text-[11px] text-white/70">Question Id: {q.external_qid ?? q.id}</div>
        </div>
        <label className="flex cursor-pointer select-none items-center gap-1.5 rounded px-2 py-1 text-sm hover:bg-white/10" title="Flag for review (F)">
          <input type="checkbox" className="sr-only" checked={!!a.is_flagged} onChange={toggleFlag} />
          <Flag className={`h-4 w-4 ${a.is_flagged ? "text-orange-400" : "text-white/80"}`} fill={a.is_flagged ? "currentColor" : "none"} />
          Mark
        </label>

        <div className="mx-auto flex items-center gap-1">
          <button className="qb-tool" onClick={() => go(idx - 1)} disabled={idx === 0} title="Previous (←)">
            <ChevronLeft className="h-6 w-6" /> Previous
          </button>
          <button className="qb-tool" onClick={() => go(idx + 1)} disabled={idx === questions.length - 1} title="Next (→)">
            <ChevronRight className="h-6 w-6" /> Next
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button className="qb-tool" onClick={toggleFullscreen} title={fullscreen ? "Exit full screen" : "Full screen"}>
            {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            <span className="hidden md:block">Full Screen</span>
          </button>
          <button className="qb-tool" onClick={() => setLabsOpen(true)} title="Lab values">
            <FlaskConical className="h-5 w-5" /> <span className="hidden md:block">Lab Values</span>
          </button>
          <button className={`qb-tool ${padOpen ? "bg-white/15" : ""}`} onClick={() => setPadOpen((o) => !o)} title="Scratchpad (notes for this block)">
            <NotebookPen className="h-5 w-5" /> <span className="hidden md:block">Notes</span>
          </button>
          <button className={`qb-tool ${calcOpen ? "bg-white/15" : ""}`} onClick={() => setCalcOpen((o) => !o)} title="Calculator">
            <CalculatorIcon className="h-5 w-5" /> <span className="hidden md:block">Calculator</span>
          </button>
          <div className="flex flex-col items-center px-1 text-[11px] leading-none text-white/90">
            <div className="flex">
              <button className="rounded p-0.5 hover:bg-white/10 disabled:opacity-40" onClick={() => changeFont(-1)} disabled={fontPx <= FONT_MIN} title="Smaller text" aria-label="Smaller text">
                <AArrowDown className="h-5 w-5" />
              </button>
              <button className="rounded p-0.5 hover:bg-white/10 disabled:opacity-40" onClick={() => changeFont(1)} disabled={fontPx >= FONT_MAX} title="Larger text" aria-label="Larger text">
                <AArrowUp className="h-5 w-5" />
              </button>
            </div>
            <span className="hidden md:block">Text Zoom</span>
          </div>
          <ThemeToggle className="text-white hover:bg-white/10" />
        </div>
      </header>
      {error && <div className="bg-red-600 px-3 py-1 text-sm text-white">{error}</div>}

      <div className="flex min-h-0 flex-1">
        {/* ── question rail ── */}
        {railOpen && (
          <nav className="w-[4.5rem] shrink-0 overflow-y-auto border-r border-slate-300 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {questions.map((x, i) => {
              const at = attempts[x.id];
              const show = review || (mode === "tutor" && at?.selected_label);
              let tone = "text-zinc-500 dark:text-zinc-400";
              if (at?.selected_label) tone = "text-zinc-900 dark:text-zinc-100 font-semibold";
              if (show && at?.selected_label) tone = at.is_correct ? "text-green-700 dark:text-green-400 font-semibold" : "text-red-600 dark:text-red-400 font-semibold";
              const current = i === idx;
              return (
                <button
                  key={x.id}
                  onClick={() => go(i)}
                  className={`flex h-8 w-full items-center gap-1 px-2 text-sm ${tone} ${
                    current ? "bg-[#1c5fae]! text-white!" : i % 2 ? "bg-slate-100 hover:bg-sky-100 dark:bg-zinc-800/60 dark:hover:bg-zinc-800" : "hover:bg-sky-100 dark:hover:bg-zinc-800"
                  }`}
                  title={at?.selected_label ? `Answered ${at.selected_label}` : "Unanswered"}
                >
                  <span className="w-3 shrink-0">
                    {!at?.selected_label && !current && <span className="block h-1.5 w-1.5 rounded-full bg-sky-500" title="Unanswered" />}
                  </span>
                  <span className="tabular-nums">{i + 1}</span>
                  <span className="ml-auto flex items-center gap-0.5">
                    {at?.is_flagged && <Flag className="h-3 w-3 text-orange-500" fill="currentColor" />}
                    {show && at?.selected_label && (at.is_correct ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />)}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* ── split body ── */}
        <div ref={splitRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white md:flex-row md:overflow-hidden dark:bg-zinc-950" style={{ ["--left" as string]: `${leftPct}%`, ["--qb-font" as string]: `${fontPx}px`, fontSize: `${fontPx}px` }}>
          <section className="p-6 md:basis-[var(--left)] md:shrink-0 md:overflow-y-auto">
            <HighlightableMarkdown key={q.id} md={q.stem_md} highlights={a.highlights_json ?? []} onChange={setHighlights} />
            <ImageGallery media={stemMedia} />
            <p className="mt-6 text-xs text-zinc-500">Tip: select text to highlight it; click a highlight to remove it.</p>
          </section>

          <div
            className="hidden w-1.5 shrink-0 cursor-col-resize bg-zinc-200 hover:bg-sky-500 md:block dark:bg-zinc-800"
            onPointerDown={startDrag}
            onDoubleClick={() => setLeftPct(50)}
            title="Drag to resize (double-click to reset)"
          />

          <section className="min-w-0 flex-1 p-6 md:overflow-y-auto">
            <ul className="max-w-3xl divide-y divide-slate-200 rounded border border-slate-300 dark:divide-zinc-800 dark:border-zinc-700">
              {q.options_json.map((o, i) => {
                const crossed = a.crossed_out_labels?.includes(o.label);
                const isSel = selected === o.label;
                let style = "hover:bg-slate-50 dark:hover:bg-zinc-900";
                if (isSel) style = "bg-sky-50 dark:bg-sky-950/40";
                if (revealed && o.label === correctLabel) style = "bg-green-50 dark:bg-green-950/30";
                else if (revealed && isSel) style = "bg-red-50 dark:bg-red-950/30";
                return (
                  <li key={o.label}>
                    <div
                      role="radio"
                      aria-checked={isSel}
                      tabIndex={0}
                      onClick={() => select(o.label)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        toggleCross(o.label);
                      }}
                      className={`group flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors ${style} ${revealed || !live ? "cursor-default" : ""}`}
                      title="Click to select · right-click to cross out"
                    >
                      {revealed && o.label === correctLabel ? (
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                      ) : revealed && isSel ? (
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                      ) : (
                        <span className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${isSel ? "border-[#1c5fae]" : "border-zinc-400"}`}>
                          {isSel && <span className="h-2 w-2 rounded-full bg-[#1c5fae] dark:bg-sky-400" />}
                        </span>
                      )}
                      <span className={`flex-1 ${crossed ? "text-zinc-400 line-through" : ""}`}>
                        <span className="font-semibold">{o.label}.</span> {inlineItalics(o.text)}
                      </span>
                      {qStats && qStats.total > 0 && (
                        <span className="shrink-0 text-xs tabular-nums text-zinc-500" title={`${qStats.counts[o.label] ?? 0} of ${qStats.total} answers`}>
                          ({Math.round(((qStats.counts[o.label] ?? 0) / qStats.total) * 100)}%)
                        </span>
                      )}
                      <button
                        type="button"
                        className="shrink-0 rounded p-0.5 text-zinc-400 opacity-0 hover:bg-zinc-200 hover:text-zinc-700 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCross(o.label);
                        }}
                        title={crossed ? "Undo cross-out" : "Cross out"}
                        aria-label={`Cross out ${o.label}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="sr-only">Option {i + 1}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              {live && mode === "tutor" && !submitted && (
                <button className="btn btn-primary" onClick={() => void submit()} disabled={!selected}>Submit</button>
              )}
              {live && mode === "timed" && (
                <button className="btn btn-primary" onClick={() => void submit()} disabled={!selected || idx === questions.length - 1}>Submit &amp; Next</button>
              )}
            </div>
            <p className="mt-2 text-xs text-zinc-500">Keys: A–E / 1–5 select · Enter submit · ←/→ navigate · F flag</p>

            {/* ── explanation ── */}
            {revealed && (
              <div className="mt-6 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                {a.selected_label ? (
                  <div className={`mb-4 rounded-lg px-4 py-3 font-semibold ${a.is_correct ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"}`}>
                    {a.is_correct ? "Correct" : "Incorrect"} · Correct answer: {correctLabel ?? "?"}
                    <span className="ml-2 text-xs font-normal opacity-70">Time spent {fmt(a.time_spent_sec || 0)}</span>
                  </div>
                ) : (
                  <div className="mb-4 rounded-lg bg-zinc-100 px-4 py-3 font-semibold dark:bg-zinc-800">Omitted · Correct answer: {correctLabel ?? "?"}</div>
                )}
                {(q.subject || q.system_tag) && (
                  <p className="mb-2 text-xs uppercase tracking-wide text-zinc-500">{[q.subject, q.system_tag].filter(Boolean).join(" · ")}</p>
                )}
                {qStats && qStats.total > 0 && (
                  <p className="mb-3 text-xs text-zinc-500">
                    {Math.round(((qStats.counts[correctLabel ?? ""] ?? 0) / qStats.total) * 100)}% of {qStats.total} answer{qStats.total === 1 ? "" : "s"} chose the correct option.
                  </p>
                )}
                <SelectionActions onNotebook={setNoteSnippet} onFlashcard={(t) => setCardDraft({ back: t, deck: q.subject ?? undefined, questionId: q.id })}>
                  {explanationBody ? <Markdown>{explanationBody}</Markdown> : !objective && <p className="text-zinc-500">No explanation available.</p>}
                  {objective && (
                    <div className="my-4 rounded-lg border border-sky-300 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/40">
                      <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-sky-800 dark:text-sky-300">
                        <Target className="h-4 w-4" /> Educational objective
                      </div>
                      <Markdown>{objective}</Markdown>
                    </div>
                  )}
                </SelectionActions>
                <p className="mt-2 text-xs text-zinc-500">Select text in the explanation to save it to your Notebook or turn it into a flashcard.</p>
                <ImageGallery
                  media={explMedia}
                  onNotebook={(m) => setNoteSnippet(imageMd(m))}
                  onFlashcard={(m) => setCardDraft({ back: m.caption ?? "", imageUrl: m.url, deck: q.subject ?? undefined, questionId: q.id })}
                />
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ── exam footer ── */}
      <footer className="qb-bar flex shrink-0 items-center gap-3 px-3 py-1.5 text-sm">
        <div className="flex items-center gap-2 font-mono" title={mode === "timed" ? "Time remaining" : "Time elapsed"}>
          <Clock className="h-4 w-4 opacity-70" />
          {review ? (
            <span>Review · {fmt(totalSpent)} used</span>
          ) : mode === "timed" && remaining != null ? (
            <span className={remaining < 60 ? "text-red-300" : ""}>Block Time Remaining: {fmt(remaining)}</span>
          ) : (
            <span>Block Time Elapsed: {fmt(totalSpent)}</span>
          )}
          {!review && <span className="hidden text-xs text-white/60 sm:inline">· this item {fmt(qSpent)}</span>}
        </div>
        <span className="mx-auto hidden text-xs uppercase tracking-wider text-white/60 sm:block">{review ? "Review" : mode === "timed" ? "Timed mode" : "Tutor mode"}</span>
        <button className="qb-tool ml-auto sm:ml-0" onClick={() => void endBlock()} disabled={ending}>
          {review ? <BarChart3 className="h-5 w-5" /> : <Square className="h-5 w-5" />}
          {review ? "Results" : "End Block"}
        </button>
      </footer>

      <LabValuesModal open={labsOpen} onClose={() => setLabsOpen(false)} />
      {calcOpen && <Calculator onClose={() => setCalcOpen(false)} />}
      {padOpen && (
        <Scratchpad
          sessionId={sessionId}
          initial={padText}
          onClose={(text) => {
            setPadText(text);
            setPadOpen(false);
          }}
        />
      )}
      {noteSnippet != null && <SaveToNotebookDialog snippet={noteSnippet} source={source} onClose={() => setNoteSnippet(null)} />}
      {cardDraft && <FlashcardDialog draft={cardDraft} onClose={() => setCardDraft(null)} />}
    </div>
  );
}

/** Answer choices are plain text, but some carry *italic* gene names. */
function inlineItalics(text: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith("*") && part.endsWith("*") ? <em key={i}>{part.slice(1, -1)}</em> : part,
  );
}
