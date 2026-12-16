import "server-only";
import { query } from "./db";
import type { BlockStatus, SessionKind } from "./types";

export const MAX_BLOCK = 40;
export const STATUSES: BlockStatus[] = ["all", "unused", "incorrect", "flagged", "omitted"];

export type PickFilters = {
  deckId?: number | null;
  subjects?: string[];
  systems?: string[];
  status?: BlockStatus;
  count: number;
  excludeIds?: number[];
};

/**
 * Per-question state for one user, as CTEs: `ans` latest answered attempt, `fl` latest flag,
 * `om` questions seen in a finished block but never answered. Expects the user as $1.
 */
export const USER_STATE_CTES = `
  ans AS (
    SELECT DISTINCT ON (question_id) question_id, is_correct, time_spent_sec
      FROM user_attempts WHERE user_id = $1 AND selected_label IS NOT NULL
     ORDER BY question_id, attempted_at DESC
  ), fl AS (
    SELECT DISTINCT ON (question_id) question_id, is_flagged
      FROM user_attempts WHERE user_id = $1
     ORDER BY question_id, attempted_at DESC
  ), seen AS (
    SELECT DISTINCT unnest(question_ids) AS question_id
      FROM quiz_sessions WHERE user_id = $1 AND completed_at IS NOT NULL
  ), om AS (
    SELECT seen.question_id FROM seen LEFT JOIN ans USING (question_id) WHERE ans.question_id IS NULL
  )`;

/** Random question ids matching the filters (at most `count`). */
export async function pickQuestions(user: string, f: PickFilters): Promise<number[]> {
  const params: unknown[] = [user];
  const where: string[] = [];
  const add = (sql: (n: string) => string, v: unknown) => {
    params.push(v);
    where.push(sql(`$${params.length}`));
  };
  if (f.deckId) add((p) => `q.deck_id = ${p}`, f.deckId);
  if (f.subjects?.length) add((p) => `q.subject = ANY(${p}::text[])`, f.subjects);
  if (f.systems?.length) add((p) => `q.system_tag = ANY(${p}::text[])`, f.systems);
  if (f.excludeIds?.length) add((p) => `NOT (q.id = ANY(${p}::int[]))`, f.excludeIds);
  const status = f.status ?? "all";
  if (status === "unused") where.push("ans.question_id IS NULL AND om.question_id IS NULL");
  if (status === "incorrect") where.push("ans.is_correct = false");
  if (status === "flagged") where.push("fl.is_flagged = true");
  if (status === "omitted") where.push("om.question_id IS NOT NULL");
  params.push(Math.max(1, Math.floor(f.count)));

  const rows = await query<{ id: number }>(
    `WITH ${USER_STATE_CTES}
     SELECT q.id FROM questions q
       LEFT JOIN ans ON ans.question_id = q.id
       LEFT JOIN fl  ON fl.question_id  = q.id
       LEFT JOIN om  ON om.question_id  = q.id
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY random() LIMIT $${params.length}`,
    params,
  );
  return rows.map((r) => r.id);
}

/** Ids from the list that exist, in the given order. */
export async function existingQuestionIds(ids: number[]): Promise<number[]> {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_BLOCK);
  if (!clean.length) return [];
  const rows = await query<{ id: number }>("SELECT id FROM questions WHERE id = ANY($1::int[])", [clean]);
  const ok = new Set(rows.map((r) => r.id));
  return clean.filter((id) => ok.has(id));
}

export function timedSeconds(n: number): number {
  return n * (Number(process.env.TIMED_SECONDS_PER_QUESTION) || 90);
}

export async function createSession(
  user: string,
  s: {
    ids: number[];
    mode: "tutor" | "timed";
    deckId?: number | null;
    kind?: SessionKind;
    durationSec?: number | null;
    examId?: string | null;
    blockNo?: number | null;
  },
): Promise<string> {
  const duration = s.mode === "timed" ? (s.durationSec ?? timedSeconds(s.ids.length)) : null;
  const [row] = await query<{ id: string }>(
    `INSERT INTO quiz_sessions (user_id, deck_id, mode, question_ids, duration_sec, kind, exam_id, block_no)
     VALUES ($1, $2, $3, $4::int[], $5, $6, $7, $8) RETURNING id`,
    [user, s.deckId || null, s.mode, s.ids, duration, s.kind ?? "block", s.examId ?? null, s.blockNo ?? null],
  );
  return row.id;
}
