"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Share, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PWA_APP_ICON } from "@/lib/pwa/config";

const APP_ICON = PWA_APP_ICON;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function InstallGuideSheet({ onClose }: { onClose: () => void }) {
  const ios = isIos();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="mem-hub-install-sheet" role="dialog" aria-modal="true" aria-label="Añadir a inicio">
      <button type="button" className="mem-hub-install-sheet__backdrop" onClick={onClose} aria-label="Cerrar" />
      <div className="mem-hub-install-sheet__panel">
        <button type="button" onClick={onClose} className="mem-hub-install-sheet__close" aria-label="Cerrar">
          <X className="h-4 w-4" aria-hidden />
        </button>
        <p className="mem-hub-install-sheet__title">Añadir a inicio</p>
        {ios ? (
          <ol className="mem-hub-install-sheet__steps">
            <li>
              <Share className="h-4 w-4 shrink-0" aria-hidden />
              <span>
                Pulsa <strong>Compartir</strong> en la barra de Safari
              </span>
            </li>
            <li>
              <span className="mem-hub-install-sheet__step-icon" aria-hidden>＋</span>
              <span>
                Elige <strong>Añadir a inicio</strong>
              </span>
            </li>
          </ol>
        ) : (
          <p className="mem-hub-install-sheet__fallback">
            Abre el menú del navegador y elige <strong>Instalar app</strong> o{" "}
            <strong>Añadir a inicio</strong>.
          </p>
        )}
        <button type="button" onClick={onClose} className="mem-hub-install-sheet__done">
          Entendido
        </button>
      </div>
    </div>,
    document.body
  );
}

interface Props {
  coupleNames?: string;
}

export function HubInstallPrompt({ coupleNames }: Props) {
  const [hidden, setHidden] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    setHidden(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setInstalling(false);
    }
  };

  const handleInstallClick = () => {
    if (deferredPrompt) {
      void install();
      return;
    }
    setGuideOpen(true);
  };

  if (hidden) return null;

  const kicker = coupleNames ? `Acceso a ${coupleNames}` : "Tu invitación";

  return (
    <>
      <div className="mem-hub-install" aria-label="Instalar app">
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={installing}
          className={cn("mem-hub-install__cta", installing && "mem-hub-install__cta--busy")}
        >
          <span className="mem-hub-install__cta-logo" aria-hidden>
            <Image
              src={APP_ICON}
              alt=""
              width={40}
              height={40}
              className="mem-hub-install__cta-logo-img"
              unoptimized
            />
          </span>
          <span className="mem-hub-install__cta-copy">
            <span className="mem-hub-install__cta-kicker">{kicker}</span>
            <span className="mem-hub-install__cta-label">
              {installing ? "Instalando…" : "Instalar app"}
            </span>
          </span>
        </button>
        <p className="mem-hub-install__legend">
          Con la app se guarda tu acceso para volver sin buscar el enlace ni iniciar sesión otra vez.
        </p>
      </div>

      {guideOpen ? <InstallGuideSheet onClose={() => setGuideOpen(false)} /> : null}
    </>
  );
}
