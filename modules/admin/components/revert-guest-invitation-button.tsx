"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { revertGuestToInitialInvitationAction } from "@/modules/admin/actions/revert-guest-invitation";
import { cn } from "@/lib/utils";

type Props = {
  guestId: string;
  guestName: string;
  approvalStatus: string;
  invitationStatus: string;
  variant?: "icon" | "button";
  className?: string;
  onSuccess?: () => void;
};

export function RevertGuestInvitationButton({
  guestId,
  guestName,
  approvalStatus,
  invitationStatus,
  variant = "icon",
  className,
  onSuccess,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [revokeAccess, setRevokeAccess] = useState(false);

  const canRevert = approvalStatus !== "pending" || invitationStatus !== "pending";
  if (!canRevert) return null;

  function handleRevert() {
    startTransition(async () => {
      const result = await revertGuestToInitialInvitationAction(guestId, { revokeAccess });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      if (revokeAccess) {
        toast.success(
          `${guestName}: acceso revocado. Vuelve a aprobar cuando quieras que entre.`
        );
      } else {
        toast.success(
          `${guestName}: vuelve a la invitación inicial. Puede seguir entrando con su nombre.`
        );
      }

      setConfirming(false);
      setRevokeAccess(false);
      onSuccess?.();
      router.refresh();
    });
  }

  if (confirming) {
    return (
      <div
        className={cn(
          "flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 min-w-[12rem]",
          className
        )}
      >
        <span className="leading-snug">
          ¿Restablecer <strong>{guestName}</strong> a la invitación inicial?
        </span>
        {approvalStatus !== "pending" ? (
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={revokeAccess}
              onChange={(e) => setRevokeAccess(e.target.checked)}
              disabled={isPending}
              className="mt-0.5 rounded border-amber-300"
            />
            <span className="leading-snug">
              Revocar acceso (no podrá entrar hasta volver a aprobar)
            </span>
          </label>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRevert}
            disabled={isPending}
            className="rounded-md bg-amber-700 px-2 py-1 font-medium text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {isPending ? "Revirtiendo…" : "Sí, revertir"}
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              setRevokeAccess(false);
            }}
            disabled={isPending}
            className="rounded-md px-2 py-1 text-amber-800 hover:bg-amber-100"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100",
          className
        )}
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden />
        Revertir a invitación inicial
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      title="Restablecer RSVP / invitación inicial"
      className={cn(
        "p-1.5 rounded-md hover:bg-amber-50 text-amber-600 transition-colors",
        className
      )}
    >
      <RotateCcw className="h-4 w-4" aria-hidden />
    </button>
  );
}
