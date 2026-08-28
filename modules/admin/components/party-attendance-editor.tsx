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
import { adminUpdateGuestAttendsPartyAction } from "@/modules/admin/actions/admin-rsvp";

type PartyValue = "yes" | "no" | "pending";

const PARTY_OPTIONS: PartyValue[] = ["yes", "no", "pending"];

const PARTY_LABELS: Record<PartyValue, string> = {
  yes: "Sí",
  no: "No",
  pending: "Pendiente",
};

const PARTY_COLORS: Record<PartyValue, string> = {
  yes: "bg-green-50 text-green-800 border-green-200 hover:bg-green-100",
  no: "bg-red-50 text-red-600 border-red-200 hover:bg-red-100",
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100",
};

const PARTY_DOT_COLORS: Record<PartyValue, string> = {
  yes: "bg-green-500",
  no: "bg-red-500",
  pending: "bg-yellow-500",
};

function toPartyValue(value: boolean | null): PartyValue {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "pending";
}

type PartyAttendanceEditorProps = {
  guestId: string;
  weddingEventId?: string;
  value: boolean | null;
};

export function PartyAttendanceEditor({
  guestId,
  weddingEventId,
  value,
}: PartyAttendanceEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const current = toPartyValue(value);

  function onChange(next: PartyValue) {
    if (next === current) return;
    startTransition(async () => {
      const result = await adminUpdateGuestAttendsPartyAction({
        guestId,
        weddingEventId,
        attendsParty: next,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Asistencia a la fiesta actualizada.");
      router.refresh();
    });
  }

  return (
    <Select
      value={current}
      onValueChange={(next) => {
        if (next) onChange(next as PartyValue);
      }}
      disabled={isPending}
    >
      <SelectTrigger
        size="sm"
        aria-label="Cambiar asistencia a la fiesta"
        className={cn(
          "h-auto min-h-0 w-auto gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium shadow-none",
          "[&_svg]:size-3 [&_svg]:shrink-0 [&_svg]:opacity-50",
          PARTY_COLORS[current],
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
        {PARTY_OPTIONS.map((option) => (
          <SelectItem key={option} value={option} className="text-xs py-1.5">
            <span className="flex items-center gap-2">
              <span
                className={cn("size-2 shrink-0 rounded-full", PARTY_DOT_COLORS[option])}
                aria-hidden
              />
              {PARTY_LABELS[option]}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
