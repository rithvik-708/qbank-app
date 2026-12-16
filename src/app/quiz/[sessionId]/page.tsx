import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { answerStats, getSession, hideCorrectness, loadQuizData, redactAttempt, redactForTimed } from "@/lib/quiz";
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

  // Practice-exam blocks are taken in order.
  if (session.exam_id && !session.completed_at && session.block_no && session.block_no > 1) {
    const [{ open }] = await query<{ open: number }>(
      `SELECT COUNT(*)::int AS open FROM quiz_sessions
        WHERE exam_id = $1 AND user_id = $2 AND block_no < $3 AND completed_at IS NULL`,
      [session.exam_id, user, session.block_no],
    );
    if (open) redirect(`/exams/${session.exam_id}`);
  }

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
  const hide = hideCorrectness(session);
  const visible = hide ? questions.map(redactForTimed) : questions;
  const shownAttempts = hide ? attempts.map(redactAttempt) : attempts;

  // Answer percentages only where the answer is already visible.
  const revealedIds = review
    ? questions.map((x) => x.id)
    : session.mode === "tutor"
      ? attempts.filter((a) => a.selected_label).map((a) => a.question_id)
      : [];
  const stats = await answerStats(revealedIds);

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
      attempts={shownAttempts}
      initialIndex={initialIndex}
      scratchpad={session.scratchpad}
      stats={stats}
      examId={session.exam_id}
    />
  );
}
