import Link from "next/link";
import type { SessionRow } from "@/lib/stats";

const KIND: Record<string, string> = { block: "Block", exam: "Practice exam", practice: "Practice" };

export default function SessionList({ rows, empty = "No tests yet." }: { rows: SessionRow[]; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-zinc-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((s) => {
        // A running timed block does not show its score.
        const scored = s.completed_at || s.mode === "tutor";
        const pct = s.n ? Math.round((s.correct / s.n) * 100) : 0;
        return (
          <li key={s.id} className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">
                {KIND[s.kind] ?? "Block"}
                {s.block_no ? ` · block ${s.block_no}` : ""} · {s.deck_name ?? "All decks"}
                <span className="ml-1.5 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] uppercase dark:bg-zinc-800">{s.mode}</span>
                {!s.completed_at && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] uppercase text-amber-800 dark:bg-amber-950 dark:text-amber-300">in progress</span>}
              </div>
              <div className="text-xs text-zinc-500">
                {new Date(s.started_at).toLocaleString()} · {s.answered}/{s.n} answered
                {scored && s.answered ? ` · ${s.correct}/${s.n} correct (${pct}%)` : ""}
              </div>
            </div>
            {s.completed_at ? (
              <Link className="btn btn-outline" href={s.exam_id ? `/exams/${s.exam_id}` : `/quiz/${s.id}/review`}>Review</Link>
            ) : (
              <Link className="btn btn-primary" href={s.exam_id ? `/exams/${s.exam_id}` : `/quiz/${s.id}`}>Resume</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
