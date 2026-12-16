"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { LAB_VALUES } from "@/lib/labValues";

export default function LabValuesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sections = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return LAB_VALUES;
    return LAB_VALUES.map((s) => ({ ...s, rows: s.rows.filter(([t]) => t.toLowerCase().includes(f)) })).filter((s) => s.rows.length);
  }, [filter]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose} role="dialog" aria-modal="true" aria-label="Lab values">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-zinc-900" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <h2 className="font-semibold">Lab Values</h2>
          <input autoFocus className="input ml-auto w-48 py-1" placeholder="Search…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {sections.map((s) => (
            <section key={s.title} className="mb-5">
              <h3 className="mb-1 text-sm font-semibold text-sky-600 dark:text-sky-400">{s.title}</h3>
              <table className="w-full text-sm">
                <tbody>
                  {s.rows.map(([t, r]) => (
                    <tr key={t} className="border-b border-zinc-100 dark:border-zinc-800">
                      <td className="whitespace-pre py-1 pr-3">{t}</td>
                      <td className="py-1 text-right font-mono text-[13px]">{r}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
