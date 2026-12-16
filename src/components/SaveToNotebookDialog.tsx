"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import type { Folder, Note } from "@/lib/types";

export type Source = { questionId: number; label: string; href: string; subject: string | null };

/** Save a snippet (text or image markdown) to a new note, or append it to an existing one. */
export default function SaveToNotebookDialog({ snippet, source, onClose }: { snippet: string; source: Source; onClose: () => void }) {
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [folderName, setFolderName] = useState(source.subject || "General");
  const [notes, setNotes] = useState<Note[]>([]);
  const [target, setTarget] = useState<"new" | number>("new");
  const [title, setTitle] = useState(`${source.label}: ${snippet.replace(/[!#>*_[\]()]/g, "").slice(0, 60).trim()}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    void fetch("/api/notebook/folders").then((r) => r.json()).then((d) => setFolders(d.folders ?? []));
  }, []);

  const folder = folders?.find((f) => f.name.toLowerCase() === folderName.trim().toLowerCase());
  useEffect(() => {
    setTarget("new");
    if (!folder) return setNotes([]);
    void fetch(`/api/notebook/notes?folder=${folder.id}`).then((r) => r.json()).then((d) => setNotes(d.notes ?? []));
  }, [folder?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = `${snippet}\n\n*From [${source.label}](${source.href})*`;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      let folderId = folder?.id ?? null;
      if (!folderId && folderName.trim()) {
        const r = await fetch("/api/notebook/folders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: folderName }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        folderId = d.folder.id;
      }
      const r = target === "new"
        ? await fetch("/api/notebook/notes", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, body_md: body, folder_id: folderId, source_question_id: source.questionId }),
          })
        : await fetch(`/api/notebook/notes/${target}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ append: body }),
          });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setDone(true);
      setTimeout(onClose, 700);
    } catch (e) {
      setError((e as Error).message || "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Add to Notebook" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <blockquote className="max-h-32 overflow-y-auto rounded border-l-4 border-sky-500 bg-zinc-100 p-2 text-xs dark:bg-zinc-800">{snippet}</blockquote>
        <label className="block space-y-1">
          <span className="font-medium">Folder</span>
          <input className="input w-full" list="qb-folders" value={folderName} onChange={(e) => setFolderName(e.target.value)} />
          <datalist id="qb-folders">{folders?.map((f) => <option key={f.id} value={f.name} />)}</datalist>
          {!folder && folderName.trim() && <span className="text-xs text-zinc-500">A new folder will be created.</span>}
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Save to</span>
          <select className="input w-full" value={String(target)} onChange={(e) => setTarget(e.target.value === "new" ? "new" : Number(e.target.value))}>
            <option value="new">New note</option>
            {notes.map((n) => <option key={n.id} value={n.id}>Append to “{n.title}”</option>)}
          </select>
        </label>
        {target === "new" && (
          <label className="block space-y-1">
            <span className="font-medium">Title</span>
            <input className="input w-full" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
        )}
        {error && <p className="text-red-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => void save()} disabled={busy || done}>{done ? "Saved ✓" : busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </Modal>
  );
}
