// ── WasenderAPI TypeScript types ─────────────────────────────────────────────

export interface WasenderSession {
  id: number;
  name: string;
  phone_number: string;
  status: WasenderSessionStatus;
  account_protection: boolean;
  log_messages: boolean;
  read_incoming_messages: boolean;
  webhook_url: string | null;
  webhook_enabled: boolean;
  webhook_events: string[];
  api_key: string;
  webhook_secret: string | null;
  created_at: string;
  updated_at: string;
}

export type WasenderSessionStatus =
  | "connected"
  | "disconnected"
  | "connecting"
  | "qr_code"
  | "need_scan"
  | "unknown";

export interface WasenderCreateSessionPayload {
  name: string;
  phone_number: string;
  account_protection: boolean;
  log_messages: boolean;
  read_incoming_messages?: boolean;
  webhook_url?: string;
  webhook_enabled?: boolean;
  webhook_events?: string[];
  always_online?: boolean;
}

export interface WasenderQrCode {
  qrCode?: string;
  qr_code?: string;
  qr?: string;
  status?: string;
  expires_at?: string;
}

export interface WasenderSendMessagePayload {
  to: string;         // E.164 format
  text: string;
}

export interface WasenderSendMessageResponse {
  success: boolean;
  data?: {
    msgId: number;
    jid: string;
    status: string;
  };
  message?: string;
}

export interface WasenderApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}
