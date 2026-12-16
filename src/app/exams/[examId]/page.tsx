import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Lock, Play } from "lucide-react";
import AppNav from "@/components/AppNav";
import BreakdownTable, { breakdown } from "@/components/BreakdownTable";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { fmtTime } from "@/lib/stats";
import type { PracticeExam } from "@/lib/types";

export const dynamic = "force-dynamic";

type Block = { id: string; block_no: number; n: number; started: boolean; completed_at: string | null; correct: number; answered: number; time: number };

export default async function ExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const user = await requireUser();
  const { examId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(examId)) notFound();
  const [exam] = await query<PracticeExam>(
    "SELECT id, name, block_count, block_size, minutes_per_block, created_at, completed_at FROM practice_exams WHERE id = $1 AND user_id = $2",
    [examId, user],
  );
  if (!exam) notFound();

  const blocks = await query<Block>(
    `SELECT s.id, s.block_no, cardinality(s.question_ids) AS n, s.completed_at,
            (COUNT(a.id) > 0) AS started,
            COUNT(a.selected_label)::int AS answered, COUNT(*) FILTER (WHERE a.is_correct)::int AS correct,
            COALESCE(SUM(a.time_spent_sec), 0)::int AS time
       FROM quiz_sessions s LEFT JOIN user_attempts a ON a.session_id = s.id
      WHERE s.exam_id = $1 AND s.user_id = $2 GROUP BY s.id ORDER BY s.block_no`,
    [examId, user],
  );
  const nextBlock = blocks.find((b) => !b.completed_at);
  const done = !!exam.completed_at;

  // Report rows: every question with whether it was answered correctly.
  const rows = done
    ? await query<{ subject: string | null; system_tag: string | null; correct: boolean }>(
        `SELECT q.subject, q.system_tag, COALESCE(a.is_correct, false) AS correct
           FROM quiz_sessions s CROSS JOIN LATERAL unnest(s.question_ids) AS qid
           JOIN questions q ON q.id = qid
           LEFT JOIN user_attempts a ON a.session_id = s.id AND a.question_id = qid
          WHERE s.exam_id = $1 AND s.user_id = $2`,
        [examId, user],
      )
    : [];
  const totalQ = blocks.reduce((n, b) => n + b.n, 0);
  const totalCorrect = blocks.reduce((n, b) => n + b.correct, 0);

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="flex flex-wrap items-baseline gap-3">
          <Link href="/exams" className="text-sm text-sky-600 hover:underline">Practice Exams</Link>
          <h1 className="text-xl font-semibold">{exam.name}</h1>
          <span className="text-sm text-zinc-500">{exam.block_count} × {exam.block_size} questions · {exam.minutes_per_block} min per block</span>
        </div>

        {done && (
          <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ["Score", `${totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0}%`],
              ["Correct", `${totalCorrect} / ${totalQ}`],
              ["Answered", `${blocks.reduce((n, b) => n + b.answered, 0)} / ${totalQ}`],
              ["Total time", fmtTime(blocks.reduce((n, b) => n + b.time, 0))],
            ].map(([k, v]) => (
              <div key={k} className="card p-4">
                <div className="text-xs uppercase tracking-wide text-zinc-500">{k}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div>
              </div>
            ))}
          </section>
        )}

        <section className="card divide-y divide-zinc-200 dark:divide-zinc-800">
          {blocks.map((b) => {
            const isNext = nextBlock?.id === b.id;
            return (
              <div key={b.id} className="flex items-center gap-3 p-4 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200 font-semibold dark:bg-zinc-800">{b.block_no}</div>
                <div className="flex-1">
                  <div className="font-medium">Block {b.block_no}</div>
                  <div className="text-xs text-zinc-500">
                    {b.n} questions · {exam.minutes_per_block} min
                    {b.completed_at ? ` · ${b.correct}/${b.n} correct · ${fmtTime(b.time)}` : b.started ? " · in progress" : ""}
                  </div>
                </div>
                {b.completed_at ? (
                  <>
                    <Check className="h-4 w-4 text-green-600" />
                    <Link className="btn btn-outline" href={`/quiz/${b.id}/review`}>Review</Link>
                  </>
                ) : isNext ? (
                  <Link className="btn btn-primary" href={`/quiz/${b.id}`}><Play className="h-4 w-4" /> {b.started ? "Resume" : "Start"} block</Link>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-zinc-500"><Lock className="h-3.5 w-3.5" /> after block {b.block_no - 1}</span>
                )}
              </div>
            );
          })}
        </section>

        {done ? (
          <div className="grid gap-4 md:grid-cols-2">
            <BreakdownTable title="By Subject" rows={breakdown(rows.map((r) => ({ key: r.subject, correct: r.correct })))} />
            <BreakdownTable title="By System" rows={breakdown(rows.map((r) => ({ key: r.system_tag, correct: r.correct })))} />
          </div>
        ) : (
          <p className="text-sm text-zinc-500">The score report appears here when every block is finished. Answers stay hidden until each block ends.</p>
        )}
      </main>
    </>
  );
}
