"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PracticeButton({ questionId }: { questionId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-outline shrink-0"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ questionIds: [questionId] }),
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok) router.push(d.url);
        else setBusy(false);
      }}
    >
      {busy ? "Opening…" : "Practise"}
    </button>
  );
}
