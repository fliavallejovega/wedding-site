"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Pin, PinOff, StickyNote, Search } from "lucide-react";
import { createNoteAction, updateNoteAction, togglePinNoteAction, deleteNoteAction } from "@/modules/wedding/actions/notes";
import { EmptyState } from "../shared/empty-state";
import type { WeddingNote } from "@/types/database";

interface NoteFormProps {
  initial?: Partial<WeddingNote>;
  onClose: () => void;
  onSave: (fd: FormData, id?: string) => Promise<void>;
}

function NoteForm({ initial, onClose, onSave }: NoteFormProps) {
  const [isPending, startTransition] = useTransition();
  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => { await onSave(fd, initial?.id); onClose(); });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">{initial?.id ? "Editar nota" : "Nueva nota"}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Título *</label>
            <input name="title" required defaultValue={initial?.title} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Contenido</label>
            <textarea name="body" rows={5} defaultValue={initial?.body ?? ""} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Categoría</label>
            <input name="category" defaultValue={initial?.category ?? ""} className={inputCls} placeholder="Ej: Logística, Proveedor…" />
          </div>
          <label className="flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
            <input type="checkbox" name="pinned" defaultChecked={initial?.pinned ?? false} className="rounded" />
            Fijar nota
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancelar</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props { notes: WeddingNote[]; }

export function NotesClient({ notes }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editNote, setEditNote] = useState<WeddingNote | null>(null);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  async function handleSave(fd: FormData, id?: string) {
    const result = id ? await updateNoteAction(id, fd) : await createNoteAction(fd);
    if ("error" in result) toast.error(result.error); else toast.success(id ? "Nota actualizada." : "Nota creada.");
  }

  function handlePin(id: string, pinned: boolean) {
    startTransition(async () => {
      const result = await togglePinNoteAction(id, pinned);
      if ("error" in result) toast.error(result.error);
    });
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta nota?")) return;
    startTransition(async () => {
      const result = await deleteNoteAction(id);
      if ("error" in result) toast.error(result.error); else toast.success("Nota eliminada.");
    });
  }

  const filtered = notes.filter((n) =>
    n.title.toLowerCase().includes(search.toLowerCase()) ||
    n.body.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar notas…"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400"
          />
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
        >
          <Plus className="h-3.5 w-3.5" /> Nueva nota
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={StickyNote} title="Sin notas" description="Crea una nota rápida para recordar algo importante." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((note) => (
            <div key={note.id} className={`bg-white rounded-xl border p-4 space-y-2 hover:shadow-sm transition-shadow ${note.pinned ? "border-amber-200 bg-amber-50/30" : "border-neutral-200"}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-neutral-800 leading-snug">{note.title}</p>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => handlePin(note.id, note.pinned)} disabled={isPending}
                    className={`p-1 rounded ${note.pinned ? "text-amber-500" : "text-neutral-300 hover:text-amber-400"}`}>
                    {note.pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
                  </button>
                  <button onClick={() => setEditNote(note)} className="p-1 rounded text-neutral-300 hover:text-blue-500"><Pencil className="h-3.5 w-3.5" /></button>
                  <button onClick={() => handleDelete(note.id)} disabled={isPending} className="p-1 rounded text-neutral-300 hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              {note.body && <p className="text-xs text-neutral-500 leading-relaxed whitespace-pre-wrap line-clamp-4">{note.body}</p>}
              <div className="flex items-center justify-between">
                {note.category && <span className="text-[10px] text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">{note.category}</span>}
                <span className="text-[10px] text-neutral-300 ml-auto">{new Date(note.updated_at).toLocaleDateString("es-PA")}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <NoteForm onClose={() => setShowForm(false)} onSave={handleSave} />}
      {editNote && <NoteForm initial={editNote} onClose={() => setEditNote(null)} onSave={handleSave} />}
    </div>
  );
}
