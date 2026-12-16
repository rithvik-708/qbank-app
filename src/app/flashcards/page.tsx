import AppNav from "@/components/AppNav";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import FlashcardsApp, { type DeckSummary } from "./FlashcardsApp";

export const dynamic = "force-dynamic";

export default async function FlashcardsPage() {
  const user = await requireUser();
  const [decks, [progress]] = await Promise.all([
    query<DeckSummary>(
      `SELECT deck, COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE due <= NOW())::int AS due,
              COUNT(*) FILTER (WHERE (fsrs_json->>'state')::int = 0)::int AS new
         FROM flashcards WHERE user_id = $1 GROUP BY deck ORDER BY lower(deck)`,
      [user],
    ),
    query<{ today: number; streak: number }>(
      `WITH days AS (
         SELECT DISTINCT (reviewed_at AT TIME ZONE 'UTC')::date AS d FROM flashcard_reviews WHERE user_id = $1
       ), runs AS (
         SELECT d, d - (ROW_NUMBER() OVER (ORDER BY d))::int AS grp FROM days
       )
       SELECT (SELECT COUNT(*) FROM flashcard_reviews
                WHERE user_id = $1 AND reviewed_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS today,
              COALESCE((SELECT COUNT(*) FROM runs WHERE grp = (SELECT grp FROM runs WHERE d = (NOW() AT TIME ZONE 'UTC')::date)), 0)::int AS streak`,
      [user],
    ),
  ]);
  return (
    <>
      <AppNav user={user} />
      <FlashcardsApp decks={decks} reviewedToday={progress.today} streak={progress.streak} />
    </>
  );
}
