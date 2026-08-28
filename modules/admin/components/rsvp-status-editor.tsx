"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminUpdateGuestRsvpStatusAction } from "@/modules/admin/actions/admin-rsvp";
import type { InvitationStatus } from "@/types/database";

const STATUS_OPTIONS: InvitationStatus[] = ["pending", "confirmed", "declined"];

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinado",
};

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100",
  confirmed: "bg-green-50 text-green-700 border-green-200 hover:bg-green-100",
  declined: "bg-red-50 text-red-600 border-red-200 hover:bg-red-100",
};

const STATUS_DOT_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-500",
  confirmed: "bg-green-500",
  declined: "bg-red-500",
};

type RsvpStatusEditorProps = {
  guestId: string;
  weddingEventId: string;
  status: InvitationStatus;
};

export function RsvpStatusEditor({
  guestId,
  weddingEventId,
  status,
}: RsvpStatusEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onChange(next: InvitationStatus) {
    if (next === status) return;
    startTransition(async () => {
      const result = await adminUpdateGuestRsvpStatusAction({
        guestId,
        weddingEventId,
        status: next,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Estado RSVP actualizado.");
      router.refresh();
    });
  }

  return (
    <Select
      value={status}
      onValueChange={(value) => {
        if (value) onChange(value as InvitationStatus);
      }}
      disabled={isPending}
    >
      <SelectTrigger
        size="sm"
        aria-label="Cambiar estado RSVP"
        className={cn(
          "h-auto min-h-0 w-auto gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium shadow-none",
          "[&_svg]:size-3 [&_svg]:shrink-0 [&_svg]:opacity-50",
          STATUS_COLORS[status],
          isPending && "pointer-events-none opacity-60"
        )}
      >
        {isPending ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent align="start" className="min-w-[9.5rem]">
        {STATUS_OPTIONS.map((value) => (
          <SelectItem key={value} value={value} className="text-xs py-1.5">
            <span className="flex items-center gap-2">
              <span
                className={cn("size-2 shrink-0 rounded-full", STATUS_DOT_COLORS[value])}
                aria-hidden
              />
              {STATUS_LABELS[value]}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
