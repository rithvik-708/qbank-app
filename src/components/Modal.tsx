"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

/** Centered dialog. Marks itself with data-qb-dialog so the exam keyboard shortcuts pause. */
export default function Modal({ title, onClose, children, wide = false }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div data-qb-dialog className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[10vh]" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-xl bg-white p-4 shadow-2xl dark:bg-zinc-900`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn btn-ghost ml-auto" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
