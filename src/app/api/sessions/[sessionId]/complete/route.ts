import { NextResponse } from "next/server";
import { apiUser, bad } from "@/lib/apiUser";
import { query } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return bad("session not found", 404);
  const rows = await query<{ id: string; exam_id: string | null }>(
    `UPDATE quiz_sessions SET completed_at = COALESCE(completed_at, NOW())
      WHERE id = $1 AND user_id = $2 RETURNING id, exam_id`,
    [sessionId, user],
  );
  if (!rows.length) return bad("session not found", 404);

  const examId = rows[0].exam_id;
  if (examId) {
    // The exam is finished when its last block is.
    await query(
      `UPDATE practice_exams e SET completed_at = COALESCE(e.completed_at, NOW())
        WHERE e.id = $1 AND e.user_id = $2
          AND NOT EXISTS (SELECT 1 FROM quiz_sessions s WHERE s.exam_id = e.id AND s.completed_at IS NULL)`,
      [examId, user],
    );
    return NextResponse.json({ ok: true, url: `/exams/${examId}` });
  }
  return NextResponse.json({ ok: true, url: `/quiz/${sessionId}/review` });
}
