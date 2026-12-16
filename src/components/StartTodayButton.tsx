"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

export default function StartTodayButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        className="btn btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await fetch("/api/planner/today", { method: "POST" });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) {
            setBusy(false);
            return setError(d.error ?? "Couldn't start the block");
          }
          router.push(d.url);
        }}
      >
        <Play className="h-4 w-4" /> {busy ? "Starting…" : "Start today's block"}
      </button>
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </div>
  );
}
