import AppNav from "@/components/AppNav";
import StartTodayButton from "@/components/StartTodayButton";
import { buildSchedule, getPlan } from "@/lib/planner";
import { requireUser } from "@/lib/session";
import PlanForm from "./PlanForm";

export const dynamic = "force-dynamic";

export default async function PlannerPage() {
  const user = await requireUser();
  const plan = await getPlan(user);
  const schedule = plan ? await buildSchedule(user, plan) : null;
  const today = schedule?.days[0];

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 p-6 lg:grid-cols-[340px_1fr]">
        <PlanForm plan={plan} />
        <section className="space-y-4">
          <h1 className="text-xl font-semibold">Study schedule</h1>
          {!schedule && <p className="card p-4 text-sm text-zinc-500">Enter your exam date and daily hours to get a day-by-day plan.</p>}
          {schedule && (
            <>
              <div className="card grid grid-cols-2 gap-4 p-4 text-sm md:grid-cols-4">
                <div><div className="text-xs uppercase text-zinc-500">Days to exam</div><div className="text-xl font-semibold tabular-nums">{schedule.days.length}</div></div>
                <div><div className="text-xs uppercase text-zinc-500">Study days</div><div className="text-xl font-semibold tabular-nums">{schedule.studyDays}</div></div>
                <div><div className="text-xs uppercase text-zinc-500">Unused questions</div><div className="text-xl font-semibold tabular-nums">{schedule.unused}</div></div>
                <div><div className="text-xs uppercase text-zinc-500">Target per day</div><div className="text-xl font-semibold tabular-nums">{schedule.perDay}</div></div>
              </div>
              {schedule.shortfall > 0 && (
                <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  {schedule.shortfall} unused questions don&apos;t fit before the exam. Add study hours, raise questions per hour, or remove a rest day.
                </p>
              )}
              {today && !today.rest && today.questions > 0 && <StartTodayButton />}
              <ol className="card divide-y divide-zinc-200 dark:divide-zinc-800">
                {schedule.days.map((d, i) => (
                  <li key={d.date} className={`flex gap-4 p-3 text-sm ${i === 0 ? "bg-sky-50 dark:bg-sky-950/40" : ""} ${d.rest ? "text-zinc-500" : ""}`}>
                    <div className="w-28 shrink-0">
                      <div className="font-medium">{i === 0 ? "Today" : new Date(`${d.date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}</div>
                      {d.rest && <div className="text-xs">Rest</div>}
                      {d.exam && <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">Practice exam</div>}
                    </div>
                    <ul className="list-disc space-y-0.5 pl-4">{d.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </main>
    </>
  );
}
