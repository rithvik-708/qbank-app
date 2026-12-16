"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";

export default function LoginForm() {
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, pin }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error ?? "Login failed");
      return;
    }
    const next = params.get("next");
    // Only same-site relative paths.
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <Lock className="h-5 w-5 text-sky-500" /> QBank
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">Your name</span>
        <input className="input w-full" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. rithvik" autoFocus required maxLength={32} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-zinc-500">Access PIN</span>
        <input className="input w-full" type="password" value={pin} onChange={(e) => setPin(e.target.value)} required />
      </label>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Checking…" : "Enter"}</button>
      <p className="text-xs text-zinc-500">Your name keeps your progress separate from the other user.</p>
    </form>
  );
}
