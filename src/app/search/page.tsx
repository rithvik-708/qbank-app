import AppNav from "@/components/AppNav";
import { USER_STATE_CTES } from "@/lib/blocks";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";
import PracticeButton from "./PracticeButton";

export const dynamic = "force-dynamic";

type Hit = {
  id: number;
  external_qid: string | null;
  subject: string | null;
  system_tag: string | null;
  snippet: string;
  is_correct: boolean;
};

/**
 * Search questions you have already answered, by keyword or Question ID.
 * Unseen questions stay out of the results so search can't be used to preview them.
 */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = ((await searchParams).q ?? "").trim().slice(0, 200);
  const hits = q
    ? await query<Hit>(
        `WITH ${USER_STATE_CTES}
         SELECT q.id, q.external_qid, q.subject, q.system_tag, ans.is_correct,
                LEFT(regexp_replace(q.stem_md, '\\s+', ' ', 'g'), 220) AS snippet
           FROM questions q JOIN ans ON ans.question_id = q.id
          WHERE q.external_qid = $2
             OR q.stem_md ILIKE '%' || $2 || '%'
             OR q.explanation_md ILIKE '%' || $2 || '%'
          ORDER BY (q.external_qid = $2) DESC, q.id
          LIMIT 50`,
        [user, q],
      )
    : [];

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-4xl space-y-4 p-6">
        <h1 className="text-xl font-semibold">Search your questions</h1>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} autoFocus className="input flex-1" placeholder="Keyword (e.g. HER2, Barrett) or Question ID" />
          <button className="btn btn-primary">Search</button>
        </form>
        <p className="text-xs text-zinc-500">Only questions you have already answered are searchable.</p>
        {q && !hits.length && <p className="card p-4 text-sm text-zinc-500">No answered questions match “{q}”.</p>}
        <ul className="space-y-2">
          {hits.map((h) => (
            <li key={h.id} className="card flex items-start gap-3 p-4 text-sm">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono">ID {h.external_qid ?? h.id}</span>
                  <span>{[h.subject, h.system_tag].filter(Boolean).join(" · ")}</span>
                  <span className={h.is_correct ? "text-green-600" : "text-red-600"}>{h.is_correct ? "last answered correctly" : "last answered incorrectly"}</span>
                </div>
                <p className="line-clamp-3">{h.snippet}</p>
              </div>
              <PracticeButton questionId={h.id} />
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
