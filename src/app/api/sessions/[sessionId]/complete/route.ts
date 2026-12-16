import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function POST(_req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return NextResponse.json({ error: "session not found" }, { status: 404 });
  const rows = await query<{ id: string }>(
    `UPDATE quiz_sessions SET completed_at = COALESCE(completed_at, NOW())
      WHERE id = $1 AND user_id = $2 RETURNING id`,
    [sessionId, user],
  );
  if (!rows.length) return NextResponse.json({ error: "session not found" }, { status: 404 });
  return NextResponse.json({ ok: true, url: `/quiz/${sessionId}/review` });
}
