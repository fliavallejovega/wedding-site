import { wasenderFetch } from "./client";
import type {
  WasenderSession,
  WasenderCreateSessionPayload,
  WasenderQrCode,
} from "./types";

export async function createWasenderSession(
  payload: WasenderCreateSessionPayload
) {
  return wasenderFetch<WasenderSession>("/api/whatsapp-sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getWasenderSessions() {
  return wasenderFetch<WasenderSession[]>("/api/whatsapp-sessions");
}

export async function getWasenderSession(sessionId: number) {
  return wasenderFetch<WasenderSession>(`/api/whatsapp-sessions/${sessionId}`);
}

export async function connectWasenderSession(sessionId: number) {
  return wasenderFetch<{ status: string; qrCode?: string }>(
    `/api/whatsapp-sessions/${sessionId}/connect`,
    { method: "POST" }
  );
}

export async function getWasenderQrCode(sessionId: number) {
  return wasenderFetch<WasenderQrCode>(
    `/api/whatsapp-sessions/${sessionId}/qrcode`
  );
}

export async function disconnectWasenderSession(sessionId: number) {
  return wasenderFetch<{ status: string }>(
    `/api/whatsapp-sessions/${sessionId}/disconnect`,
    { method: "POST" }
  );
}

export async function deleteWasenderSession(sessionId: number) {
  return wasenderFetch<null>(`/api/whatsapp-sessions/${sessionId}`, {
    method: "DELETE",
  });
}
