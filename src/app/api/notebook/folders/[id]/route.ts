import { NextResponse } from "next/server";
import { apiUser, bad, intId, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const name = String((await readJson<{ name: string }>(req)).name ?? "").trim().slice(0, 80);
  if (!id || !name) return bad("Folder name is required.");
  try {
    const rows = await query("UPDATE notebook_folders SET name = $3 WHERE id = $1 AND user_id = $2 RETURNING id", [id, user, name]);
    if (!rows.length) return bad("folder not found", 404);
  } catch {
    return bad("A folder with that name already exists.", 409);
  }
  return NextResponse.json({ ok: true });
}

/** Deleting a folder keeps its notes; they become unfiled. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const rows = id ? await query("DELETE FROM notebook_folders WHERE id = $1 AND user_id = $2 RETURNING id", [id, user]) : [];
  if (!rows.length) return bad("folder not found", 404);
  return NextResponse.json({ ok: true });
}
