/** Map Wasender session status to Spanish UI label. */
export function wasenderStatusLabel(status: string | null | undefined): string {
  const labels: Record<string, string> = {
    connected: "Conectado",
    disconnected: "Desconectado",
    connecting: "Conectando",
    qr_code: "Escanear QR",
    need_scan: "Escanear QR",
  };
  if (!status) return "Desconocido";
  return labels[status] ?? status;
}

export function isWasenderSessionConnected(status: string | null | undefined): boolean {
  return status === "connected";
}
