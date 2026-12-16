"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { evaluate, formatNumber } from "@/lib/calc";

const KEYS = [
  ["MC", "MR", "M+", "M−"],
  ["(", ")", "%", "√"],
  ["7", "8", "9", "÷"],
  ["4", "5", "6", "×"],
  ["1", "2", "3", "−"],
  ["0", ".", "±", "+"],
] as const;

export default function Calculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [memory, setMemory] = useState(0);

  const value = () => {
    try {
      return evaluate(expr.replace(/−/g, "-"));
    } catch {
      return null;
    }
  };
  const run = () => {
    try {
      const v = evaluate(expr.replace(/−/g, "-"));
      setResult(formatNumber(v));
      setExpr(formatNumber(v));
    } catch (e) {
      setResult((e as Error).message);
    }
  };
  const press = (k: string) => {
    setResult(null);
    if (k === "MC") return setMemory(0);
    if (k === "MR") return setExpr((s) => s + formatNumber(memory));
    if (k === "M+" || k === "M−") {
      const v = value();
      if (v != null) setMemory((m) => (k === "M+" ? m + v : m - v));
      return;
    }
    if (k === "±") return setExpr((s) => (s.startsWith("-(") && s.endsWith(")") ? s.slice(2, -1) : s ? `-(${s})` : "-"));
    setExpr((s) => s + k);
  };

  return (
    <div data-qb-panel className="fixed bottom-4 right-4 z-40 w-72 rounded-xl border border-zinc-300 bg-white p-3 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
      <div className="mb-2 flex items-center text-sm font-semibold">
        Calculator
        {memory !== 0 && <span className="ml-2 rounded bg-zinc-200 px-1.5 text-xs font-normal dark:bg-zinc-800">M = {formatNumber(memory)}</span>}
        <button className="btn btn-ghost ml-auto p-1" onClick={onClose} aria-label="Close calculator"><X className="h-4 w-4" /></button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <input
          autoFocus
          className="input w-full text-right font-mono text-lg"
          value={expr}
          onChange={(e) => { setExpr(e.target.value); setResult(null); }}
          aria-label="Expression"
        />
      </form>
      <div className="h-5 text-right font-mono text-xs text-zinc-500">{result != null && result !== expr ? result : ""}</div>
      <div className="mt-1 grid grid-cols-4 gap-1.5">
        {KEYS.flat().map((k) => (
          <button key={k} type="button" className="btn btn-outline py-2 font-mono" onClick={() => press(k)}>{k}</button>
        ))}
        <button type="button" className="btn btn-outline col-span-2 py-2" onClick={() => { setExpr(""); setResult(null); }}>Clear</button>
        <button type="button" className="btn btn-outline py-2" onClick={() => setExpr((s) => s.slice(0, -1))}>⌫</button>
        <button type="button" className="btn btn-primary py-2" onClick={run}>=</button>
      </div>
    </div>
  );
}
