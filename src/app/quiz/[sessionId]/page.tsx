import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getSession, loadQuizData, redactForTimed } from "@/lib/quiz";
import QuizRunner from "./QuizRunner";

export const dynamic = "force-dynamic";

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireUser();
  const { sessionId } = await params;
  const { q } = await searchParams;
  const session = await getSession(sessionId, user);
  if (!session) notFound();

  const { questions, attempts } = await loadQuizData(session);
  if (!questions.length) {
    return (
      <main className="p-10">
        <p>This block has no questions (they may have been removed from the database).</p>
        <Link className="btn btn-outline mt-4" href="/dashboard">Back to dashboard</Link>
      </main>
    );
  }

  const review = !!session.completed_at;
  const visible = session.mode === "timed" && !review ? questions.map(redactForTimed) : questions;

  // ?q=N (1-based) jumps to an item; otherwise resume at the first unanswered one.
  const answered = new Set(attempts.filter((a) => a.selected_label).map((a) => a.question_id));
  let initialIndex = Math.max(0, questions.findIndex((x) => !answered.has(x.id)));
  const n = Number(q);
  if (Number.isInteger(n) && n >= 1 && n <= questions.length) initialIndex = n - 1;
  else if (review) initialIndex = 0;

  return (
    <QuizRunner
      sessionId={session.id}
      mode={session.mode}
      durationSec={session.duration_sec}
      review={review}
      questions={visible}
      attempts={attempts}
      initialIndex={initialIndex}
    />
  );
}
