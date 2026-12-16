import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { currentUser } from "@/lib/session";

type Body = {
  deckId?: number | null;
  subjects?: string[];
  systems?: string[];
  status?: "all" | "unused" | "incorrect" | "flagged";
  mode?: "tutor" | "timed";
  count?: number;
};

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Body;
  const mode = body.mode === "timed" ? "timed" : "tutor";
  const count = Math.min(Math.max(Math.floor(Number(body.count) || 10), 1), 200);
  const status = body.status ?? "all";

  const params: unknown[] = [user];
  const where: string[] = [];
  if (body.deckId) {
    params.push(body.deckId);
    where.push(`q.deck_id = $${params.length}`);
  }
  if (body.subjects?.length) {
    params.push(body.subjects);
    where.push(`q.subject = ANY($${params.length}::text[])`);
  }
  if (body.systems?.length) {
    params.push(body.systems);
    where.push(`q.system_tag = ANY($${params.length}::text[])`);
  }
  if (status === "unused") where.push("ans.question_id IS NULL");
  if (status === "incorrect") where.push("ans.is_correct = false");
  if (status === "flagged") where.push("fl.is_flagged = true");
  params.push(count);

  const ids = await query<{ id: number }>(
    `WITH ans AS (   -- latest answered attempt per question
       SELECT DISTINCT ON (question_id) question_id, is_correct
         FROM user_attempts WHERE user_id = $1 AND selected_label IS NOT NULL
        ORDER BY question_id, attempted_at DESC
     ), fl AS (      -- latest flag state per question
       SELECT DISTINCT ON (question_id) question_id, is_flagged
         FROM user_attempts WHERE user_id = $1
        ORDER BY question_id, attempted_at DESC
     )
     SELECT q.id FROM questions q
       LEFT JOIN ans ON ans.question_id = q.id
       LEFT JOIN fl  ON fl.question_id  = q.id
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY random() LIMIT $${params.length}`,
    params,
  );
  if (!ids.length) return NextResponse.json({ error: "No questions match those filters." }, { status: 400 });

  const perQ = Number(process.env.TIMED_SECONDS_PER_QUESTION) || 90;
  const [row] = await query<{ id: string }>(
    `INSERT INTO quiz_sessions (user_id, deck_id, mode, question_ids, duration_sec)
     VALUES ($1, $2, $3, $4::int[], $5) RETURNING id`,
    [user, body.deckId || null, mode, ids.map((r) => r.id), mode === "timed" ? ids.length * perQ : null],
  );
  return NextResponse.json({ id: row.id, url: `/quiz/${row.id}` }, { status: 201 });
}
