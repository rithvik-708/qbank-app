import "server-only";
import { query } from "./db";
import { USER_STATE_CTES } from "./blocks";

export type Overview = {
  total: number;
  used: number; // answered at least once
  correct: number; // latest answer correct
  incorrect: number;
  omitted: number;
  flagged: number;
  avgTime: number; // seconds per answered question
};

/** Counts use each question's latest answer. */
export async function overview(user: string): Promise<Overview> {
  const [o] = await query<Overview>(
    `WITH ${USER_STATE_CTES}
     SELECT (SELECT COUNT(*) FROM questions)::int AS total,
            (SELECT COUNT(*) FROM ans)::int AS used,
            (SELECT COUNT(*) FROM ans WHERE is_correct)::int AS correct,
            (SELECT COUNT(*) FROM ans WHERE NOT is_correct)::int AS incorrect,
            (SELECT COUNT(*) FROM om)::int AS omitted,
            (SELECT COUNT(*) FROM fl WHERE is_flagged)::int AS flagged,
            COALESCE((SELECT AVG(time_spent_sec) FROM user_attempts
                       WHERE user_id = $1 AND selected_label IS NOT NULL AND time_spent_sec > 0), 0)::float AS "avgTime"`,
    [user],
  );
  return o;
}

export type SessionRow = {
  id: string;
  mode: "tutor" | "timed";
  kind: string;
  exam_id: string | null;
  block_no: number | null;
  deck_name: string | null;
  n: number;
  answered: number;
  correct: number;
  time: number;
  started_at: string;
  completed_at: string | null;
};

export async function listSessions(user: string, limit: number, offset = 0): Promise<{ rows: SessionRow[]; total: number }> {
  const [rows, [{ total }]] = await Promise.all([
    query<SessionRow>(
      `SELECT s.id, s.mode, COALESCE(s.kind, 'block') AS kind, s.exam_id, s.block_no, d.name AS deck_name,
              cardinality(s.question_ids) AS n, s.started_at, s.completed_at,
              COUNT(a.selected_label)::int AS answered, COUNT(*) FILTER (WHERE a.is_correct)::int AS correct,
              COALESCE(SUM(a.time_spent_sec), 0)::int AS time
         FROM quiz_sessions s
         LEFT JOIN decks d ON d.id = s.deck_id
         LEFT JOIN user_attempts a ON a.session_id = s.id
        WHERE s.user_id = $1
        GROUP BY s.id, d.name ORDER BY s.started_at DESC LIMIT $2 OFFSET $3`,
      [user, limit, offset],
    ),
    query<{ total: number }>("SELECT COUNT(*)::int AS total FROM quiz_sessions WHERE user_id = $1", [user]),
  ]);
  return { rows, total };
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
