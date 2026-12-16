import Link from "next/link";
import { LogOut } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import BlockBuilder, { type Deck, type Facet } from "./BlockBuilder";

export const dynamic = "force-dynamic";

type Stats = { total: number; attempted: number; answered: number; correct: number; flagged: number };
type RecentSession = {
  id: string;
  mode: string;
  deck_name: string | null;
  n: number;
  answered: number;
  correct: number;
  started_at: string;
  completed_at: string | null;
};

export default async function Dashboard() {
  const user = await requireUser();

  const [decks, facets, [stats], recent] = await Promise.all([
    query<Deck>(
      `SELECT d.id, d.name, COUNT(q.id)::int AS n FROM decks d LEFT JOIN questions q ON q.deck_id = d.id
        GROUP BY d.id ORDER BY d.name`,
    ),
    query<Facet>(
      `SELECT deck_id, COALESCE(subject, '') AS subject, COALESCE(system_tag, '') AS system_tag, COUNT(*)::int AS n
         FROM questions GROUP BY 1, 2, 3`,
    ),
    query<Stats>(
      `WITH ans AS (SELECT * FROM user_attempts WHERE user_id = $1 AND selected_label IS NOT NULL),
            fl  AS (SELECT DISTINCT ON (question_id) is_flagged FROM user_attempts WHERE user_id = $1
                     ORDER BY question_id, attempted_at DESC)
       SELECT (SELECT COUNT(*) FROM questions)::int AS total,
              (SELECT COUNT(DISTINCT question_id) FROM ans)::int AS attempted,
              (SELECT COUNT(*) FROM ans)::int AS answered,
              (SELECT COUNT(*) FROM ans WHERE is_correct)::int AS correct,
              (SELECT COUNT(*) FROM fl WHERE is_flagged)::int AS flagged`,
      [user],
    ),
    query<RecentSession>(
      `SELECT s.id, s.mode, d.name AS deck_name, cardinality(s.question_ids) AS n, s.started_at, s.completed_at,
              COUNT(a.selected_label)::int AS answered, COUNT(*) FILTER (WHERE a.is_correct)::int AS correct
         FROM quiz_sessions s
         LEFT JOIN decks d ON d.id = s.deck_id
         LEFT JOIN user_attempts a ON a.session_id = s.id
        WHERE s.user_id = $1
        GROUP BY s.id, d.name ORDER BY s.started_at DESC LIMIT 15`,
      [user],
    ),
  ]);

  const accuracy = stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0;
  const cards: [string, string][] = [
    ["Total Questions", String(stats.total)],
    ["Attempted", `${stats.attempted}${stats.total ? ` (${Math.round((stats.attempted / stats.total) * 100)}%)` : ""}`],
    ["Overall Accuracy", stats.answered ? `${accuracy}%` : "—"],
    ["Flagged", String(stats.flagged)],
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">QBank</h1>
        <span className="text-sm text-zinc-500">signed in as {user}</span>
        <ThemeToggle className="ml-auto" />
        <form action="/api/logout" method="post">
          <button className="btn btn-ghost" title="Sign out"><LogOut className="h-4 w-4" /></button>
        </form>
      </header>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-xs uppercase tracking-wide text-zinc-500">{k}</div>
            <div className="mt-1 text-2xl font-semibold">{v}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <BlockBuilder decks={decks} facets={facets} />

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Recent Sessions</h2>
          {!recent.length && <p className="text-sm text-zinc-500">No blocks yet. Build one on the left.</p>}
          <ul className="space-y-2">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.deck_name ?? "All decks"} · <span className="uppercase text-xs">{s.mode}</span></div>
                  <div className="text-xs text-zinc-500">
                    {new Date(s.started_at).toLocaleString()} · {s.answered}/{s.n} answered
                    {s.completed_at && s.answered ? ` · ${Math.round((s.correct / s.n) * 100)}%` : ""}
                  </div>
                </div>
                {s.completed_at ? (
                  <Link className="btn btn-outline" href={`/quiz/${s.id}/review`}>Review</Link>
                ) : (
                  <Link className="btn btn-primary" href={`/quiz/${s.id}`}>Resume</Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
