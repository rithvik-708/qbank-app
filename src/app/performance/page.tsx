import AppNav from "@/components/AppNav";
import BreakdownTable, { type Bucket } from "@/components/BreakdownTable";
import ScoreChart, { type ScorePoint } from "@/components/ScoreChart";
import { USER_STATE_CTES } from "@/lib/blocks";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { fmtTime, overview } from "@/lib/stats";

export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { block: "Block", exam: "Exam block", practice: "Practice" };

export default async function PerformancePage() {
  const user = await requireUser();

  const byKey = (col: "subject" | "system_tag") =>
    query<Bucket>(
      `WITH ${USER_STATE_CTES}
       SELECT COALESCE(NULLIF(q.${col}, ''), 'Uncategorized') AS name,
              COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ans.is_correct)::int AS correct
         FROM ans JOIN questions q ON q.id = ans.question_id
        GROUP BY 1 ORDER BY 2 DESC, 1`,
      [user],
    );

  const [o, subjects, systems, sessions] = await Promise.all([
    overview(user),
    byKey("subject"),
    byKey("system_tag"),
    query<{ id: string; completed_at: string; kind: string; block_no: number | null; n: number; correct: number }>(
      `SELECT s.id, s.completed_at, COALESCE(s.kind, 'block') AS kind, s.block_no, cardinality(s.question_ids) AS n,
              COUNT(*) FILTER (WHERE a.is_correct)::int AS correct
         FROM quiz_sessions s LEFT JOIN user_attempts a ON a.session_id = s.id
        WHERE s.user_id = $1 AND s.completed_at IS NOT NULL
        GROUP BY s.id ORDER BY s.completed_at`,
      [user],
    ),
  ]);

  const points: ScorePoint[] = sessions.map((s) => ({
    id: s.id,
    date: new Date(s.completed_at).toISOString(),
    score: s.n ? Math.round((s.correct / s.n) * 100) : 0,
    correct: s.correct,
    n: s.n,
    label: `${KIND[s.kind] ?? "Block"}${s.block_no ? ` ${s.block_no}` : ""}`,
  }));
  const answered = o.correct + o.incorrect;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const tiles: [string, string, string?][] = [
    ["QBank used", pct(o.used, o.total), `${o.used} of ${o.total} questions`],
    ["Accuracy", pct(o.correct, answered), "latest answer per question"],
    ["Avg time / question", o.avgTime ? fmtTime(o.avgTime) : "—"],
    ["Correct", String(o.correct)],
    ["Incorrect", String(o.incorrect)],
    ["Omitted", String(o.omitted)],
  ];

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-6xl space-y-6 p-6">
        <h1 className="text-xl font-semibold">Performance</h1>
        <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {tiles.map(([k, v, sub]) => (
            <div key={k} className="card p-4">
              <div className="text-xs uppercase tracking-wide text-zinc-500">{k}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div>
              {sub && <div className="text-xs text-zinc-500">{sub}</div>}
            </div>
          ))}
        </section>
        <section className="card p-4">
          <h2 className="mb-1 font-semibold">Score by block</h2>
          <ScoreChart points={points} />
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <BreakdownTable title="By Subject" rows={subjects} />
          <BreakdownTable title="By System" rows={systems} />
        </div>
      </main>
    </>
  );
}
