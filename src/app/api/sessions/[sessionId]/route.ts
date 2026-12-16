import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";

/** Session-level settings; for now the scratchpad text. */
export async function PATCH(req: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return bad("session not found", 404);
  const body = await readJson<{ scratchpad: string }>(req);
  if (typeof body.scratchpad !== "string") return bad("nothing to update");
  const rows = await query<{ id: string }>(
    "UPDATE quiz_sessions SET scratchpad = $3 WHERE id = $1 AND user_id = $2 RETURNING id",
    [sessionId, user, body.scratchpad.slice(0, 50_000)],
  );
  if (!rows.length) return bad("session not found", 404);
  return NextResponse.json({ ok: true });
}
