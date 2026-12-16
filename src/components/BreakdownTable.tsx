export type Bucket = { name: string; total: number; correct: number };

export function breakdown(rows: { key: string | null; correct: boolean }[]): Bucket[] {
  const map = new Map<string, Bucket>();
  for (const r of rows) {
    const name = r.key || "Uncategorized";
    const b = map.get(name) ?? { name, total: 0, correct: 0 };
    b.total += 1;
    b.correct += r.correct ? 1 : 0;
    map.set(name, b);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export default function BreakdownTable({ title, rows, empty = "No answers yet." }: { title: string; rows: Bucket[]; empty?: string }) {
  return (
    <div className="card p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {!rows.length && <p className="text-sm text-zinc-500">{empty}</p>}
      {!!rows.length && (
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500">
            <tr><th className="py-1">Name</th><th>Correct</th><th className="w-1/3">%</th></tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const pct = b.total ? Math.round((b.correct / b.total) * 100) : 0;
              return (
                <tr key={b.name} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-1.5 pr-2">{b.name}</td>
                  <td className="tabular-nums">{b.correct}/{b.total}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded bg-zinc-200 dark:bg-zinc-800">
                        <div className={`h-2 rounded ${pct >= 70 ? "bg-green-500" : pct >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-9 text-right tabular-nums">{pct}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
