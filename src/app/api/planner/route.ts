import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import type { StudyPlan } from "@/lib/types";

export async function PUT(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const b = await readJson<StudyPlan>(req);
  const date = String(b.exam_date ?? "");
  const today = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return bad("Enter a valid exam date.");
  if (date <= today) return bad("The exam date must be in the future.");
  const hours = Number(b.hours_per_day);
  if (!(hours > 0 && hours <= 16)) return bad("Hours per day must be between 0 and 16.");
  const qph = Math.floor(Number(b.questions_per_hour) || 20);
  if (!(qph >= 1 && qph <= 120)) return bad("Questions per hour must be between 1 and 120.");
  const rest = [...new Set((Array.isArray(b.rest_days) ? b.rest_days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  if (rest.length === 7) return bad("Leave at least one study day a week.");
  await query(
    `INSERT INTO study_plans (user_id, exam_date, hours_per_day, questions_per_hour, rest_days, updated_at)
     VALUES ($1, $2, $3, $4, $5::int[], NOW())
     ON CONFLICT (user_id) DO UPDATE SET exam_date = EXCLUDED.exam_date, hours_per_day = EXCLUDED.hours_per_day,
       questions_per_hour = EXCLUDED.questions_per_hour, rest_days = EXCLUDED.rest_days, updated_at = NOW()`,
    [user, date, hours, qph, rest],
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const { user, error } = await apiUser();
  if (error) return error;
  await query("DELETE FROM study_plans WHERE user_id = $1", [user]);
  return NextResponse.json({ ok: true });
}
