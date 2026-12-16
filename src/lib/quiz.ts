import "server-only";
import { query } from "./db";
import type { Attempt, Question, QuizSession } from "./types";

export async function getSession(sessionId: string, user: string): Promise<QuizSession | null> {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return null;
  const rows = await query<QuizSession>(
    `SELECT id, user_id, deck_id, mode, question_ids, duration_sec, started_at, completed_at
       FROM quiz_sessions WHERE id = $1 AND user_id = $2`,
    [sessionId, user],
  );
  const s = rows[0];
  if (!s) return null;
  const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);
  return { ...s, started_at: iso(s.started_at)!, completed_at: iso(s.completed_at) };
}

/** Questions in session order plus this session's attempts. */
export async function loadQuizData(session: QuizSession) {
  const [questions, attempts] = await Promise.all([
    query<Question>(
      `SELECT id, external_qid, subject, system_tag, stem_md, options_json, explanation_md, media_json
         FROM questions WHERE id = ANY($1::int[])`,
      [session.question_ids],
    ),
    query<Attempt>(
      `SELECT question_id, selected_label, is_correct, is_flagged, crossed_out_labels, highlights_json, time_spent_sec
         FROM user_attempts WHERE session_id = $1`,
      [session.id],
    ),
  ]);
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ordered = session.question_ids.map((id) => byId.get(id)).filter((q): q is Question => !!q);
  for (const a of attempts) a.selected_label = a.selected_label?.trim() || null;
  return { questions: ordered, attempts };
}

/** Hide answers while a timed block is still running. */
export function redactForTimed(q: Question): Question {
  return {
    ...q,
    options_json: q.options_json.map(({ label, text }) => ({ label, text })),
    explanation_md: null,
    media_json: (q.media_json ?? []).filter((m) => m.placement === "stem"),
  };
}
