"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";

export default function ExamForm({ decks, total }: { decks: { id: number; name: string; n: number }[]; total: number }) {
  const router = useRouter();
  const [deckId, setDeckId] = useState<number | null>(null);
  const pool = deckId ? (decks.find((d) => d.id === deckId)?.n ?? 0) : total;
  // Default: the real exam shape when the pool allows it, otherwise two halves of what there is.
  const def = pool >= 160 ? { b: 4, s: 40, m: 60 } : { b: 2, s: Math.max(1, Math.min(40, Math.floor(pool / 2))), m: 30 };
  const [name, setName] = useState("");
  const [blocks, setBlocks] = useState(def.b);
  const [size, setSize] = useState(def.s);
  const [minutes, setMinutes] = useState(def.m);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const need = blocks * size;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/exams", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, blockCount: blocks, blockSize: size, minutesPerBlock: minutes, deckId }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      return setError(d.error ?? "Couldn't create the exam");
    }
    router.push(d.url);
  }

  const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || lo)));
  return (
    <form onSubmit={create} className="card h-fit space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><GraduationCap className="h-4 w-4" /> New practice exam</h2>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Name</span>
        <input className="input w-full" placeholder="e.g. Self-assessment 1" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Deck</span>
        <select className="input w-full" value={deckId ?? ""} onChange={(e) => setDeckId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">All decks ({total})</option>
          {decks.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.n})</option>)}
        </select>
      </label>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <label className="space-y-1"><span className="font-medium">Blocks</span>
          <input type="number" min={1} max={8} className="input w-full" value={blocks} onChange={(e) => setBlocks(num(e.target.value, 1, 8))} /></label>
        <label className="space-y-1"><span className="font-medium">Questions</span>
          <input type="number" min={1} max={40} className="input w-full" value={size} onChange={(e) => setSize(num(e.target.value, 1, 40))} /></label>
        <label className="space-y-1"><span className="font-medium">Minutes</span>
          <input type="number" min={1} max={180} className="input w-full" value={minutes} onChange={(e) => setMinutes(num(e.target.value, 1, 180))} /></label>
      </div>
      <p className={`text-xs ${need > pool ? "text-red-500" : "text-zinc-500"}`}>
        Needs {need} questions; {pool} available. Unused questions are picked first.
      </p>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy || need > pool}>{busy ? "Creating…" : "Create exam"}</button>
    </form>
  );
}
