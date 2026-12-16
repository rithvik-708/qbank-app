"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

export type Deck = { id: number; name: string; n: number };
export type Facet = { deck_id: number | null; subject: string; system_tag: string; n: number };

const COUNTS = [5, 10, 20, 40];
const STATUSES = [
  ["all", "All"],
  ["unused", "Unused"],
  ["incorrect", "Incorrect"],
  ["flagged", "Flagged"],
  ["omitted", "Omitted"],
] as const;

function MultiSelect({ title, items, selected, onChange }: {
  title: string;
  items: [string, number][];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-center text-sm font-medium">
        {title}
        <span className="ml-auto text-xs font-normal text-zinc-500">{selected.length ? `${selected.length} selected` : "all"}</span>
        {selected.length > 0 && (
          <button type="button" className="ml-2 text-xs text-sky-600 hover:underline" onClick={() => onChange([])}>clear</button>
        )}
      </legend>
      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
        {!items.length && <span className="text-xs text-zinc-500">None</span>}
        {items.map(([v, n]) => (
          <button
            type="button"
            key={v}
            onClick={() => toggle(v)}
            className={`rounded-full border px-2.5 py-1 text-xs ${selected.includes(v) ? "border-sky-500 bg-sky-500 text-white" : "border-zinc-300 hover:border-sky-500 dark:border-zinc-700"}`}
          >
            {v} <span className="opacity-60">{n}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function BlockBuilder({ decks, facets }: { decks: Deck[]; facets: Facet[] }) {
  const router = useRouter();
  const [deckId, setDeckId] = useState<number | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [systems, setSystems] = useState<string[]>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number][0]>("unused");
  const [mode, setMode] = useState<"tutor" | "timed">("tutor");
  const [count, setCount] = useState(10);
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scoped = useMemo(() => facets.filter((f) => deckId == null || f.deck_id === deckId), [facets, deckId]);
  const tally = (key: "subject" | "system_tag", rows: Facet[]) => {
    const m = new Map<string, number>();
    for (const f of rows) if (f[key]) m.set(f[key], (m.get(f[key]) ?? 0) + f.n);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };
  const subjectItems = tally("subject", scoped);
  const systemItems = tally("system_tag", scoped.filter((f) => !subjects.length || subjects.includes(f.subject)));
  const pool = scoped
    .filter((f) => (!subjects.length || subjects.includes(f.subject)) && (!systems.length || systems.includes(f.system_tag)))
    .reduce((s, f) => s + f.n, 0);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deckId, subjects, systems, status, mode, count }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setBusy(false);
      setError(data?.error ?? "Could not create block");
      return;
    }
    router.push(data.url);
  }

  return (
    <form id="create" onSubmit={start} className="card scroll-mt-16 space-y-5 p-5">
      <h2 className="font-semibold">Create a Block</h2>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Deck</span>
        <select
          className="input w-full"
          value={deckId ?? ""}
          onChange={(e) => {
            setDeckId(e.target.value ? Number(e.target.value) : null);
            setSubjects([]);
            setSystems([]);
          }}
        >
          <option value="">All decks</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>{d.name} ({d.n})</option>
          ))}
        </select>
      </label>

      <MultiSelect title="Subjects" items={subjectItems} selected={subjects} onChange={setSubjects} />
      <MultiSelect title="Systems" items={systemItems} selected={systems} onChange={setSystems} />

      <div className="grid gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Status</legend>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map(([v, label]) => (
              <button type="button" key={v} onClick={() => setStatus(v)}
                className={`btn ${status === v ? "btn-primary" : "btn-outline"}`}>{label}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Mode</legend>
          <div className="flex gap-1.5">
            {(["tutor", "timed"] as const).map((m) => (
              <button type="button" key={m} onClick={() => setMode(m)}
                className={`btn capitalize ${mode === m ? "btn-primary" : "btn-outline"}`}>{m}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {mode === "tutor" ? "See the answer and explanation after each question." : "Countdown timer; answers revealed when the block ends."}
          </p>
        </fieldset>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Number of questions <span className="font-normal text-zinc-500">(up to 40)</span></legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {COUNTS.map((c) => (
            <button type="button" key={c} onClick={() => { setCount(c); setCustom(false); }}
              className={`btn ${!custom && count === c ? "btn-primary" : "btn-outline"}`}>{c}</button>
          ))}
          <button type="button" onClick={() => setCustom(true)} className={`btn ${custom ? "btn-primary" : "btn-outline"}`}>Custom</button>
          {custom && (
            <input type="number" min={1} max={40} className="input w-24 py-1" value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(40, Number(e.target.value) || 1)))} />
          )}
        </div>
      </fieldset>

      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary px-5 py-2" disabled={busy || pool === 0}>
          <Play className="h-4 w-4" /> {busy ? "Building…" : "Start Block"}
        </button>
        <span className="text-xs text-zinc-500">{pool} question(s) match deck/subject/system{status !== "all" ? `, before the ${status} filter` : ""}</span>
      </div>
    </form>
  );
}
