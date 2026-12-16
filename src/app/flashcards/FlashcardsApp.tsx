"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Flame, Pencil, Play, Plus, RotateCcw, Trash2 } from "lucide-react";
import FlashcardDialog from "@/components/FlashcardDialog";
import Markdown from "@/components/Markdown";
import type { Flashcard } from "@/lib/types";

export type DeckSummary = { deck: string; total: number; due: number; new: number };

const RATINGS = [
  [1, "Again", "border-red-400 text-red-700 dark:text-red-300"],
  [2, "Hard", "border-amber-400 text-amber-700 dark:text-amber-300"],
  [3, "Good", "border-green-500 text-green-700 dark:text-green-300"],
  [4, "Easy", "border-sky-500 text-sky-700 dark:text-sky-300"],
] as const;

function untilText(iso: string): string {
  const min = Math.max(1, Math.round((Date.parse(iso) - Date.now()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d < 31 ? `${d} d` : `${Math.round(d / 30)} mo`;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error ?? `HTTP ${res.status}`);
  return d as T;
}

function Study({ deck, onDone }: { deck: string | null; onDone: () => void }) {
  const router = useRouter();
  const [queue, setQueue] = useState<Flashcard[] | null>(null);
  const [shown, setShown] = useState(false);
  const [next, setNext] = useState<Record<number, string> | null>(null);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const card = queue?.[0];

  useEffect(() => {
    const p = new URLSearchParams({ due: "1" });
    if (deck) p.set("deck", deck);
    void api<{ cards: Flashcard[] }>(`/api/flashcards?${p}`).then((d) => setQueue(d.cards));
  }, [deck]);
  useEffect(() => {
    setNext(null);
    if (card) void api<{ next: Record<number, string> }>(`/api/flashcards/${card.id}/review`).then((d) => setNext(d.next));
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const rate = useCallback(async (rating: number) => {
    if (!card || busy) return;
    setBusy(true);
    try {
      const d = await api<{ card: Flashcard }>(`/api/flashcards/${card.id}/review`, { method: "POST", body: JSON.stringify({ rating }) });
      setDone((n) => n + 1);
      // Cards due again within this session go to the back of the queue.
      setQueue((q) => {
        const rest = (q ?? []).slice(1);
        return Date.parse(d.card.due) - Date.now() < 20 * 60_000 ? [...rest, d.card] : rest;
      });
      setShown(false);
    } finally {
      setBusy(false);
    }
  }, [card, busy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,[data-qb-dialog]")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!shown) setShown(true);
        else void rate(3);
      } else if (shown && /^[1-4]$/.test(e.key)) void rate(Number(e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, rate]);

  async function openQuestion(qid: number) {
    const d = await api<{ url: string }>("/api/sessions", { method: "POST", body: JSON.stringify({ questionIds: [qid] }) });
    router.push(d.url);
  }

  if (!queue) return <p className="text-sm text-zinc-500">Loading…</p>;
  if (!card) {
    return (
      <div className="card space-y-3 p-8 text-center">
        <p className="text-lg font-semibold">{done ? `Done! ${done} review${done === 1 ? "" : "s"} this session.` : "Nothing due right now."}</p>
        <button className="btn btn-primary" onClick={onDone}>Back to decks</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center text-sm text-zinc-500">
        <span>{deck ?? "All decks"} · {queue.length} left · {done} done</span>
        <button className="btn btn-ghost ml-auto" onClick={onDone}>End session</button>
      </div>
      <div className="card min-h-72 p-6">
        <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">{card.deck}</div>
        <Markdown>{card.front_md}</Markdown>
        {shown && (
          <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            {card.back_md && <Markdown>{card.back_md}</Markdown>}
            {card.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={card.image_url} alt="" className="mt-3 max-h-80 rounded border border-zinc-300 dark:border-zinc-700" />
            )}
            {card.source_question_id && (
              <button className="btn btn-ghost mt-3 text-xs" onClick={() => void openQuestion(card.source_question_id!)}>
                <ExternalLink className="h-3.5 w-3.5" /> Practise the source question
              </button>
            )}
          </div>
        )}
      </div>
      {!shown ? (
        <button className="btn btn-primary w-full py-3" onClick={() => setShown(true)}>Show answer <span className="text-xs opacity-70">(Space)</span></button>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {RATINGS.map(([r, label, cls]) => (
            <button key={r} disabled={busy} className={`btn flex-col border-2 py-2 ${cls}`} onClick={() => void rate(r)}>
              <span className="font-semibold">{label}</span>
              <span className="text-xs opacity-70">{next ? untilText(next[r]) : "…"} · {r}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FlashcardsApp({ decks, reviewedToday, streak }: { decks: DeckSummary[]; reviewedToday: number; streak: number }) {
  const router = useRouter();
  const [studying, setStudying] = useState<string | null | undefined>(undefined); // undefined = not studying, null = all decks
  const [browseDeck, setBrowseDeck] = useState<string>("");
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [creating, setCreating] = useState(false);
  const totalDue = decks.reduce((n, d) => n + d.due, 0);

  const loadCards = useCallback(async () => {
    const p = new URLSearchParams();
    if (browseDeck) p.set("deck", browseDeck);
    const d = await api<{ cards: Flashcard[] }>(`/api/flashcards?${p}`);
    setCards(d.cards);
  }, [browseDeck]);
  useEffect(() => {
    if (studying === undefined) void loadCards();
  }, [loadCards, studying]);

  const refresh = () => {
    router.refresh();
    void loadCards();
  };

  if (studying !== undefined) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <Study deck={studying} onDone={() => { setStudying(undefined); router.refresh(); }} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Flashcards</h1>
        <span className="flex items-center gap-1 text-sm text-zinc-500"><Flame className="h-4 w-4 text-orange-500" /> {streak}-day streak · {reviewedToday} reviewed today</span>
        <button className="btn btn-outline ml-auto" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New card</button>
        <button className="btn btn-primary" disabled={!totalDue} onClick={() => setStudying(null)}><Play className="h-4 w-4" /> Study all due ({totalDue})</button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {!decks.length && (
          <p className="card p-4 text-sm text-zinc-500 sm:col-span-2 lg:col-span-3">
            No cards yet. While reviewing a question, select text (or use an image&apos;s “Flashcard” button) in the explanation and choose “Make Flashcard”, or click “New card”.
          </p>
        )}
        {decks.map((d) => (
          <div key={d.deck} className="card space-y-2 p-4">
            <div className="font-semibold">{d.deck}</div>
            <div className="flex gap-4 text-sm">
              <span><b className="tabular-nums text-sky-600 dark:text-sky-400">{d.due}</b> due</span>
              <span><b className="tabular-nums">{d.new}</b> new</span>
              <span className="text-zinc-500">{d.total} total</span>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-primary py-1" disabled={!d.due} onClick={() => setStudying(d.deck)}><Play className="h-3.5 w-3.5" /> Study</button>
              <button className="btn btn-outline py-1" onClick={() => setBrowseDeck(d.deck)}>Browse</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card p-4">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-semibold">Cards</h2>
          <select className="input ml-auto py-1" value={browseDeck} onChange={(e) => setBrowseDeck(e.target.value)} aria-label="Deck">
            <option value="">All decks</option>
            {decks.map((d) => <option key={d.deck} value={d.deck}>{d.deck}</option>)}
          </select>
        </div>
        {!cards.length && <p className="text-sm text-zinc-500">No cards.</p>}
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {cards.map((c) => (
            <li key={c.id} className="flex items-start gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.front_md}</div>
                <div className="truncate text-xs text-zinc-500">{c.back_md || (c.image_url ? "[image]" : "")}</div>
              </div>
              <span className="shrink-0 text-xs text-zinc-500">{c.deck} · {Date.parse(c.due) <= Date.now() ? "due" : `in ${untilText(c.due)}`}</span>
              <button className="btn btn-ghost p-1" onClick={() => setEditing(c)} title="Edit"><Pencil className="h-4 w-4" /></button>
              <button
                className="btn btn-ghost p-1 text-red-600"
                title="Delete"
                onClick={async () => {
                  if (!window.confirm("Delete this card?")) return;
                  await api(`/api/flashcards/${c.id}`, { method: "DELETE" });
                  refresh();
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {!!cards.length && (
          <p className="mt-2 flex items-center gap-1 text-xs text-zinc-500"><RotateCcw className="h-3 w-3" /> Scheduling uses FSRS spaced repetition: harder cards come back sooner.</p>
        )}
      </section>

      {editing && (
        <FlashcardDialog
          cardId={editing.id}
          draft={{ deck: editing.deck, front: editing.front_md, back: editing.back_md, imageUrl: editing.image_url }}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      {creating && <FlashcardDialog draft={{ deck: browseDeck || "General" }} onClose={() => setCreating(false)} onSaved={refresh} />}
    </main>
  );
}
