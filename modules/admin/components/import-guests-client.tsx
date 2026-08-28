"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { GuestImportDropzone } from "@/modules/admin/components/guest-import-dropzone";
import type { ImportWeddingEventOption } from "@/modules/admin/components/guest-import-dropzone";
import { GuestImportPreview } from "@/modules/admin/components/guest-import-preview";
import { validateImportRows } from "@/modules/admin/actions/import-guests";
import type { ImportRow, ImportPreviewResult } from "@/modules/admin/actions/import-guests";

interface Props {
  weddingEvents: ImportWeddingEventOption[];
  defaultEventId: string | null;
  multiEvent: boolean;
}

export function ImportGuestsClient({
  weddingEvents,
  defaultEventId,
  multiEvent,
}: Props) {
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [filename, setFilename] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(
    defaultEventId ?? weddingEvents[0]?.id ?? ""
  );

  const selectedEvent =
    weddingEvents.find((e) => e.id === selectedEventId) ?? weddingEvents[0] ?? null;

  async function handleParsed(rows: ImportRow[], name: string) {
    setLoading(true);
    setFilename(name);
    const result = await validateImportRows(rows);
    setPreview(result);
    setLoading(false);
  }

  return (
    <div>
      <Link
        href="/admin/guests"
        className="inline-flex items-center text-sm text-neutral-500 hover:text-neutral-900 mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        Volver a invitados
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-neutral-900">Importar invitados</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Sube un archivo .xlsx o .csv con la lista de invitados.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-6">
        {!preview && !loading && (
          <GuestImportDropzone
            onParsed={handleParsed}
            weddingEvents={weddingEvents}
            selectedEventId={selectedEventId}
            onEventChange={setSelectedEventId}
            showEventPicker={multiEvent && weddingEvents.length > 0}
            multiEvent={multiEvent}
          />
        )}

        {preview && !loading && (
          <GuestImportPreview
            preview={preview}
            filename={filename}
            targetEventId={selectedEvent?.id}
            targetEventName={selectedEvent?.name}
            multiEvent={multiEvent}
            onReset={() => setPreview(null)}
          />
        )}
      </div>
    </div>
  );
}
