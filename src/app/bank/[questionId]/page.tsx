import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AppNav from "@/components/AppNav";
import { filterQuery, neighbours, parseFilters, questionState } from "@/lib/bank";
import { query } from "@/lib/db";
import { intId } from "@/lib/apiUser";
import { requireUser } from "@/lib/session";
import type { Question } from "@/lib/types";
import BankQuestion from "./BankQuestion";

export const dynamic = "force-dynamic";

export default async function BankQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ questionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const id = intId((await params).questionId);
  if (!id) notFound();
  const f = parseFilters(await searchParams);

  const [[q], state, nb] = await Promise.all([
    query<Question>(
      `SELECT id, external_qid, subject, system_tag, stem_md, options_json, explanation_md, media_json
         FROM questions WHERE id = $1`,
      [id],
    ),
    questionState(user, id),
    neighbours(user, f, id),
  ]);
  if (!q) notFound();

  // The answer, explanation and explanation images are sent only after the user answers.
  const shown = {
    id: q.id,
    external_qid: q.external_qid,
    subject: q.subject,
    system_tag: q.system_tag,
    stem_md: q.stem_md,
    options: q.options_json.map(({ label, text }) => ({ label, text })),
    stemMedia: (q.media_json ?? []).filter((m) => m.placement === "stem"),
  };
  const qs = filterQuery({ ...f, page: 1 });
  const back = `/bank${filterQuery(f, f.page > 1 ? { page: f.page } : {})}`;

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-4xl space-y-4 p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={back} className="btn btn-ghost px-2"><ArrowLeft className="h-4 w-4" /> Question Bank</Link>
          {nb && <span className="text-xs text-zinc-500">{nb.pos} of {nb.total}</span>}
          <span className="ml-auto flex gap-2">
            {nb?.prev ? <Link className="btn btn-outline" href={`/bank/${nb.prev}${qs}`}>Previous</Link> : null}
            {nb?.next ? <Link className="btn btn-outline" href={`/bank/${nb.next}${qs}`}>Next</Link> : null}
          </span>
        </div>
        <BankQuestion key={q.id} q={shown} last={state.answered ? state.is_correct : null} flagged={state.flagged} />
      </main>
    </>
  );
}
