"use client";

import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Upload, FileSpreadsheet, UserPlus, Trash2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ImportRow } from "@/modules/admin/actions/import-guests";

export type ImportWeddingEventOption = {
  id: string;
  slug: string;
  name: string;
  is_primary: boolean;
};

interface Props {
  onParsed: (rows: ImportRow[], filename: string) => void;
  weddingEvents?: ImportWeddingEventOption[];
  selectedEventId?: string;
  onEventChange?: (eventId: string) => void;
  showEventPicker?: boolean;
  multiEvent?: boolean;
}

// ── Columns shown in the "expected" hint ─────────────────────────────────────
const OPTIONAL_COLUMNS = ["lado", "telefono", "email", "tipo_invitacion", "max_acompanantes", "notas"];

// ── Empty manual row ──────────────────────────────────────────────────────────
function emptyRow(): ManualRow {
  return {
    id: crypto.randomUUID(),
    nombre: "",
    lado: "",
    telefono: "",
    email: "",
    max_acompanantes: "",
  };
}

type ManualRow = {
  id: string;
  nombre: string;
  lado: string;
  telefono: string;
  email: string;
  max_acompanantes: string;
};

// ── Main component ────────────────────────────────────────────────────────────

function ImportEventPicker({
  weddingEvents,
  selectedEventId,
  onEventChange,
  variant = "tabs",
}: {
  weddingEvents: ImportWeddingEventOption[];
  selectedEventId: string;
  onEventChange: (eventId: string) => void;
  variant?: "tabs" | "select";
}) {
  const selected =
    weddingEvents.find((e) => e.id === selectedEventId) ?? weddingEvents[0];

  if (variant === "select") {
    return (
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
        <label
          htmlFor="import-target-event"
          className="text-xs font-medium text-neutral-700 shrink-0"
        >
          Importar a
        </label>
        <select
          id="import-target-event"
          value={selectedEventId}
          onChange={(e) => onEventChange(e.target.value)}
          className="w-full sm:w-auto min-w-[10rem] rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-sm text-neutral-800 focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-200"
        >
          {weddingEvents.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
              {ev.is_primary ? " (principal)" : ""}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-neutral-500 sm:ml-auto">
          Solo en <strong className="text-neutral-700">{selected?.name}</strong>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-neutral-500">Importar a</p>
      <div className="flex flex-wrap gap-2">
        {weddingEvents.map((ev) => {
          const isActive = selectedEventId === ev.id;
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => onEventChange(ev.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                isActive
                  ? "bg-emerald-700 text-white"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
              )}
            >
              {ev.name}
              {ev.is_primary ? " (principal)" : ""}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-neutral-400">
        Los invitados quedarán asignados solo a{" "}
        <strong>{selected?.name ?? "el evento seleccionado"}</strong>.
      </p>
    </div>
  );
}

export function GuestImportDropzone({
  onParsed,
  weddingEvents = [],
  selectedEventId = "",
  onEventChange,
  showEventPicker = false,
  multiEvent = true,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"file" | "manual">("file");

  // Manual mode state
  const [manualRows, setManualRows] = useState<ManualRow[]>([emptyRow()]);

  // ── File parsing ────────────────────────────────────────────────────────────

  function parseFile(file: File) {
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target?.result, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

        if (!json.length) { setError("El archivo está vacío."); return; }

        const rows: ImportRow[] = json
          .map((row) => {
            const n: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(row)) n[k.toLowerCase().trim()] = v;
            return {
              nombre: String(n["nombre"] ?? "").trim(),
              telefono: n["telefono"] ? String(n["telefono"]) : undefined,
              email: n["email"] ? String(n["email"]) : undefined,
              lado: n["lado"] ? String(n["lado"]) : undefined,
              tipo_invitacion: n["tipo_invitacion"] ? String(n["tipo_invitacion"]) : undefined,
              max_acompanantes: n["max_acompanantes"] ? Number(n["max_acompanantes"]) : undefined,
              notas: n["notas"] ? String(n["notas"]) : undefined,
            };
          })
          .filter((row) => row.nombre.length > 0);

        if (!rows.length) { setError("El archivo no tiene filas con nombre."); return; }

        onParsed(rows, file.name);
      } catch {
        setError("Error al leer el archivo. Asegúrate que sea .xlsx o .csv.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }

  // ── Manual mode helpers ─────────────────────────────────────────────────────

  function updateRow(id: string, field: keyof ManualRow, value: string) {
    setManualRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }

  function addRow() {
    setManualRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(id: string) {
    setManualRows((prev) => (prev.length === 1 ? prev : prev.filter((r) => r.id !== id)));
  }

  function submitManual() {
    setError(null);
    const rows: ImportRow[] = manualRows
      .filter((r) => r.nombre.trim())
      .map((r) => ({
        nombre: r.nombre.trim(),
        lado: r.lado.trim() || undefined,
        telefono: r.telefono.trim() || undefined,
        email: r.email.trim() || undefined,
        max_acompanantes: r.max_acompanantes ? Number(r.max_acompanantes) : undefined,
      }));

    if (!rows.length) { setError("Agrega al menos un invitado con nombre."); return; }
    onParsed(rows, "entrada_manual");
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Mode toggle */}
      <div className="flex gap-1 bg-neutral-100 rounded-xl p-1 w-fit">
        {(["file", "manual"] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setError(null); }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              mode === m
                ? "bg-white text-neutral-900 shadow-sm"
                : "text-neutral-500 hover:text-neutral-700"
            }`}
          >
            {m === "file" ? <FileSpreadsheet className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {m === "file" ? "Subir archivo" : "Ingresar manualmente"}
          </button>
        ))}
      </div>

      {!multiEvent && showEventPicker && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Multi-evento desactivado: la importación asignará invitados solo a Religiosa.
        </div>
      )}

      {showEventPicker && weddingEvents.length > 0 && onEventChange && (
        <ImportEventPicker
          weddingEvents={weddingEvents}
          selectedEventId={selectedEventId}
          onEventChange={onEventChange}
          variant={mode === "manual" ? "select" : "tabs"}
        />
      )}

      {/* ── File mode ── */}
      {mode === "file" && (
        <>
          <div
            className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
              dragging ? "border-neutral-400 bg-neutral-50" : "border-neutral-200 hover:border-neutral-300 bg-white"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
          >
            <input ref={inputRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) parseFile(f); }} />
            <FileSpreadsheet className="h-10 w-10 mx-auto mb-3 text-neutral-300" />
            <p className="text-sm font-medium text-neutral-600">
              Arrastra tu archivo aquí o{" "}
              <span className="text-neutral-900 underline">selecciona uno</span>
            </p>
            <p className="text-xs text-neutral-400 mt-1">Formatos aceptados: .xlsx, .csv</p>
            <p className="text-xs text-neutral-400 mt-0.5">
              Columna requerida: <strong>nombre</strong> · Opcionales: {OPTIONAL_COLUMNS.join(", ")}
            </p>
          </div>

          <a
            href="/api/guests/import-template"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-800 underline"
          >
            <Upload className="h-3.5 w-3.5" />
            Descargar plantilla Excel
          </a>
        </>
      )}

      {/* ── Manual mode ── */}
      {mode === "manual" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-[1fr_100px_120px_100px_32px] gap-2 px-3 py-2 bg-neutral-50 border-b border-neutral-200 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              <span>Nombre *</span>
              <span>Lado</span>
              <span>Teléfono</span>
              <span>Acompañantes</span>
              <span />
            </div>

            {/* Rows */}
            <div className="divide-y divide-neutral-100">
              {manualRows.map((row) => (
                <div key={row.id} className="grid grid-cols-[1fr_100px_120px_100px_32px] gap-2 px-3 py-2 items-center">
                  <input
                    placeholder="Nombre completo"
                    value={row.nombre}
                    onChange={(e) => updateRow(row.id, "nombre", e.target.value)}
                    className="w-full border border-neutral-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                  <select
                    value={row.lado}
                    onChange={(e) => updateRow(row.id, "lado", e.target.value)}
                    className="w-full border border-neutral-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400 bg-white"
                  >
                    <option value="">--</option>
                    <option value="novio">Novio</option>
                    <option value="novia">Novia</option>
                  </select>
                  <input
                    placeholder="+52 ..."
                    value={row.telefono}
                    onChange={(e) => updateRow(row.id, "telefono", e.target.value)}
                    className="w-full border border-neutral-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    placeholder="1"
                    value={row.max_acompanantes}
                    onChange={(e) => updateRow(row.id, "max_acompanantes", e.target.value)}
                    className="w-full border border-neutral-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                  <button
                    onClick={() => removeRow(row.id)}
                    disabled={manualRows.length === 1}
                    className="p-1 rounded text-neutral-300 hover:text-red-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Add row + submit */}
          <div className="flex items-center justify-between">
            <button
              onClick={addRow}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir fila
            </button>
            <button
              onClick={submitManual}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white text-xs font-medium rounded-lg hover:bg-neutral-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Previsualizar ({manualRows.filter((r) => r.nombre.trim()).length})
            </button>
          </div>

          <p className="text-xs text-neutral-400">
            * Solo el nombre es obligatorio. El resto es opcional.
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
