import QRCode from "qrcode";

export type WasenderQrPayload = {
  qrCode?: string;
  qr_code?: string;
  qr?: string;
  status?: string;
};

/** Extract raw WhatsApp pairing string from Wasender QR responses. */
export function extractWasenderQrString(data: WasenderQrPayload | null | undefined): string | null {
  if (!data) return null;
  const value = data.qrCode ?? data.qr_code ?? data.qr;
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Render QR for UI: pass-through data URLs or generate PNG data URL from pairing string. */
export async function toDisplayableQrDataUrl(raw: string): Promise<string> {
  if (raw.startsWith("data:image")) return raw;
  return QRCode.toDataURL(raw, { width: 280, margin: 2, errorCorrectionLevel: "M" });
}
