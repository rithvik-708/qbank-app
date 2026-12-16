import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import type { Note } from "@/lib/types";

const COLS = "n.id, n.folder_id, n.title, n.body_md, n.source_question_id, n.updated_at";

/** ?q= full-text search · ?folder=<id> | unfiled · ?limit= */
export async function GET(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const folder = url.searchParams.get("folder");
  const params: unknown[] = [user];
  const where = ["n.user_id = $1"];
  if (folder === "unfiled") where.push("n.folder_id IS NULL");
  else if (folder && Number(folder) > 0) {
    params.push(Number(folder));
    where.push(`n.folder_id = $${params.length}`);
  }
  let order = "n.updated_at DESC";
  if (q) {
    params.push(q);
    const p = `$${params.length}`;
    // Full-text match, or a plain substring for short/partial words.
    where.push(`(n.search @@ websearch_to_tsquery('english', ${p}) OR n.title ILIKE '%' || ${p} || '%' OR n.body_md ILIKE '%' || ${p} || '%')`);
    order = `ts_rank(n.search, websearch_to_tsquery('english', ${p})) DESC, n.updated_at DESC`;
  }
  const notes = await query<Note>(
    `SELECT ${COLS} FROM notes n WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 200`,
    params,
  );
  return NextResponse.json({ notes });
}

export async function POST(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const b = await readJson<{ title: string; body_md: string; folder_id: number | null; source_question_id: number | null }>(req);
  const title = String(b.title ?? "").trim().slice(0, 200) || "Untitled";
  const body = String(b.body_md ?? "").slice(0, 200_000);
  const folderId = Number(b.folder_id) || null;
  if (folderId) {
    const own = await query("SELECT 1 FROM notebook_folders WHERE id = $1 AND user_id = $2", [folderId, user]);
    if (!own.length) return bad("folder not found", 404);
  }
  const sourceId = Number(b.source_question_id) || null;
  const [note] = await query<Note>(
    `INSERT INTO notes (user_id, folder_id, title, body_md, source_question_id)
     VALUES ($1, $2, $3, $4, (SELECT id FROM questions WHERE id = $5))
     RETURNING id, folder_id, title, body_md, source_question_id, updated_at`,
    [user, folderId, title, body, sourceId],
  );
  return NextResponse.json({ note }, { status: 201 });
}
