import AppNav from "@/components/AppNav";
import { requireUser } from "@/lib/session";
import NotebookApp from "./NotebookApp";

export const dynamic = "force-dynamic";

export default async function NotebookPage({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const user = await requireUser();
  const note = Number((await searchParams).note) || null;
  return (
    <>
      <AppNav user={user} />
      <NotebookApp initialNoteId={note} />
    </>
  );
}
