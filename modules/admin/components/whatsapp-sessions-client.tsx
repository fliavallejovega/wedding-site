"use client";

import { useState, useTransition, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Star,
  Wifi,
  WifiOff,
  QrCode,
  Loader2,
  Send,
  X,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createWhatsAppSessionAction,
  setDefaultSessionAction,
  disconnectSessionAction,
  deleteWhatsAppSessionAction,
  getQrCodeAction,
  checkSessionStatusAction,
  sendTestMessageAction,
} from "@/modules/admin/actions/whatsapp-sessions";
import { wasenderStatusLabel } from "@/lib/wasender/status";

type SessionRow = {
  id: string;
  external_session_id: number;
  name: string;
  phone_number: string | null;
  status: string;
  is_default: boolean;
  created_at: string;
};

const STATUS_COLORS: Record<string, string> = {
  connected: "bg-green-100 text-green-700 border-green-200",
  disconnected: "bg-neutral-100 text-neutral-500 border-neutral-200",
  connecting: "bg-yellow-100 text-yellow-700 border-yellow-200",
  qr_code: "bg-blue-100 text-blue-700 border-blue-200",
  need_scan: "bg-blue-100 text-blue-700 border-blue-200",
  unknown: "bg-neutral-100 text-neutral-500 border-neutral-200",
};

function statusColor(status: string) {
  return STATUS_COLORS[status] ?? STATUS_COLORS.unknown;
}

type QrModalState = {
  sessionId: string;
  qr: string;
  polling: boolean;
  connected: boolean;
  error: string | null;
};

const POLL_INTERVAL_MS = 3000;

export function WhatsAppSessionsClient({
  sessions: initial,
  wasenderApiOk,
  wasenderApiError,
  remoteSessionCount,
}: {
  sessions: SessionRow[];
  wasenderApiOk: boolean;
  wasenderApiError: string | null;
  remoteSessionCount: number;
}) {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionRow[]>(initial);
  const [showCreate, setShowCreate] = useState(false);
  const [qrModal, setQrModal] = useState<QrModalState | null>(null);
  const [testSessionId, setTestSessionId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setSessions(initial);
  }, [initial]);

  const closeQrModal = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setQrModal(null);
  }, []);

  const pollSessionStatus = useCallback(
    async (sessionId: string) => {
      const res = await checkSessionStatusAction(sessionId);

      if (res.connected) {
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId ? { ...s, status: "connected" } : s
          )
        );
        setQrModal((prev) =>
          prev ? { ...prev, polling: false, connected: true, error: null } : prev
        );
        toast.success("WhatsApp conectado correctamente.");
        setTimeout(() => {
          closeQrModal();
          router.refresh();
        }, 1500);
        return;
      }

      if (res.error) {
        setQrModal((prev) =>
          prev ? { ...prev, polling: false, error: res.error ?? null } : prev
        );
        return;
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId ? { ...s, status: res.status } : s
        )
      );
    },
    [closeQrModal, router]
  );

  useEffect(() => {
    if (!qrModal || qrModal.connected) return;

    pollRef.current = setInterval(() => {
      void pollSessionStatus(qrModal.sessionId);
    }, POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [qrModal?.sessionId, qrModal?.connected, pollSessionStatus]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoadingId("create");
    const res = await createWhatsAppSessionAction(fd);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success(
      res.sessionId
        ? "Sesión lista. Escanea el QR para conectar."
        : "Sesión creada. Escanea el QR para conectar."
    );
    setShowCreate(false);
    if (res.sessionId) {
      await handleGetQr(res.sessionId);
    }
    router.refresh();
  }

  async function handleSetDefault(id: string) {
    setLoadingId(`default-${id}`);
    const res = await setDefaultSessionAction(id);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else {
      setSessions((prev) =>
        prev.map((s) => ({ ...s, is_default: s.id === id }))
      );
      toast.success("Sesión default actualizada.");
    }
  }

  async function handleDisconnect(id: string) {
    if (!confirm("¿Desconectar esta sesión?")) return;
    setLoadingId(`disc-${id}`);
    const res = await disconnectSessionAction(id);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else {
      setSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: "disconnected" } : s))
      );
      toast.success("Sesión desconectada.");
    }
  }

  async function handleDelete(id: string, name: string) {
    if (
      !confirm(
        `¿Eliminar la sesión "${name}"? Se borrará de Wasender y del CMS.`
      )
    ) {
      return;
    }
    setLoadingId(`del-${id}`);
    const res = await deleteWhatsAppSessionAction(id);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else {
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (qrModal?.sessionId === id) closeQrModal();
      toast.success("Sesión eliminada.");
      router.refresh();
    }
  }

  async function handleGetQr(id: string) {
    setLoadingId(`qr-${id}`);
    const res = await getQrCodeAction(id);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    setQrModal({
      sessionId: id,
      qr: res.qr,
      polling: true,
      connected: false,
      error: null,
    });
    void pollSessionStatus(id);
  }

  async function handleRefreshQr() {
    if (!qrModal) return;
    setLoadingId(`qr-${qrModal.sessionId}`);
    const res = await getQrCodeAction(qrModal.sessionId);
    setLoadingId(null);
    if ("error" in res) {
      setQrModal((prev) =>
        prev ? { ...prev, error: res.error, polling: false } : prev
      );
      return;
    }
    setQrModal((prev) =>
      prev
        ? { ...prev, qr: res.qr, polling: true, connected: false, error: null }
        : prev
    );
  }

  async function handleTestMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoadingId("test");
    const res = await sendTestMessageAction(fd);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else {
      toast.success("Mensaje de prueba enviado.");
      setTestSessionId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div
        className={`rounded-xl border px-4 py-3 text-sm ${
          wasenderApiOk
            ? "border-green-200 bg-green-50 text-green-800"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        {wasenderApiOk ? (
          <p>
            WasenderAPI conectado — {remoteSessionCount} sesión
            {remoteSessionCount !== 1 ? "es" : ""} en tu cuenta.
          </p>
        ) : (
          <p>
            WasenderAPI no disponible:{" "}
            {wasenderApiError ?? "Configura WASENDER_PERSONAL_TOKEN en .env.local"}
          </p>
        )}
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white text-sm font-medium rounded-lg hover:bg-neutral-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Nueva sesión
        </button>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <h2 className="font-semibold text-neutral-900">Crear sesión de WhatsApp</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1.5">
                  Nombre de la sesión
                </label>
                <input
                  name="name"
                  required
                  placeholder="Ej: Boda Principal"
                  className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1.5">
                  Teléfono (formato internacional)
                </label>
                <input
                  name="phone_number"
                  required
                  placeholder="+50664795352"
                  pattern="^\+?[0-9\s\-()]+$"
                  title="Formato internacional, ej: +50664795352"
                  className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
                <p className="text-xs text-neutral-400 mt-1">
                  Incluye código de país con + (ej. +506 para Costa Rica).
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loadingId === "create"}
                className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-900 text-white text-sm rounded-lg hover:bg-neutral-700 disabled:opacity-50"
              >
                {loadingId === "create" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Crear
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm text-neutral-500 hover:text-neutral-800"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-12 text-center">
          <p className="text-sm text-neutral-400">
            No hay sesiones configuradas. Crea una para empezar.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`bg-white rounded-xl border p-5 ${
                session.is_default ? "border-neutral-400" : "border-neutral-200"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-neutral-900">{session.name}</p>
                    {session.is_default && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-amber-50 text-amber-700 border border-amber-200 rounded-full">
                        <Star className="h-3 w-3" />
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-neutral-500">
                    {session.phone_number ?? "Sin teléfono"} &nbsp;·&nbsp; ID:{" "}
                    {session.external_session_id}
                  </p>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-full ${statusColor(session.status)}`}
                  >
                    {session.status === "connected" ? (
                      <Wifi className="h-3 w-3 mr-1" />
                    ) : (
                      <WifiOff className="h-3 w-3 mr-1" />
                    )}
                    {wasenderStatusLabel(session.status)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {!session.is_default && (
                    <button
                      onClick={() => handleSetDefault(session.id)}
                      disabled={loadingId === `default-${session.id}`}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs border border-neutral-200 rounded-lg hover:border-neutral-400 text-neutral-600 disabled:opacity-50"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Set default
                    </button>
                  )}
                  {session.status !== "connected" && (
                    <button
                      onClick={() => handleGetQr(session.id)}
                      disabled={loadingId === `qr-${session.id}`}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs border border-neutral-200 rounded-lg hover:border-neutral-400 text-neutral-600 disabled:opacity-50"
                    >
                      {loadingId === `qr-${session.id}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <QrCode className="h-3.5 w-3.5" />
                      )}
                      Ver QR
                    </button>
                  )}
                  {session.status === "connected" && (
                    <button
                      onClick={() => handleDisconnect(session.id)}
                      disabled={loadingId === `disc-${session.id}`}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs border border-red-200 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-50"
                    >
                      {loadingId === `disc-${session.id}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5" />
                      )}
                      Desconectar
                    </button>
                  )}
                  <button
                    onClick={() => setTestSessionId(session.id)}
                    disabled={session.status !== "connected"}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs border border-neutral-200 rounded-lg hover:border-neutral-400 text-neutral-600 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Probar
                  </button>
                  <button
                    onClick={() => handleDelete(session.id, session.name)}
                    disabled={loadingId === `del-${session.id}`}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs border border-red-200 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-50"
                  >
                    {loadingId === `del-${session.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Eliminar
                  </button>
                </div>
              </div>

              {testSessionId === session.id && (
                <form
                  onSubmit={handleTestMessage}
                  className="mt-4 pt-4 border-t border-neutral-100 space-y-3"
                >
                  <input type="hidden" name="session_id" value={session.id} />
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      name="phone"
                      required
                      placeholder="+50664795352"
                      pattern="^\+?[0-9\s\-()]+$"
                      title="Formato internacional, ej: +50664795352"
                      className="border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                    />
                    <input
                      name="message"
                      placeholder="Mensaje de prueba"
                      defaultValue="Hola, este es un mensaje de prueba desde el CMS de boda 🌸"
                      className="border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={loadingId === "test"}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white text-sm rounded-lg hover:bg-neutral-700 disabled:opacity-50"
                    >
                      {loadingId === "test" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Enviar
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestSessionId(null)}
                      className="text-sm text-neutral-500 hover:text-neutral-800"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      {qrModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeQrModal();
          }}
        >
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full text-center space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-neutral-900">
                {qrModal.connected ? "¡Conectado!" : "Escanea el QR"}
              </p>
              <button
                type="button"
                onClick={closeQrModal}
                className="text-neutral-400 hover:text-neutral-700"
                aria-label="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {qrModal.connected ? (
              <div className="py-8 space-y-3">
                <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
                <p className="text-sm text-green-700">
                  WhatsApp vinculado correctamente.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm text-neutral-500">
                  Abre WhatsApp → Dispositivos vinculados → Vincular dispositivo
                </p>
                {qrModal.qr?.startsWith("data:image") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrModal.qr}
                    alt="QR Code"
                    className="mx-auto w-64 h-64"
                  />
                ) : qrModal.qr ? (
                  <pre className="text-xs bg-neutral-50 border border-neutral-200 rounded p-3 text-left overflow-auto max-h-48">
                    {qrModal.qr}
                  </pre>
                ) : (
                  <p className="text-sm text-neutral-500">
                    No se pudo generar el QR.
                  </p>
                )}

                {qrModal.error && (
                  <p className="text-sm text-red-600">{qrModal.error}</p>
                )}

                <div className="flex items-center justify-center gap-2 text-xs text-neutral-500">
                  {qrModal.polling && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Esperando escaneo…
                    </>
                  )}
                </div>

                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={handleRefreshQr}
                    disabled={loadingId === `qr-${qrModal.sessionId}`}
                    className="px-3 py-1.5 text-xs border border-neutral-200 rounded-lg hover:border-neutral-400 text-neutral-600 disabled:opacity-50"
                  >
                    Actualizar QR
                  </button>
                  <button
                    type="button"
                    onClick={closeQrModal}
                    className="px-3 py-1.5 text-xs text-neutral-500 hover:text-neutral-800"
                  >
                    Cerrar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
