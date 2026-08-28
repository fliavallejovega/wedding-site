export type {
  Database,
  Profile,
  InvitationType,
  Guest,
  WeddingContent,
  CmsMedia,
  GalleryImage,
  SiteSetting,
  AuditLog,
  UserRole,
  GalleryImageStatus,
  InvitationTypeSlug,
  SiteSettingKey,
  GuestGender,
} from "./database";

// ─── App-level types ──────────────────────────────────────────────────────────

/** Minimal user context available in layouts and root proxy. */
export interface AuthUser {
  id: string;
  email: string;
  role: import("./database").UserRole;
  /** Populated from the user's guest record, not from profiles. */
  invitationTypeId: string | null;
}
