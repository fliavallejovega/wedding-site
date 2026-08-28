"use client";

import { useState, useTransition } from "react";
import { PartyPopper, X } from "lucide-react";
import { toast } from "sonner";
import { togglePartyModeAction } from "@/modules/admin/actions/party-mode";

type Props = {
  initialEnabled: boolean;
};

type ConfirmAction = "activate" | "deactivate";

const CONFIRM_COPY: Record<
  ConfirmAction,
  { title: string; description: string; confirmLabel: string }
> = {
  activate: {
    title: "¿Activar Party Mode?",
    description:
      "Las fotos nuevas solo las verán invitados tipo B y se desbloquean retos extra de bingo.",
    confirmLabel: "Activar",
  },
  deactivate: {
    title: "¿Desactivar Party Mode?",
    description:
      "Las fotos volverán a ser públicas para todos y los retos de fiesta se ocultarán.",
    confirmLabel: "Desactivar",
  },
};

export function PartyModeToggle({ initialEnabled }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [isPending, startTransition] = useTransition();

  function openConfirm(next: boolean) {
    setConfirmAction(next ? "activate" : "deactivate");
  }

  function closeConfirm() {
    if (!isPending) setConfirmAction(null);
  }

  function confirmToggle() {
    if (!confirmAction) return;
    const next = confirmAction === "activate";

    startTransition(async () => {
      const result = await togglePartyModeAction(next);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setEnabled(result.enabled);
      setConfirmAction(null);
      toast.success(result.enabled ? "Party Mode activado" : "Party Mode desactivado");
    });
  }

  const copy = confirmAction ? CONFIRM_COPY[confirmAction] : null;

  return (
    <>
      <div className={`admin-party-bar -mx-4 mb-4 sm:-mx-6 sm:mb-5 lg:mx-0 lg:mb-6${enabled ? " admin-party-bar--live" : ""}`}>
        <div className="admin-party-bar__inner">
          <div className="admin-party-bar__copy">
            <p className="admin-party-bar__eyebrow">Control de fiesta</p>
            <h2 className="admin-party-bar__title">
              {enabled ? "Party Mode en vivo" : "Modo ceremonia"}
            </h2>
            <p className="admin-party-bar__desc">
              {enabled
                ? "Galería privada para invitación B y cartones extra de bingo desbloqueados."
                : "Todas las fotos son públicas. Activa cuando empiece la fiesta."}
            </p>
          </div>

          <div className="admin-party-bar__actions">
            {enabled && (
              <span className="admin-party-bar__live-pill">
                <span className="admin-party-bar__live-dot" aria-hidden />
                En vivo
              </span>
            )}
            <button
              type="button"
              onClick={() => openConfirm(!enabled)}
              disabled={isPending}
              className={`admin-party-bar__btn${enabled ? " admin-party-bar__btn--live" : ""}`}
            >
              <PartyPopper className="h-4 w-4" aria-hidden />
              {isPending ? "…" : enabled ? "Party mode on" : "Party mode"}
            </button>
          </div>
        </div>
      </div>

      {copy && (
        <div
          className="admin-party-modal"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeConfirm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="party-mode-confirm-title"
            aria-describedby="party-mode-confirm-desc"
            className="admin-party-modal__panel"
          >
            <button
              type="button"
              onClick={closeConfirm}
              disabled={isPending}
              className="admin-party-modal__close"
              aria-label="Cerrar"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="admin-party-modal__head">
              <span className="admin-party-modal__icon" aria-hidden>
                <PartyPopper className="h-5 w-5" />
              </span>
              <h2 id="party-mode-confirm-title" className="admin-party-modal__title">
                {copy.title}
              </h2>
              <p id="party-mode-confirm-desc" className="admin-party-modal__desc">
                {copy.description}
              </p>
            </div>

            <div className="admin-party-modal__actions">
              <button
                type="button"
                onClick={closeConfirm}
                disabled={isPending}
                className="admin-party-modal__btn admin-party-modal__btn--ghost"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmToggle}
                disabled={isPending}
                className="admin-party-modal__btn admin-party-modal__btn--primary"
              >
                {isPending ? "Procesando…" : copy.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
