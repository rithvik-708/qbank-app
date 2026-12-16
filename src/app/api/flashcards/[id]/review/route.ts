import { NextResponse } from "next/server";
import { apiUser, bad, intId, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import { RATINGS, preview, review, type Rating } from "@/lib/srs";
import type { Flashcard } from "@/lib/types";
import { CARD_COLS } from "@/lib/cards";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: number | null, user: string) {
  if (!id) return null;
  const [row] = await query<{ fsrs_json: unknown }>("SELECT fsrs_json FROM flashcards WHERE id = $1 AND user_id = $2", [id, user]);
  return row ?? null;
}

/** When each rating would bring the card back (for the button labels). */
export async function GET(_req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const row = await load(intId((await params).id), user);
  return row ? NextResponse.json({ next: preview(row.fsrs_json) }) : bad("card not found", 404);
}

export async function POST(req: Request, { params }: Ctx) {
  const { user, error } = await apiUser();
  if (error) return error;
  const id = intId((await params).id);
  const rating = Number((await readJson<{ rating: number }>(req)).rating) as Rating;
  if (!RATINGS.includes(rating)) return bad("rating must be 1 (Again) to 4 (Easy)");
  const row = await load(id, user);
  if (!row) return bad("card not found", 404);
  const next = review(row.fsrs_json, rating);
  const [[card]] = await Promise.all([
    query<Flashcard>(
      `UPDATE flashcards SET fsrs_json = $3::jsonb, due = $4 WHERE id = $1 AND user_id = $2 RETURNING ${CARD_COLS}`,
      [id, user, JSON.stringify(next), next.due.toISOString()],
    ),
    query("INSERT INTO flashcard_reviews (card_id, user_id, rating) VALUES ($1, $2, $3)", [id, user, rating]),
  ]);
  return NextResponse.json({ card });
}
