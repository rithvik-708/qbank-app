import { NextResponse } from "next/server";
import { apiUser, bad, intId, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import type { Flashcard } from "@/lib/types";
import { CARD_COLS } from "@/lib/cards";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  if (!id) return bad("card not found", 404);
  const b = await readJson<{ deck: string; front_md: string; back_md: string }>(req);
  const sets: string[] = [];
  const vals: unknown[] = [id, user];
  for (const [col, max] of [["deck", 80], ["front_md", 20_000], ["back_md", 20_000]] as const) {
    const v = b[col];
    if (typeof v !== "string") continue;
    const t = v.trim().slice(0, max);
    if (!t && col !== "back_md") return bad(`${col === "deck" ? "Deck" : "Front"} can't be empty.`);
    vals.push(t);
    sets.push(`${col} = $${vals.length}`);
  }
  if (!sets.length) return bad("nothing to update");
  const [card] = await query<Flashcard>(
    `UPDATE flashcards SET ${sets.join(", ")} WHERE id = $1 AND user_id = $2 RETURNING ${CARD_COLS}`,
    vals,
  );
  return card ? NextResponse.json({ card }) : bad("card not found", 404);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const rows = id ? await query("DELETE FROM flashcards WHERE id = $1 AND user_id = $2 RETURNING id", [id, user]) : [];
  return rows.length ? NextResponse.json({ ok: true }) : bad("card not found", 404);
}
