"use client";

import { useState } from "react";

export type ScorePoint = { id: string; date: string; score: number; correct: number; n: number; label: string };

const W = 640;
const H = 220;
const PAD = { l: 40, r: 16, t: 14, b: 28 };

/** Score of each finished block over time: one series, 2px line, hover crosshair + tooltip, table view. */
export default function ScoreChart({ points }: { points: ScorePoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  if (!points.length) return <p className="text-sm text-zinc-500">Finish a block to see your score trend.</p>;

  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.t + ih - (v / 100) * ih;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const last = points[points.length - 1];
  const h = hover != null ? points[hover] : null;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span className="text-zinc-500">{points.length} finished block{points.length === 1 ? "" : "s"} · latest {last.score}%</span>
        <button className="btn btn-ghost ml-auto py-0.5 text-xs" onClick={() => setTable((t) => !t)}>{table ? "Show chart" : "Show table"}</button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-zinc-500"><tr><th className="py-1">Date</th><th>Block</th><th className="text-right">Correct</th><th className="text-right">Score</th></tr></thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.id} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-1">{new Date(p.date).toLocaleString()}</td><td>{p.label}</td>
                  <td className="text-right tabular-nums">{p.correct}/{p.n}</td><td className="text-right tabular-nums">{p.score}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full touch-none select-none"
            role="img"
            aria-label={`Block scores over time, latest ${last.score}%`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeWidth={1} />
                <text x={PAD.l - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px]">{v}%</text>
              </g>
            ))}
            <text x={x(0)} y={H - 8} textAnchor={points.length === 1 ? "middle" : "start"} className="fill-zinc-500 text-[11px]">{fmtDate(points[0].date)}</text>
            {points.length > 1 && <text x={x(points.length - 1)} y={H - 8} textAnchor="end" className="fill-zinc-500 text-[11px]">{fmtDate(last.date)}</text>}
            {h && hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} className="stroke-zinc-400 dark:stroke-zinc-600" strokeWidth={1} />}
            <path d={path} fill="none" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <circle
                key={p.id}
                cx={x(i)}
                cy={y(p.score)}
                r={hover === i ? 5.5 : 4}
                className="fill-sky-600 stroke-zinc-50 dark:fill-sky-400 dark:stroke-zinc-900"
                strokeWidth={2}
              />
            ))}
            <text x={x(points.length - 1)} y={y(last.score) - 10} textAnchor={points.length === 1 ? "middle" : "end"} className="fill-zinc-700 text-[11px] font-semibold dark:fill-zinc-300">{last.score}%</text>
          </svg>
          {h && hover != null && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
              style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}
            >
              <div className="font-semibold tabular-nums">{h.score}% · {h.correct}/{h.n}</div>
              <div className="text-zinc-500">{h.label} · {new Date(h.date).toLocaleDateString()}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
