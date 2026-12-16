import "server-only";
import { query } from "./db";
import { USER_STATE_CTES } from "./blocks";
import type { StudyPlan } from "./types";

export type PlanDay = {
  date: string; // YYYY-MM-DD
  rest: boolean;
  questions: number;
  systems: string[];
  exam: boolean;
  tasks: string[];
};

export type Schedule = {
  days: PlanDay[];
  unused: number;
  perDay: number;
  studyDays: number;
  shortfall: number; // unused questions that do not fit before the exam
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

export async function getPlan(user: string): Promise<StudyPlan | null> {
  const [p] = await query<StudyPlan>(
    `SELECT exam_date::text AS exam_date, hours_per_day::float AS hours_per_day, questions_per_hour, rest_days
       FROM study_plans WHERE user_id = $1`,
    [user],
  );
  return p ?? null;
}

/**
 * Spread the unused questions over the study days before the exam, weakest systems first.
 * Recomputed from current progress every time, so it adapts as blocks get done.
 */
export async function buildSchedule(user: string, plan: StudyPlan, today = new Date()): Promise<Schedule> {
  const systems = await query<{ system: string; unused: number; answered: number; correct: number }>(
    `WITH ${USER_STATE_CTES}
     SELECT COALESCE(NULLIF(q.system_tag, ''), 'Other') AS system,
            COUNT(*) FILTER (WHERE ans.question_id IS NULL)::int AS unused,
            COUNT(ans.question_id)::int AS answered,
            COUNT(*) FILTER (WHERE ans.is_correct)::int AS correct
       FROM questions q LEFT JOIN ans ON ans.question_id = q.id
      GROUP BY 1`,
    [user],
  );
  // Weakest first: lowest accuracy, untouched systems after those with known weaknesses.
  const queue = systems
    .filter((s) => s.unused > 0)
    .sort((a, b) => {
      const acc = (s: typeof a) => (s.answered ? s.correct / s.answered : 0.75);
      return acc(a) - acc(b) || b.unused - a.unused;
    })
    .map((s) => ({ ...s }));
  const unused = queue.reduce((n, s) => n + s.unused, 0);

  const start = new Date(`${iso(today)}T00:00:00Z`);
  const end = new Date(`${plan.exam_date}T00:00:00Z`);
  const total = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
  const perDay = Math.max(1, Math.round(plan.hours_per_day * plan.questions_per_hour));
  const rest = new Set(plan.rest_days);

  const days: PlanDay[] = [];
  let studyDays = 0;
  for (let i = 0; i < total; i++) {
    const d = addDays(start, i);
    const isRest = rest.has(d.getUTCDay());
    const daysLeft = total - i;
    // One practice exam a week in the last three weeks (on the first study day of each of those weeks).
    const exam = !isRest && daysLeft <= 21 && daysLeft % 7 === 0;
    const day: PlanDay = { date: iso(d), rest: isRest, questions: 0, systems: [], exam, tasks: [] };
    if (isRest) {
      day.tasks.push("Rest day: light flashcard review and re-read incorrect questions");
    } else {
      studyDays++;
      let need = exam ? 0 : perDay;
      while (need > 0 && queue.length) {
        const s = queue[0];
        const take = Math.min(need, s.unused);
        s.unused -= take;
        need -= take;
        day.questions += take;
        if (!day.systems.includes(s.system)) day.systems.push(s.system);
        if (!s.unused) queue.shift();
      }
      if (exam) day.tasks.push("Practice exam, then review every block");
      if (day.questions) day.tasks.push(`${day.questions} new questions: ${day.systems.join(", ")}`);
      else if (!exam) day.tasks.push("Review incorrect and flagged questions");
      day.tasks.push("Flashcard reviews that are due");
    }
    days.push(day);
  }
  const shortfall = queue.reduce((n, s) => n + s.unused, 0);
  return { days, unused, perDay, studyDays, shortfall };
}
