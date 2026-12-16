import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { MAX_BLOCK, STATUSES, createSession, existingQuestionIds, pickQuestions } from "@/lib/blocks";
import type { BlockStatus } from "@/lib/types";

type Body = {
  deckId: number | null;
  subjects: string[];
  systems: string[];
  status: BlockStatus;
  mode: "tutor" | "timed";
  count: number;
  /** Practise these exact questions (search, flashcards): a one-off tutor block. */
  questionIds: number[];
};

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 100) : []);

export async function POST(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await readJson<Body>(req);

  if (Array.isArray(body.questionIds)) {
    const ids = await existingQuestionIds(body.questionIds.map(Number));
    if (!ids.length) return bad("Those questions don't exist.");
    const id = await createSession(user, { ids, mode: "tutor", kind: "practice" });
    return NextResponse.json({ id, url: `/quiz/${id}` }, { status: 201 });
  }

  const mode = body.mode === "timed" ? "timed" : "tutor";
  const count = Math.floor(Number(body.count) || 10);
  if (count < 1 || count > MAX_BLOCK) return bad(`A block has 1 to ${MAX_BLOCK} questions.`);
  const status = STATUSES.includes(body.status as BlockStatus) ? (body.status as BlockStatus) : "all";
  const deckId = Number(body.deckId) || null;

  const ids = await pickQuestions(user, {
    deckId,
    subjects: strings(body.subjects),
    systems: strings(body.systems),
    status,
    count,
  });
  if (!ids.length) return bad("No questions match those filters.");
  const id = await createSession(user, { ids, mode, deckId });
  return NextResponse.json({ id, url: `/quiz/${id}` }, { status: 201 });
}
