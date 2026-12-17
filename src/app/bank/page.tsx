import Link from "next/link";
import { Flag, Image as ImageIcon } from "lucide-react";
import AppNav from "@/components/AppNav";
import { BANK_STATUSES, PAGE_SIZE, facets, filterQuery, listBank, parseFilters, type BankRow } from "@/lib/bank";
import { requireUser } from "@/lib/session";
import AutoSubmitForm from "./AutoSubmitForm";

export const dynamic = "force-dynamic";

function Status({ r }: { r: BankRow }) {
  if (r.is_correct === true) return <span className="rounded bg-green-100 px-1.5 py-0.5 text-green-800 dark:bg-green-950 dark:text-green-300">Correct</span>;
  if (r.is_correct === false) return <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950 dark:text-red-300">Incorrect</span>;
  if (r.omitted) return <span className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">Omitted</span>;
  return <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-700 dark:bg-sky-950 dark:text-sky-300">Unused</span>;
}

export default async function BankPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const f = parseFilters(await searchParams);
  const [{ rows, total }, { decks, subjects, systems }] = await Promise.all([listBank(user, f), facets()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const label = (v: string) => v || "Uncategorized";

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-5xl space-y-4 p-6">
        <AutoSubmitForm className="card space-y-3 p-4">
          <div className="flex gap-2">
            <input name="q" defaultValue={f.q} className="input flex-1" placeholder="Search by keyword (e.g. HER2, Barrett) or Question ID" />
            <button className="btn btn-primary">Search</button>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <select name="deck" defaultValue={f.deck ?? ""} className="input">
              <option value="">All decks</option>
              {decks.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.n})</option>)}
            </select>
            <select name="subject" defaultValue={f.subject} className="input">
              <option value="">All subjects</option>
              {subjects.map((s) => <option key={s.v} value={s.v}>{label(s.v)} ({s.n})</option>)}
            </select>
            <select name="system" defaultValue={f.system} className="input">
              <option value="">All systems</option>
              {systems.map((s) => <option key={s.v} value={s.v}>{label(s.v)} ({s.n})</option>)}
            </select>
            <select name="status" defaultValue={f.status} className="input">
              {BANK_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="flex items-center text-xs text-zinc-500">
            {total} question{total === 1 ? "" : "s"}
            {(f.q || f.deck || f.subject || f.system || f.status !== "all") && (
              <Link href="/bank" className="ml-3 text-sky-600 hover:underline">clear filters</Link>
            )}
          </div>
        </AutoSubmitForm>

        {!rows.length && <p className="card p-4 text-sm text-zinc-500">No questions match these filters.</p>}
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/bank/${r.id}${filterQuery(f)}`} className="card block p-4 text-sm hover:ring-2 hover:ring-sky-500">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono">ID {r.external_qid ?? r.id}</span>
                  <span>{[r.subject, r.system_tag].filter(Boolean).join(" · ")}</span>
                  <Status r={r} />
                  {r.flagged && <Flag className="h-3.5 w-3.5 fill-orange-500 text-orange-500" aria-label="Flagged" />}
                  {r.n_media > 0 && (
                    <span className="flex items-center gap-0.5" title={`${r.n_media} image(s)`}>
                      <ImageIcon className="h-3.5 w-3.5" /> {r.n_media}
                    </span>
                  )}
                </div>
                <p className="line-clamp-2">{r.snippet}</p>
              </Link>
            </li>
          ))}
        </ul>

        {pages > 1 && (
          <nav className="flex items-center justify-center gap-3 text-sm">
            {f.page > 1 ? <Link className="btn btn-outline" href={`/bank${filterQuery(f, { page: f.page - 1 })}`}>Previous</Link> : <span />}
            <span className="text-zinc-500">Page {f.page} of {pages}</span>
            {f.page < pages && <Link className="btn btn-outline" href={`/bank${filterQuery(f, { page: f.page + 1 })}`}>Next</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
