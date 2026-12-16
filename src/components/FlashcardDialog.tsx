"use client";

import { useState } from "react";
import Modal from "./Modal";

export type CardDraft = {
  front?: string;
  back?: string;
  imageUrl?: string | null;
  deck?: string;
  questionId?: number | null;
};

/** Create (or, with cardId, edit) a flashcard. */
export default function FlashcardDialog({ draft, cardId, onClose, onSaved }: {
  draft: CardDraft;
  cardId?: number;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [deck, setDeck] = useState(draft.deck || "General");
  const [front, setFront] = useState(draft.front ?? "");
  const [back, setBack] = useState(draft.back ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    const res = cardId
      ? await fetch(`/api/flashcards/${cardId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ deck, front_md: front, back_md: back }),
        })
      : await fetch("/api/flashcards", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ deck, front_md: front, back_md: back, image_url: draft.imageUrl ?? null, source_question_id: draft.questionId ?? null }),
        });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(d.error ?? "Couldn't save");
    setDone(true);
    onSaved?.();
    setTimeout(onClose, 600);
  }

  return (
    <Modal title={cardId ? "Edit Flashcard" : "Make Flashcard"} onClose={onClose} wide>
      <div className="space-y-3 text-sm">
        <label className="block space-y-1">
          <span className="font-medium">Deck</span>
          <input className="input w-full" value={deck} onChange={(e) => setDeck(e.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Front (question or cue)</span>
          <textarea autoFocus rows={3} className="input w-full" placeholder="e.g. Most common cause of post-transplant lymphoproliferative disorder?" value={front} onChange={(e) => setFront(e.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Back (answer)</span>
          <textarea rows={5} className="input w-full" value={back} onChange={(e) => setBack(e.target.value)} />
        </label>
        {draft.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.imageUrl} alt="" className="max-h-40 rounded border border-zinc-300 dark:border-zinc-700" />
        )}
        <p className="text-xs text-zinc-500">Markdown works on both sides.</p>
        {error && <p className="text-red-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => void save()} disabled={busy || done || !front.trim()}>{done ? "Saved ✓" : busy ? "Saving…" : "Save card"}</button>
        </div>
      </div>
    </Modal>
  );
}
