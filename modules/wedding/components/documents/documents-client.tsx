"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Download, FileText, FileImage, File } from "lucide-react";
import { uploadDocumentAction, deleteDocumentAction } from "@/modules/wedding/actions/documents";
import { EmptyState } from "../shared/empty-state";
import { StatusBadge } from "../shared/status-badge";
import type { DocumentWithRelations } from "@/modules/wedding/queries/documents";
import type { WeddingVendor, WeddingBudgetItem, DocumentType } from "@/types/database";

function DocIcon({ type }: { type: DocumentType }) {
  if (type === "image") return <FileImage className="h-4 w-4" />;
  if (type === "pdf" || type === "contract" || type === "invoice") return <FileText className="h-4 w-4" />;
  return <File className="h-4 w-4" />;
}

interface UploadFormProps {
  vendors: WeddingVendor[];
  budgetItems: WeddingBudgetItem[];
  onClose: () => void;
  onSave: (fd: FormData) => Promise<void>;
}

function UploadForm({ vendors, budgetItems, onClose, onSave }: UploadFormProps) {
  const [isPending, startTransition] = useTransition();
  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => { await onSave(fd); onClose(); });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">Subir documento</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Título *</label>
            <input name="title" required className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Tipo de documento</label>
            <select name="document_type" className={inputCls}>
              <option value="contract">Contrato</option>
              <option value="receipt">Comprobante</option>
              <option value="quote">Cotización</option>
              <option value="invoice">Factura</option>
              <option value="image">Imagen</option>
              <option value="pdf">PDF</option>
              <option value="other">Otro</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Archivo *</label>
            <input name="file" type="file" required className="w-full text-sm text-neutral-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:text-neutral-700 file:text-xs hover:file:bg-neutral-200" />
            <p className="text-[10px] text-neutral-400 mt-1">PDF, imagen o cualquier archivo. Máx. 20 MB.</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Proveedor</label>
            <select name="vendor_id" className={inputCls}>
              <option value="">Sin vincular</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Gasto</label>
            <select name="budget_item_id" className={inputCls}>
              <option value="">Sin vincular</option>
              {budgetItems.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Descripción</label>
            <textarea name="description" rows={2} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancelar</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Subiendo…" : "Subir"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props {
  documents: DocumentWithRelations[];
  vendors: WeddingVendor[];
  budgetItems: WeddingBudgetItem[];
}

export function DocumentsClient({ documents, vendors, budgetItems }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<DocumentType | "all">("all");
  const [filterVendor, setFilterVendor] = useState("all");
  const [isPending, startTransition] = useTransition();

  async function handleSave(fd: FormData) {
    const result = await uploadDocumentAction(fd);
    if ("error" in result) toast.error(result.error);
    else toast.success("Documento subido.");
  }

  function handleDelete(id: string, key: string) {
    if (!confirm("¿Eliminar este documento?")) return;
    startTransition(async () => {
      const result = await deleteDocumentAction(id, key);
      if ("error" in result) toast.error(result.error);
      else toast.success("Documento eliminado.");
    });
  }

  const filtered = documents.filter((d) => {
    if (filterType !== "all" && d.document_type !== filterType) return false;
    if (filterVendor !== "all" && (d.vendor_id ?? "none") !== filterVendor) return false;
    return true;
  });

  const selCls = "h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs focus:outline-none";
  const typeLabels: Record<DocumentType, string> = {
    contract: "Contrato", receipt: "Comprobante", quote: "Cotización",
    invoice: "Factura", image: "Imagen", pdf: "PDF", other: "Otro",
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">Documentos ({filtered.length})</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <select value={filterType} onChange={(e) => setFilterType(e.target.value as DocumentType | "all")} className={selCls}>
              <option value="all">Todos los tipos</option>
              {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select value={filterVendor} onChange={(e) => setFilterVendor(e.target.value)} className={selCls}>
              <option value="all">Todos los proveedores</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
            >
              <Plus className="h-3.5 w-3.5" /> Subir documento
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={FileText} title="Sin documentos" description="Sube contratos, cotizaciones y comprobantes." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {filtered.map((doc) => (
              <div key={doc.id} className="flex items-start gap-3 px-5 py-4 hover:bg-neutral-50">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-500 shrink-0 mt-0.5">
                  <DocIcon type={doc.document_type} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-800 truncate">{doc.title}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    <span className="text-[10px] bg-neutral-100 text-neutral-500 rounded-full px-2 py-0.5">{typeLabels[doc.document_type]}</span>
                    {doc.vendor && <span className="text-xs text-neutral-400">{doc.vendor.name}</span>}
                    {doc.budget_item && <span className="text-xs text-neutral-400">{doc.budget_item.name}</span>}
                    <span className="text-[10px] text-neutral-300">{new Date(doc.created_at).toLocaleDateString("es-PA")}</span>
                  </div>
                  {doc.description && <p className="text-xs text-neutral-400 mt-1">{doc.description}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a href={doc.file_url} target="_blank" rel="noopener noreferrer"
                    className="p-1.5 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50" title="Descargar / Ver">
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <button onClick={() => handleDelete(doc.id, doc.r2_key)} disabled={isPending}
                    className="p-1.5 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <UploadForm vendors={vendors} budgetItems={budgetItems} onClose={() => setShowForm(false)} onSave={handleSave} />
      )}
    </div>
  );
}
