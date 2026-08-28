import { requireAdmin } from "@/lib/auth/session";
import { getNotes } from "@/modules/wedding/queries/notes";
import { NotesClient } from "@/modules/wedding/components/notes/notes-client";

export const metadata = { title: "Notas — Boda" };

export default async function NotesPage() {
  await requireAdmin();
  const notes = await getNotes();
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Notas</h1>
        <p className="text-sm text-neutral-500 mt-1">Ideas, recordatorios y anotaciones.</p>
      </div>
      <NotesClient notes={notes} />
    </div>
  );
}
