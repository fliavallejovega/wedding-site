"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { approveAllPendingAction } from "@/modules/admin/actions/gallery";

export function ApproveAllPendingButton({
  pendingCount,
  weddingEventId,
  eventSlug,
}: {
  pendingCount: number;
  weddingEventId?: string;
  eventSlug?: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handle() {
    if (!confirm(`¿Aprobar las ${pendingCount} foto(s) pendientes?`)) return;
    setLoading(true);
    const res = await approveAllPendingAction(weddingEventId, eventSlug);
    setLoading(false);
    if ("error" in res) {
      toast.error(res.error);
    } else {
      toast.success(`${res.count} foto(s) aprobadas y publicadas.`);
    }
  }

  return (
    <button
      onClick={handle}
      disabled={loading}
      className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      )}
      Aprobar todas las pendientes ({pendingCount})
    </button>
  );
}
