import Link from "next/link";
import AppNav from "@/components/AppNav";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import type { PracticeExam } from "@/lib/types";
import ExamForm from "./ExamForm";

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const user = await requireUser();
  const [exams, decks, [{ n }]] = await Promise.all([
    query<PracticeExam & { done_blocks: number; correct: number; total: number }>(
      `SELECT e.id, e.name, e.block_count, e.block_size, e.minutes_per_block, e.created_at, e.completed_at,
              COUNT(DISTINCT s.id) FILTER (WHERE s.completed_at IS NOT NULL)::int AS done_blocks,
              COUNT(a.id) FILTER (WHERE a.is_correct)::int AS correct,
              (e.block_count * e.block_size)::int AS total
         FROM practice_exams e
         LEFT JOIN quiz_sessions s ON s.exam_id = e.id
         LEFT JOIN user_attempts a ON a.session_id = s.id
        WHERE e.user_id = $1 GROUP BY e.id ORDER BY e.created_at DESC`,
      [user],
    ),
    query<{ id: number; name: string; n: number }>(
      "SELECT d.id, d.name, COUNT(q.id)::int AS n FROM decks d LEFT JOIN questions q ON q.deck_id = d.id GROUP BY d.id ORDER BY d.name",
    ),
    query<{ n: number }>("SELECT COUNT(*)::int AS n FROM questions"),
  ]);

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 p-6 lg:grid-cols-[1fr_360px]">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">About practice exams</h2>
          <p className="text-sm text-zinc-500">
            A fixed exam: several timed blocks taken in order, with no tutor mode and no repeated questions. You get a score report at the end.
          </p>
          {!exams.length && <p className="card p-4 text-sm text-zinc-500">No practice exams yet. Create one on the right.</p>}
          <ul className="space-y-2">
            {exams.map((e) => (
              <li key={e.id} className="card flex items-center gap-3 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{e.name}</div>
                  <div className="text-xs text-zinc-500">
                    {e.block_count} × {e.block_size} questions · {e.minutes_per_block} min per block · {new Date(e.created_at).toLocaleDateString()}
                  </div>
                </div>
                {e.completed_at ? (
                  <span className="font-semibold tabular-nums">{Math.round((e.correct / e.total) * 100)}%</span>
                ) : (
                  <span className="text-xs text-zinc-500">{e.done_blocks}/{e.block_count} blocks done</span>
                )}
                <Link className={`btn ${e.completed_at ? "btn-outline" : "btn-primary"}`} href={`/exams/${e.id}`}>{e.completed_at ? "Report" : "Continue"}</Link>
              </li>
            ))}
          </ul>
        </section>
        <ExamForm decks={decks} total={n} />
      </main>
    </>
  );
}
