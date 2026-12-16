import { NextResponse } from "next/server";
import { apiUser, bad, intId, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import type { Note } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };
const RET = "RETURNING id, folder_id, title, body_md, source_question_id, updated_at";

export async function GET(_req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const [note] = id
    ? await query<Note>("SELECT id, folder_id, title, body_md, source_question_id, updated_at FROM notes WHERE id = $1 AND user_id = $2", [id, user])
    : [];
  return note ? NextResponse.json({ note }) : bad("note not found", 404);
}

/** Body: any of title, body_md, folder_id (null = unfiled), or append (text added at the end). */
export async function PATCH(req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  if (!id) return bad("note not found", 404);
  const b = await readJson<{ title: string; body_md: string; folder_id: number | null; append: string }>(req);

  const sets: string[] = [];
  const vals: unknown[] = [id, user];
  const set = (sql: (p: string) => string, v: unknown) => {
    vals.push(v);
    sets.push(sql(`$${vals.length}`));
  };
  if (typeof b.title === "string") set((p) => `title = ${p}`, b.title.trim().slice(0, 200) || "Untitled");
  if (typeof b.body_md === "string") set((p) => `body_md = ${p}`, b.body_md.slice(0, 200_000));
  if (typeof b.append === "string" && b.append.trim() && typeof b.body_md !== "string") {
    set((p) => `body_md = LEFT(CASE WHEN body_md = '' THEN ${p} ELSE body_md || E'\\n\\n' || ${p} END, 200000)`, b.append.slice(0, 50_000));
  }
  if ("folder_id" in b) {
    const folderId = Number(b.folder_id) || null;
    if (folderId) {
      const own = await query("SELECT 1 FROM notebook_folders WHERE id = $1 AND user_id = $2", [folderId, user]);
      if (!own.length) return bad("folder not found", 404);
    }
    set((p) => `folder_id = ${p}`, folderId);
  }
  if (!sets.length) return bad("nothing to update");
  const [note] = await query<Note>(
    `UPDATE notes SET ${sets.join(", ")}, updated_at = NOW() WHERE id = $1 AND user_id = $2 ${RET}`,
    vals,
  );
  return note ? NextResponse.json({ note }) : bad("note not found", 404);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const rows = id ? await query("DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id", [id, user]) : [];
  return rows.length ? NextResponse.json({ ok: true }) : bad("note not found", 404);
}
