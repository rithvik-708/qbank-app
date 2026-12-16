import Link from "next/link";
import { CalendarDays, Layers } from "lucide-react";
import AppNav from "@/components/AppNav";
import SessionList from "@/components/SessionList";
import StartTodayButton from "@/components/StartTodayButton";
import { query } from "@/lib/db";
import { buildSchedule, getPlan } from "@/lib/planner";
import { requireUser } from "@/lib/session";
import { fmtTime, listSessions, overview } from "@/lib/stats";
import BlockBuilder, { type Deck, type Facet } from "./BlockBuilder";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();

  const [decks, facets, stats, recent, [cards], plan] = await Promise.all([
    query<Deck>(
      `SELECT d.id, d.name, COUNT(q.id)::int AS n FROM decks d LEFT JOIN questions q ON q.deck_id = d.id
        GROUP BY d.id ORDER BY d.name`,
    ),
    query<Facet>(
      `SELECT deck_id, COALESCE(subject, '') AS subject, COALESCE(system_tag, '') AS system_tag, COUNT(*)::int AS n
         FROM questions GROUP BY 1, 2, 3`,
    ),
    overview(user),
    listSessions(user, 5),
    query<{ due: number; total: number }>(
      "SELECT COUNT(*) FILTER (WHERE due <= NOW())::int AS due, COUNT(*)::int AS total FROM flashcards WHERE user_id = $1",
      [user],
    ),
    getPlan(user),
  ]);
  const today = plan ? (await buildSchedule(user, plan)).days[0] : null;

  const answered = stats.correct + stats.incorrect;
  const tiles: [string, string][] = [
    ["QBank used", `${stats.used}/${stats.total}${stats.total ? ` (${Math.round((stats.used / stats.total) * 100)}%)` : ""}`],
    ["Accuracy", answered ? `${Math.round((stats.correct / answered) * 100)}%` : "—"],
    ["Avg time / question", stats.avgTime ? fmtTime(stats.avgTime) : "—"],
    ["Flagged", String(stats.flagged)],
  ];

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-6xl space-y-6 p-6">
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {tiles.map(([k, v]) => (
            <div key={k} className="card p-4">
              <div className="text-xs uppercase tracking-wide text-zinc-500">{k}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
          <BlockBuilder decks={decks} facets={facets} />

          <div className="space-y-6">
            <section className="card space-y-2 p-4">
              <h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4" /> Today</h2>
              {!plan && (
                <p className="text-sm text-zinc-500">
                  No study plan yet. <Link className="text-sky-600 hover:underline" href="/planner">Set your exam date</Link> to get a daily schedule.
                </p>
              )}
              {plan && today && (
                <>
                  <ul className="list-disc pl-5 text-sm">{today.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
                  {!today.rest && today.questions > 0 && <StartTodayButton />}
                </>
              )}
              {plan && !today && <p className="text-sm text-zinc-500">Your exam date has passed. <Link className="text-sky-600 hover:underline" href="/planner">Update the plan</Link>.</p>}
              <div className="flex items-center gap-2 border-t border-zinc-200 pt-2 text-sm dark:border-zinc-800">
                <Layers className="h-4 w-4 text-zinc-500" />
                {cards.due} flashcard{cards.due === 1 ? "" : "s"} due
                <Link className="btn btn-outline ml-auto py-1" href="/flashcards">{cards.due ? "Review" : "Flashcards"}</Link>
              </div>
            </section>

            <section className="card p-4">
              <div className="mb-3 flex items-center">
                <h2 className="font-semibold">Recent Tests</h2>
                <Link className="ml-auto text-sm text-sky-600 hover:underline" href="/tests">View all ({recent.total})</Link>
              </div>
              <SessionList rows={recent.rows} empty="No blocks yet. Build one on the left." />
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
