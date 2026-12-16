import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { answerStats, getSession, hideCorrectness, redactAttempt } from "@/lib/quiz";
import type { Attempt, Highlight, Option } from "@/lib/types";

type Body = {
  questionId: number;
  selectedLabel?: string | null;
  isFlagged?: boolean;
  crossedOutLabels?: string[];
  highlights?: Highlight[];
  timeDeltaSec?: number;
};

export async function PATCH(req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  const session = await getSession(sessionId, user);
  if (!session) return NextResponse.json({ error: "session not found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as Body | null;
  const qid = Number(body?.questionId);
  if (!body || !session.question_ids.includes(qid)) {
    return NextResponse.json({ error: "question not in this session" }, { status: 400 });
  }
  const done = !!session.completed_at;

  const [existing] = await query<Attempt>(
    "SELECT selected_label, is_correct FROM user_attempts WHERE session_id = $1 AND question_id = $2",
    [sessionId, qid],
  );

  const sets: string[] = [];
  const vals: unknown[] = [sessionId, user, qid];
  const set = (col: string, v: unknown, cast = "") => {
    vals.push(v);
    sets.push(`${col} = $${vals.length}${cast}`);
  };

  if (body.selectedLabel !== undefined && !done) {
    const locked = session.mode === "tutor" && existing?.selected_label?.trim();
    if (locked) return NextResponse.json({ error: "answer already submitted" }, { status: 409 });
    const label = body.selectedLabel ? String(body.selectedLabel).trim().toUpperCase().slice(0, 1) : null;
    let correct: boolean | null = null;
    if (label) {
      const [q] = await query<{ options_json: Option[] }>("SELECT options_json FROM questions WHERE id = $1", [qid]);
      correct = !!q?.options_json.find((o) => o.label === label)?.is_correct;
    }
    set("selected_label", label);
    set("is_correct", correct);
    sets.push("attempted_at = NOW()");
  }
  if (typeof body.isFlagged === "boolean") {
    set("is_flagged", body.isFlagged);
    if (!sets.includes("attempted_at = NOW()")) sets.push("attempted_at = NOW()");
  }
  if (Array.isArray(body.crossedOutLabels)) {
    set("crossed_out_labels", body.crossedOutLabels.map((l) => String(l).slice(0, 1).toUpperCase()), "::text[]");
  }
  if (Array.isArray(body.highlights)) {
    const hl = body.highlights
      .filter((h) => Number.isInteger(h?.start) && Number.isInteger(h?.end) && h.end > h.start)
      .slice(0, 200)
      .map(({ start, end }) => ({ start, end }));
    set("highlights_json", JSON.stringify(hl), "::jsonb");
  }
  const delta = Math.round(Number(body.timeDeltaSec) || 0);
  if (delta > 0 && !done) {
    vals.push(Math.min(delta, 3600));
    sets.push(`time_spent_sec = user_attempts.time_spent_sec + $${vals.length}`);
  }
  const hide = hideCorrectness(session);
  const shown = (x: Attempt | undefined) => (x && hide ? redactAttempt(x) : (x ?? null));
  if (!sets.length) return NextResponse.json({ ok: true, attempt: shown(existing) });

  // Insert a blank row first so every update path is a plain UPDATE.
  await query(
    `INSERT INTO user_attempts (session_id, user_id, question_id) VALUES ($1, $2, $3)
     ON CONFLICT (session_id, question_id) DO NOTHING`,
    vals.slice(0, 3),
  );
  const [attempt] = await query<Attempt>(
    `UPDATE user_attempts SET ${sets.join(", ")}
      WHERE session_id = $1 AND user_id = $2 AND question_id = $3
      RETURNING question_id, selected_label, is_correct, is_flagged, crossed_out_labels, highlights_json, time_spent_sec`,
    vals,
  );
  if (attempt) attempt.selected_label = attempt.selected_label?.trim() || null;
  // A submitted tutor answer reveals the explanation, so the answer percentages can go with it.
  const stats = !hide && body.selectedLabel ? (await answerStats([qid]))[qid] ?? null : undefined;
  return NextResponse.json({ ok: true, attempt: shown(attempt), ...(stats !== undefined && { stats }) });
}
