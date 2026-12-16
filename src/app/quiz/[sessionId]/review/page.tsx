import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Flag, X } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { requireUser } from "@/lib/session";
import { getSession, loadQuizData } from "@/lib/quiz";

export const dynamic = "force-dynamic";

function fmt(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type Bucket = { name: string; total: number; correct: number };

function breakdown(rows: { key: string | null; correct: boolean }[]): Bucket[] {
  const map = new Map<string, Bucket>();
  for (const r of rows) {
    const name = r.key || "Uncategorized";
    const b = map.get(name) ?? { name, total: 0, correct: 0 };
    b.total += 1;
    b.correct += r.correct ? 1 : 0;
    map.set(name, b);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function BreakdownTable({ title, rows }: { title: string; rows: Bucket[] }) {
  return (
    <div className="card p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      <table className="w-full text-sm">
        <thead className="text-left text-zinc-500">
          <tr><th className="py-1">Name</th><th>Correct</th><th className="w-1/3">%</th></tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const pct = Math.round((b.correct / b.total) * 100);
            return (
              <tr key={b.name} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-1.5 pr-2">{b.name}</td>
                <td>{b.correct}/{b.total}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded bg-zinc-200 dark:bg-zinc-800">
                      <div className={`h-2 rounded ${pct >= 70 ? "bg-green-500" : pct >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-9 text-right tabular-nums">{pct}%</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function ReviewPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireUser();
  const { sessionId } = await params;
  const session = await getSession(sessionId, user);
  if (!session) notFound();
  const { questions, attempts } = await loadQuizData(session);
  const byQ = new Map(attempts.map((a) => [a.question_id, a]));
  const complete = !!session.completed_at;
  // A running timed block must not leak answers.
  const reveal = complete || session.mode === "tutor";

  const rows = questions.map((q, i) => {
    const a = byQ.get(q.id);
    return {
      n: i + 1,
      q,
      selected: a?.selected_label ?? null,
      correct: !!a?.is_correct,
      flagged: !!a?.is_flagged,
      time: a?.time_spent_sec ?? 0,
    };
  });
  const answered = rows.filter((r) => r.selected).length;
  const correct = rows.filter((r) => r.correct).length;
  const totalTime = rows.reduce((s, r) => s + r.time, 0);
  const score = questions.length ? Math.round((correct / questions.length) * 100) : 0;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="btn btn-ghost"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
        <h1 className="text-xl font-semibold">Block Results</h1>
        <span className="rounded bg-zinc-200 px-2 py-0.5 text-xs uppercase dark:bg-zinc-800">{session.mode}</span>
        <ThemeToggle className="ml-auto" />
      </div>

      {!complete && (
        <div className="card flex items-center justify-between p-4 text-sm">
          <span>This block is still in progress.</span>
          <Link className="btn btn-primary" href={`/quiz/${session.id}`}>Resume block</Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ["Score", reveal ? `${score}%` : "—"],
          ["Correct", reveal ? `${correct} / ${questions.length}` : "—"],
          ["Answered", `${answered} / ${questions.length}`],
          ["Total time", `${fmt(totalTime)} (avg ${fmt(answered ? totalTime / Math.max(answered, 1) : 0)})`],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-xs uppercase tracking-wide text-zinc-500">{k}</div>
            <div className="mt-1 text-2xl font-semibold">{v}</div>
          </div>
        ))}
      </div>

      {reveal && (
        <div className="grid gap-4 md:grid-cols-2">
          <BreakdownTable title="By Subject" rows={breakdown(rows.map((r) => ({ key: r.q.subject, correct: r.correct })))} />
          <BreakdownTable title="By System" rows={breakdown(rows.map((r) => ({ key: r.q.system_tag, correct: r.correct })))} />
        </div>
      )}

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-zinc-100 text-left text-zinc-500 dark:bg-zinc-800">
            <tr>
              <th className="px-3 py-2">#</th><th>Result</th><th>Question ID</th><th>Subject / System</th><th>Answer</th><th className="pr-3 text-right">Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.q.id} className="border-t border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800/60">
                <td className="px-3 py-2">
                  <Link className="font-medium text-sky-600 hover:underline dark:text-sky-400" href={`/quiz/${session.id}?q=${r.n}`}>{r.n}</Link>
                  {r.flagged && <Flag className="ml-1 inline h-3 w-3 text-orange-500" fill="currentColor" />}
                </td>
                <td>
                  {!r.selected ? <span className="text-zinc-500">Omitted</span>
                    : !reveal ? <span className="text-zinc-500">Answered</span>
                    : r.correct ? <span className="inline-flex items-center gap-1 text-green-600"><Check className="h-4 w-4" />Correct</span>
                    : <span className="inline-flex items-center gap-1 text-red-600"><X className="h-4 w-4" />Incorrect</span>}
                </td>
                <td className="font-mono text-xs">{r.q.external_qid ?? r.q.id}</td>
                <td className="text-zinc-500">{[r.q.subject, r.q.system_tag].filter(Boolean).join(" · ") || "—"}</td>
                <td>{r.selected ?? "—"}</td>
                <td className="pr-3 text-right tabular-nums">{fmt(r.time)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
