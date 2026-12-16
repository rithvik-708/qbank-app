"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg space-y-4 p-10">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-zinc-500">
        {error.digest ? `Error ${error.digest}. ` : ""}Check the server logs. The usual cause is a missing or wrong{" "}
        <code>DATABASE_URL</code>, or a database that doesn&apos;t have <code>schema.sql</code> applied yet.
      </p>
      <div className="flex gap-2">
        <button className="btn btn-primary" onClick={reset}>Try again</button>
        <a className="btn btn-outline" href="/dashboard">Dashboard</a>
      </div>
    </main>
  );
}
