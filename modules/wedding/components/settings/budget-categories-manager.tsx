"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Check, X, GripVertical } from "lucide-react";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/modules/wedding/actions/budget";
import type { WeddingBudgetCategory } from "@/types/database";

const PRESET_COLORS = [
  "#6E7B63","#7A8C6E","#8C7A6E","#C4A882","#96A493",
  "#A8B99A","#545454","#6B6B6B","#8E7D62","#A0522D",
  "#D4B8A0","#8B7355","#C9A98A","#B8860B","#A49C90",
  "#708090","#6B8E9F","#5F9EA0","#7B68EE","#8B6914",
  "#696969","#BC8F8F","#CD5C5C",
];

interface CategoryRowProps {
  category: WeddingBudgetCategory;
  onDeleted: () => void;
}

function CategoryRow({ category, onDeleted }: CategoryRowProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState(category.color);
  const [isPending, startTransition] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);

  function startEdit() {
    setName(category.name);
    setColor(category.color);
    setEditing(true);
    setTimeout(() => nameRef.current?.focus(), 0);
  }

  function cancelEdit() {
    setName(category.name);
    setColor(category.color);
    setEditing(false);
  }

  function handleSave() {
    if (!name.trim()) { toast.error("El nombre no puede estar vacío."); return; }
    const fd = new FormData();
    fd.set("name", name.trim());
    fd.set("color", color);
    fd.set("sort_order", String(category.sort_order));
    startTransition(async () => {
      const result = await updateCategoryAction(category.id, fd);
      if ("error" in result) { toast.error(result.error); return; }
      toast.success("Categoría actualizada.");
      setEditing(false);
    });
  }

  function handleDelete() {
    if (!confirm(`¿Eliminar la categoría "${category.name}"? Los rubros vinculados quedarán sin categoría.`)) return;
    startTransition(async () => {
      const result = await deleteCategoryAction(category.id);
      if ("error" in result) { toast.error(result.error); return; }
      toast.success("Categoría eliminada.");
      onDeleted();
    });
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-neutral-50 rounded-lg border border-neutral-200">
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-8 h-8 rounded cursor-pointer border border-neutral-200 p-0.5 shrink-0"
        />
        <input
          ref={nameRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") cancelEdit(); }}
          className="flex-1 text-sm border border-neutral-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-neutral-400"
        />
        <div className="flex items-center gap-1 shrink-0">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-4 h-4 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? "border-neutral-900 scale-110" : "border-transparent"}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <button onClick={handleSave} disabled={isPending} className="p-1.5 rounded text-emerald-600 hover:bg-emerald-50 disabled:opacity-50">
          <Check className="h-4 w-4" />
        </button>
        <button onClick={cancelEdit} className="p-1.5 rounded text-neutral-400 hover:bg-neutral-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="group flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-neutral-50 border border-transparent hover:border-neutral-200 transition-colors">
      <GripVertical className="h-3.5 w-3.5 text-neutral-300 shrink-0" />
      <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: category.color }} />
      <span className="flex-1 text-sm text-neutral-800 font-medium">{category.name}</span>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={startEdit} className="p-1.5 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button onClick={handleDelete} disabled={isPending} className="p-1.5 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface NewCategoryRowProps {
  nextSortOrder: number;
  onCreated: () => void;
  onCancel: () => void;
}

function NewCategoryRow({ nextSortOrder, onCreated, onCancel }: NewCategoryRowProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6E7B63");
  const [isPending, startTransition] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);

  function handleCreate() {
    if (!name.trim()) { toast.error("El nombre no puede estar vacío."); return; }
    const fd = new FormData();
    fd.set("name", name.trim());
    fd.set("color", color);
    fd.set("sort_order", String(nextSortOrder));
    startTransition(async () => {
      const result = await createCategoryAction(fd);
      if ("error" in result) { toast.error(result.error); return; }
      toast.success(`Categoría "${name.trim()}" creada.`);
      onCreated();
    });
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 rounded-lg border border-emerald-200">
      <input
        type="color"
        value={color}
        onChange={(e) => setColor(e.target.value)}
        className="w-8 h-8 rounded cursor-pointer border border-emerald-200 p-0.5 shrink-0"
      />
      <input
        ref={nameRef}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); if (e.key === "Escape") onCancel(); }}
        placeholder="Nombre de la categoría…"
        className="flex-1 text-sm border border-neutral-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
      />
      <div className="flex items-center gap-1 shrink-0">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            className={`w-4 h-4 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? "border-neutral-900 scale-110" : "border-transparent"}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      <button onClick={handleCreate} disabled={isPending} className="p-1.5 rounded text-emerald-600 hover:bg-emerald-100 disabled:opacity-50">
        <Check className="h-4 w-4" />
      </button>
      <button onClick={onCancel} className="p-1.5 rounded text-neutral-400 hover:bg-neutral-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

interface Props {
  initialCategories: WeddingBudgetCategory[];
}

export function BudgetCategoriesManager({ initialCategories }: Props) {
  const [categories, setCategories] = useState(initialCategories);
  const [showNew, setShowNew] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <div>
          <p className="text-sm font-semibold text-neutral-800">Categorías del presupuesto</p>
          <p className="text-xs text-neutral-400 mt-0.5">
            {categories.length} categoría{categories.length !== 1 ? "s" : ""} — aplica a rubros, compras y proveedores.
          </p>
        </div>
        {!showNew && (
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
          >
            <Plus className="h-3.5 w-3.5" /> Nueva categoría
          </button>
        )}
      </div>

      <div className="space-y-1">
        {categories.map((cat) => (
          <CategoryRow
            key={cat.id}
            category={cat}
            onDeleted={() => setCategories((prev) => prev.filter((c) => c.id !== cat.id))}
          />
        ))}

        {showNew && (
          <NewCategoryRow
            nextSortOrder={categories.length + 1}
            onCreated={() => {
              setShowNew(false);
              router.refresh();
            }}
            onCancel={() => setShowNew(false)}
          />
        )}

        {categories.length === 0 && !showNew && (
          <p className="text-sm text-neutral-400 text-center py-6">Sin categorías. Crea la primera.</p>
        )}
      </div>
    </div>
  );
}
