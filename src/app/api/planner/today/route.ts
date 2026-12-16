import { NextResponse } from "next/server";
import { apiUser, bad } from "@/lib/apiUser";
import { MAX_BLOCK, createSession, pickQuestions } from "@/lib/blocks";
import { buildSchedule, getPlan } from "@/lib/planner";

/** Start a tutor block with today's planned systems (unused questions only). */
export async function POST() {
  const { user, error } = await apiUser();
  if (error) return error;
  const plan = await getPlan(user);
  if (!plan) return bad("No study plan yet.", 404);
  const { days } = await buildSchedule(user, plan);
  const today = days[0];
  if (!today || today.rest || !today.questions) return bad("Nothing new is planned for today.");
  const ids = await pickQuestions(user, {
    systems: today.systems.filter((s) => s !== "Other"),
    status: "unused",
    count: Math.min(today.questions, MAX_BLOCK),
  });
  if (!ids.length) return bad("No unused questions left for today's systems.");
  const id = await createSession(user, { ids, mode: "tutor" });
  return NextResponse.json({ id, url: `/quiz/${id}` }, { status: 201 });
}
