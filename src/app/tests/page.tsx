import Link from "next/link";
import AppNav from "@/components/AppNav";
import SessionList from "@/components/SessionList";
import { requireUser } from "@/lib/session";
import { listSessions } from "@/lib/stats";

export const dynamic = "force-dynamic";
const PER_PAGE = 25;

export default async function TestsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const page = Math.max(1, Math.floor(Number((await searchParams).page) || 1));
  const { rows, total } = await listSessions(user, PER_PAGE, (page - 1) * PER_PAGE);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <>
      <AppNav user={user} />
      <main className="mx-auto max-w-4xl space-y-4 p-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold">Previous Tests</h1>
          <span className="text-sm text-zinc-500">{total} in total</span>
          <Link className="btn btn-primary ml-auto" href="/dashboard">New block</Link>
        </div>
        <section className="card p-4">
          <SessionList rows={rows} empty="No tests yet. Create a block from the dashboard." />
        </section>
        {pages > 1 && (
          <nav className="flex items-center justify-center gap-2 text-sm">
            {page > 1 ? <Link className="btn btn-outline" href={`/tests?page=${page - 1}`}>Newer</Link> : <span className="btn btn-outline opacity-40">Newer</span>}
            <span className="text-zinc-500">Page {page} of {pages}</span>
            {page < pages ? <Link className="btn btn-outline" href={`/tests?page=${page + 1}`}>Older</Link> : <span className="btn btn-outline opacity-40">Older</span>}
          </nav>
        )}
      </main>
    </>
  );
}
