"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StudyPlan } from "@/lib/types";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function PlanForm({ plan }: { plan: StudyPlan | null }) {
  const router = useRouter();
  const inAMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const [date, setDate] = useState(plan?.exam_date ?? inAMonth);
  const [hours, setHours] = useState(plan?.hours_per_day ?? 4);
  const [qph, setQph] = useState(plan?.questions_per_hour ?? 20);
  const [rest, setRest] = useState<number[]>(plan?.rest_days ?? [0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/planner", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ exam_date: date, hours_per_day: hours, questions_per_hour: qph, rest_days: rest }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: d.error ?? "Couldn't save" });
    setMsg({ ok: true, text: "Plan saved." });
    router.refresh();
  }

  async function clear() {
    if (!window.confirm("Delete your study plan?")) return;
    await fetch("/api/planner", { method: "DELETE" });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card h-fit space-y-4 p-5 text-sm">
      <h2 className="font-semibold">Your plan</h2>
      <label className="block space-y-1">
        <span className="font-medium">Exam date</span>
        <input type="date" className="input w-full" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="font-medium">Hours / day</span>
          <input type="number" step="0.5" min={0.5} max={16} className="input w-full" value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <label className="space-y-1">
          <span className="font-medium">Questions / hour</span>
          <input type="number" min={1} max={120} className="input w-full" value={qph} onChange={(e) => setQph(Number(e.target.value))} />
        </label>
      </div>
      <p className="text-xs text-zinc-500">About 20 questions an hour leaves time to read the explanations.</p>
      <fieldset>
        <legend className="mb-1 font-medium">Rest days</legend>
        <div className="flex flex-wrap gap-1">
          {DAYS.map((d, i) => (
            <button
              type="button"
              key={d}
              className={`btn py-1 ${rest.includes(i) ? "btn-primary" : "btn-outline"}`}
              onClick={() => setRest((r) => (r.includes(i) ? r.filter((x) => x !== i) : [...r, i]))}
            >
              {d}
            </button>
          ))}
        </div>
      </fieldset>
      {msg && <p className={msg.ok ? "text-green-600" : "text-red-500"}>{msg.text}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" disabled={busy}>{busy ? "Saving…" : plan ? "Update plan" : "Create plan"}</button>
        {plan && <button type="button" className="btn btn-outline" onClick={() => void clear()}>Delete</button>}
      </div>
    </form>
  );
}
