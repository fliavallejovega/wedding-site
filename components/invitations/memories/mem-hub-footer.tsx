"use client";

import { useState } from "react";
import Link from "next/link";
import { HubInstallPrompt } from "@/components/pwa/hub-install-prompt";
import { SignOutButton } from "@/components/auth/sign-out-button";

interface Props {
  coupleTitle: string;
  luxuryPwaEnabled?: boolean;
}

export function MemHubFooter({ coupleTitle, luxuryPwaEnabled = false }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <footer className="mem-hub-footer" aria-label="Acciones De Cuenta">
      {/* Luxury toggle arrow — always visible */}
      <button
        type="button"
        className="mem-hub-footer__toggle"
        aria-label={open ? "Cerrar Opciones" : "Abrir Opciones"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`mem-hub-footer__chevron${open ? " mem-hub-footer__chevron--open" : ""}`} aria-hidden>
          ‹
        </span>
      </button>

      {/* Collapsible body */}
      <div className={`mem-hub-footer__body${open ? " mem-hub-footer__body--open" : ""}`}>
        <div className="mem-hub-footer__body-inner">
          {luxuryPwaEnabled && <HubInstallPrompt coupleNames={coupleTitle} />}

          <div className="mem-hub-footer__actions">
            <Link href="/invite/rsvp" className="mem-hub-footer__link">
              Modificar Confirmación
            </Link>
            <p className="mem-hub-footer__note">
              Puedes Cambiar El Menú Hasta El 1 De Agosto.
            </p>
            <SignOutButton variant="hub" className="mem-hub-footer__signout" />
          </div>
        </div>
      </div>
    </footer>
  );
}
