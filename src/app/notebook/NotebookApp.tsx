"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, FilePlus2, Folder as FolderIcon, FolderPlus, Inbox, Library, Pencil, Search, Trash2 } from "lucide-react";
import Markdown from "@/components/Markdown";
import type { Folder, Note } from "@/lib/types";

type Scope = "all" | "unfiled" | number;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error ?? `HTTP ${res.status}`);
  return d as T;
}

export default function NotebookApp({ initialNoteId }: { initialNoteId: number | null }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [scope, setScope] = useState<Scope>("all");
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [current, setCurrent] = useState<Note | null>(null);
  const [preview, setPreview] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadFolders = useCallback(() => api<{ folders: Folder[] }>("/api/notebook/folders").then((d) => setFolders(d.folders)), []);
  const loadNotes = useCallback(async () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (scope !== "all") p.set("folder", String(scope));
    const d = await api<{ notes: Note[] }>(`/api/notebook/notes?${p}`);
    setNotes(d.notes);
  }, [q, scope]);

  useEffect(() => {
    void loadFolders();
    if (initialNoteId) {
      void api<{ note: Note }>(`/api/notebook/notes/${initialNoteId}`).then((d) => setCurrent(d.note)).catch(() => {});
    }
  }, [loadFolders, initialNoteId]);
  useEffect(() => {
    const t = setTimeout(() => void loadNotes().catch((e) => setError(e.message)), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadNotes, q]);

  // Autosave the open note one second after the last edit.
  const persist = useCallback((note: Note) => {
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    timer.current = setTimeout(async () => {
      timer.current = null;
      try {
        const d = await api<{ note: Note }>(`/api/notebook/notes/${note.id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: note.title, body_md: note.body_md }),
        });
        setNotes((list) => list.map((n) => (n.id === d.note.id ? d.note : n)));
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 1000);
  }, []);
  const edit = (change: Partial<Note>) => {
    if (!current) return;
    const next = { ...current, ...change };
    setCurrent(next);
    persist(next);
  };

  async function newNote() {
    const d = await api<{ note: Note }>("/api/notebook/notes", {
      method: "POST",
      body: JSON.stringify({ title: "Untitled", body_md: "", folder_id: typeof scope === "number" ? scope : null }),
    });
    setNotes((l) => [d.note, ...l]);
    setCurrent(d.note);
    setPreview(false);
    void loadFolders();
  }
  async function newFolder() {
    const name = window.prompt("Folder name (e.g. a subject, system or topic)");
    if (!name?.trim()) return;
    const d = await api<{ folder: Folder }>("/api/notebook/folders", { method: "POST", body: JSON.stringify({ name }) });
    await loadFolders();
    setScope(d.folder.id);
  }
  async function renameFolder(f: Folder) {
    const name = window.prompt("Rename folder", f.name);
    if (!name?.trim() || name === f.name) return;
    try {
      await api(`/api/notebook/folders/${f.id}`, { method: "PATCH", body: JSON.stringify({ name }) });
      await loadFolders();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function deleteFolder(f: Folder) {
    if (!window.confirm(`Delete the folder “${f.name}”? Its ${f.n} note(s) are kept as unfiled.`)) return;
    await api(`/api/notebook/folders/${f.id}`, { method: "DELETE" });
    if (scope === f.id) setScope("all");
    await Promise.all([loadFolders(), loadNotes()]);
  }
  async function deleteNote() {
    if (!current || !window.confirm(`Delete “${current.title}”?`)) return;
    if (timer.current) clearTimeout(timer.current);
    await api(`/api/notebook/notes/${current.id}`, { method: "DELETE" });
    setNotes((l) => l.filter((n) => n.id !== current.id));
    setCurrent(null);
    void loadFolders();
  }
  async function moveNote(folderId: number | null) {
    if (!current) return;
    const d = await api<{ note: Note }>(`/api/notebook/notes/${current.id}`, { method: "PATCH", body: JSON.stringify({ folder_id: folderId }) });
    setCurrent(d.note);
    await Promise.all([loadFolders(), loadNotes()]);
  }

  const scopeBtn = (s: Scope, label: string, icon: React.ReactNode, count?: number) => (
    <button
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${scope === s ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "hover:bg-zinc-200/60 dark:hover:bg-zinc-800"}`}
      onClick={() => setScope(s)}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count != null && <span className="text-xs text-zinc-500">{count}</span>}
    </button>
  );

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-6 md:grid-cols-[220px_280px_1fr]">
      <aside className="space-y-1">
        <div className="mb-2 flex items-center">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Folders</h2>
          <button className="btn btn-ghost ml-auto p-1" onClick={() => void newFolder()} title="New folder"><FolderPlus className="h-4 w-4" /></button>
        </div>
        {scopeBtn("all", "All notes", <Library className="h-4 w-4" />)}
        {scopeBtn("unfiled", "Unfiled", <Inbox className="h-4 w-4" />)}
        <div className="pt-2 text-xs uppercase tracking-wide text-zinc-500">Folders</div>
        {!folders.length && <p className="px-2 text-xs text-zinc-500">None yet.</p>}
        {folders.map((f) => (
          <div key={f.id} className="group flex items-center">
            {scopeBtn(f.id, f.name, <FolderIcon className="h-4 w-4" />, f.n)}
            <button className="btn btn-ghost hidden p-1 group-hover:inline-flex" onClick={() => void renameFolder(f)} title="Rename"><Pencil className="h-3.5 w-3.5" /></button>
            <button className="btn btn-ghost hidden p-1 group-hover:inline-flex" onClick={() => void deleteFolder(f)} title="Delete folder"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </aside>

      <section className="card flex max-h-[calc(100vh-8rem)] min-h-64 flex-col p-2">
        <div className="flex items-center gap-1 p-1">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-zinc-400" />
            <input className="input w-full py-1.5 pl-8" placeholder="Search notes…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn btn-primary p-2" onClick={() => void newNote()} title="New note"><FilePlus2 className="h-4 w-4" /></button>
        </div>
        <ul className="mt-1 flex-1 space-y-1 overflow-y-auto">
          {!notes.length && <li className="p-3 text-sm text-zinc-500">{q ? "No notes match." : "No notes here yet. Save text from an explanation, or create one."}</li>}
          {notes.map((n) => (
            <li key={n.id}>
              <button
                className={`w-full rounded-md p-2 text-left ${current?.id === n.id ? "bg-white shadow dark:bg-zinc-800" : "hover:bg-white/70 dark:hover:bg-zinc-800/60"}`}
                onClick={() => { setCurrent(n); setPreview(true); }}
              >
                <div className="truncate text-sm font-medium">{n.title}</div>
                <div className="line-clamp-2 text-xs text-zinc-500">{n.body_md.replace(/[#>*_`!\[\]()<>/]/g, " ").slice(0, 140) || "Empty"}</div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card min-h-96 p-4">
        {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
        {!current ? (
          <p className="text-sm text-zinc-500">Pick a note, or create one. While reviewing a question, select text in the explanation and choose “Add to Notebook”.</p>
        ) : (
          <div className="flex h-full flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input className="input min-w-0 flex-1 text-base font-semibold" value={current.title} onChange={(e) => edit({ title: e.target.value })} aria-label="Title" />
              <select className="input py-1.5" value={current.folder_id ?? ""} onChange={(e) => void moveNote(e.target.value ? Number(e.target.value) : null)} aria-label="Folder">
                <option value="">Unfiled</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <button className="btn btn-outline" onClick={() => setPreview((p) => !p)}>
                {preview ? <><Pencil className="h-4 w-4" /> Edit</> : <><Eye className="h-4 w-4" /> Preview</>}
              </button>
              <button className="btn btn-ghost text-red-600" onClick={() => void deleteNote()} title="Delete note"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="text-xs text-zinc-500">
              {saveState === "saving" ? "Saving…" : saveState === "error" ? "Couldn't save. Keep this tab open and try again." : `Saved · ${new Date(current.updated_at).toLocaleString()}`}
            </div>
            {preview ? (
              <div className="min-h-64 flex-1">
                {current.body_md ? <Markdown>{current.body_md}</Markdown> : <p className="text-sm text-zinc-500">Empty note. Click Edit to write.</p>}
              </div>
            ) : (
              <textarea
                autoFocus
                className="input min-h-[60vh] flex-1 font-mono text-sm"
                value={current.body_md}
                onChange={(e) => edit({ body_md: e.target.value })}
                placeholder="Write in Markdown: **bold**, lists, | tables |, ![image](url)…"
              />
            )}
          </div>
        )}
      </section>
    </main>
  );
}
