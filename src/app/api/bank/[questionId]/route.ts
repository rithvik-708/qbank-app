import { NextResponse } from "next/server";
import { apiUser, bad, intId, readJson } from "@/lib/apiUser";
import { questionState } from "@/lib/bank";
import { query } from "@/lib/db";
import { answerStats } from "@/lib/quiz";
import type { Media, Option } from "@/lib/types";

/*
 * Question Bank answers are stored as user_attempts rows with no session, so they count
 * towards stats and the "latest answer" everywhere else, without adding a test to Previous Tests.
 * Every row carries the current flag, because the latest row decides whether a question is flagged.
 */

type Q = { options_json: Option[]; explanation_md: string | null; media_json: Media[] };

/** Answer: { label, timeSec } → correctness, the correct label, explanation and answer stats. */
export async function POST(req: Request, { params }: { params: Promise<{ questionId: string }> }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).questionId);
  if (!id) return bad("Bad question id.");
  const body = await readJson<{ label: string; timeSec: number }>(req);
  const label = String(body.label ?? "").trim().toUpperCase().slice(0, 1);

  const [q] = await query<Q>("SELECT options_json, explanation_md, media_json FROM questions WHERE id = $1", [id]);
  if (!q) return bad("Question not found.", 404);
  if (!q.options_json.some((o) => o.label === label)) return bad("Pick one of the options.");

  const correctLabel = q.options_json.find((o) => o.is_correct)?.label ?? null;
  const isCorrect = label === correctLabel;
  const { flagged } = await questionState(user, id);
  const time = Math.min(Math.max(Math.round(Number(body.timeSec) || 0), 0), 3600);
  await query(
    `INSERT INTO user_attempts (session_id, user_id, question_id, selected_label, is_correct, is_flagged, time_spent_sec)
     VALUES (NULL, $1, $2, $3, $4, $5, $6)`,
    [user, id, label, isCorrect, flagged, time],
  );
  const stats = (await answerStats([id]))[id] ?? null;
  return NextResponse.json({
    isCorrect,
    correctLabel,
    explanation: q.explanation_md,
    media: (q.media_json ?? []).filter((m) => m.placement !== "stem"),
    stats,
  });
}

/** Flag / unflag: { flagged }. */
export async function PATCH(req: Request, { params }: { params: Promise<{ questionId: string }> }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).questionId);
  if (!id) return bad("Bad question id.");
  const { flagged } = await readJson<{ flagged: boolean }>(req);
  if (typeof flagged !== "boolean") return bad("flagged must be true or false.");
  const [exists] = await query("SELECT 1 FROM questions WHERE id = $1", [id]);
  if (!exists) return bad("Question not found.", 404);
  await query(
    "INSERT INTO user_attempts (session_id, user_id, question_id, is_flagged) VALUES (NULL, $1, $2, $3)",
    [user, id, flagged],
  );
  return NextResponse.json({ flagged });
}
