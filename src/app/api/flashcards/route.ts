import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import { newCard } from "@/lib/srs";
import type { Flashcard } from "@/lib/types";
import { CARD_COLS } from "@/lib/cards";


/** ?deck= · ?due=1 (only cards due now, oldest first) · ?q= text search */
export async function GET(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const url = new URL(req.url);
  const params: unknown[] = [user];
  const where = ["user_id = $1"];
  const deck = url.searchParams.get("deck");
  if (deck) {
    params.push(deck);
    where.push(`deck = $${params.length}`);
  }
  const q = url.searchParams.get("q")?.trim();
  if (q) {
    params.push(q);
    where.push(`(front_md ILIKE '%' || $${params.length} || '%' OR back_md ILIKE '%' || $${params.length} || '%')`);
  }
  const due = url.searchParams.get("due") === "1";
  if (due) where.push("due <= NOW()");
  const cards = await query<Flashcard>(
    `SELECT ${CARD_COLS} FROM flashcards WHERE ${where.join(" AND ")}
      ORDER BY ${due ? "due" : "created_at DESC"} LIMIT 500`,
    params,
  );
  return NextResponse.json({ cards });
}

export async function POST(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const b = await readJson<{ deck: string; front_md: string; back_md: string; image_url: string; source_question_id: number }>(req);
  const front = String(b.front_md ?? "").trim().slice(0, 20_000);
  const back = String(b.back_md ?? "").trim().slice(0, 20_000);
  const image = typeof b.image_url === "string" && /^(\/media\/|https:\/\/)/.test(b.image_url) ? b.image_url.slice(0, 1000) : null;
  if (!front || (!back && !image)) return bad("A card needs a front and a back.");
  const deck = String(b.deck ?? "").trim().slice(0, 80) || "General";
  const card = newCard();
  const [row] = await query<Flashcard>(
    `INSERT INTO flashcards (user_id, deck, front_md, back_md, image_url, source_question_id, fsrs_json, due)
     VALUES ($1, $2, $3, $4, $5, (SELECT id FROM questions WHERE id = $6), $7::jsonb, $8)
     RETURNING ${CARD_COLS}`,
    [user, deck, front, back, image, Number(b.source_question_id) || null, JSON.stringify(card), card.due.toISOString()],
  );
  return NextResponse.json({ card: row }, { status: 201 });
}
