import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { MAX_BLOCK, createSession, pickQuestions } from "@/lib/blocks";
import { query } from "@/lib/db";

type Body = { name: string; blockCount: number; blockSize: number; minutesPerBlock: number; deckId: number | null };

/** A practice exam: several timed blocks with no repeated questions, all created up front. */
export async function POST(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const b = await readJson<Body>(req);
  const blocks = Math.floor(Number(b.blockCount));
  const size = Math.floor(Number(b.blockSize));
  const minutes = Math.floor(Number(b.minutesPerBlock));
  if (!(blocks >= 1 && blocks <= 8)) return bad("Choose 1 to 8 blocks.");
  if (!(size >= 1 && size <= MAX_BLOCK)) return bad(`Choose 1 to ${MAX_BLOCK} questions per block.`);
  if (!(minutes >= 1 && minutes <= 180)) return bad("Choose 1 to 180 minutes per block.");
  const deckId = Number(b.deckId) || null;

  const [{ n }] = await query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM questions ${deckId ? "WHERE deck_id = $1" : ""}`,
    deckId ? [deckId] : [],
  );
  if (n < blocks * size) {
    return bad(`Only ${n} questions are available; ${blocks} × ${size} needs ${blocks * size}.`);
  }

  // Prefer questions not answered yet, then top up from the rest.
  const picked: number[][] = [];
  const used: number[] = [];
  for (let i = 0; i < blocks; i++) {
    let ids = await pickQuestions(user, { deckId, status: "unused", count: size, excludeIds: used });
    if (ids.length < size) {
      ids = ids.concat(await pickQuestions(user, { deckId, count: size - ids.length, excludeIds: [...used, ...ids] }));
    }
    used.push(...ids);
    picked.push(ids);
  }

  const name = String(b.name ?? "").trim().slice(0, 100) || `Practice exam ${new Date().toISOString().slice(0, 10)}`;
  const [exam] = await query<{ id: string }>(
    `INSERT INTO practice_exams (user_id, name, block_count, block_size, minutes_per_block)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [user, name, blocks, size, minutes],
  );
  for (let i = 0; i < picked.length; i++) {
    await createSession(user, {
      ids: picked[i],
      mode: "timed",
      deckId,
      kind: "exam",
      examId: exam.id,
      blockNo: i + 1,
      durationSec: minutes * 60,
    });
  }
  return NextResponse.json({ id: exam.id, url: `/exams/${exam.id}` }, { status: 201 });
}
