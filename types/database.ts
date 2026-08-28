/**
 * Manual TypeScript types for the Supabase database schema.
 *
 * IMPORTANT: Row/Insert/Update types inside the Database interface MUST use
 * inline object literal types (not named interfaces). TypeScript named
 * interfaces do not satisfy `Record<string, unknown>` (required by
 * @supabase/postgrest-js's GenericTable constraint), causing all query
 * results to be typed as `never`. The named interfaces below are exported
 * separately for use in application code.
 *
 * Replace this file by running:
 *   supabase gen types typescript --project-id ibqyobswczonaxaecvuy --schema public > types/database.ts
 * once the Supabase project is linked.
 */

// ─── Enum / union types ───────────────────────────────────────────────────────

export type UserRole = "admin" | "viewer";
export type GalleryImageStatus = "pending" | "approved" | "hidden" | "deleted";

// Wedding module union types
export type BudgetPaymentStatus = "not_started" | "partial" | "paid" | "overdue" | "cancelled";
export type VendorPaymentStatus = "not_started" | "partial" | "paid" | "overdue";
export type VendorContractStatus = "pending" | "sent" | "signed" | "cancelled";
export type PurchaseStatus = "needed" | "quoted" | "ordered" | "purchased" | "delivered" | "cancelled";
export type TaskStatus = "todo" | "in_progress" | "blocked" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TimelineEventType = "preparation" | "ceremony" | "cocktail" | "reception" | "dinner" | "party" | "photo" | "video" | "transport" | "vendor" | "technical" | "other";
export type TimelineCueType = "manual" | "music" | "lighting" | "speech" | "entrance" | "exit" | "photo" | "video" | "none";
export type MusicUsageContext = "bride_entrance" | "groom_entrance" | "parents_entrance" | "wedding_party_entrance" | "rings" | "kiss" | "exit" | "first_dance" | "dinner" | "party" | "background" | "special_moment" | "other";
export type DocumentType = "contract" | "receipt" | "quote" | "invoice" | "image" | "pdf" | "other";
export type DayEventStatus = "pending" | "active" | "completed" | "delayed" | "skipped";
export type InvitationTypeSlug = "invitation_type_a" | "invitation_type_b";
export type InvitationStatus = "pending" | "confirmed" | "declined";
export type GuestSide = "novio" | "novia";
export type GuestGender = "male" | "female" | "child" | "unspecified";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type DeliveryChannel = "email" | "whatsapp";
export type DeliveryStatus = "pending" | "sent" | "failed";
export type TableShape = "round" | "rectangle";

export type MenuCourse = "entrada" | "principal" | "postre";
export type MenuDiet = "standard" | "vegetarian" | "vegetarian_fixed";

export interface WeddingMenuOption {
  id: string;
  course: MenuCourse;
  diet: MenuDiet;
  option_index: 1 | 2;
  label: string;
  created_at: string;
  updated_at: string;
}

export interface GuestMealChoice {
  id: string;
  guest_id: string;
  attendee_slot: number;
  is_vegetarian: boolean;
  entrada_diet: MenuDiet;
  entrada_option: 1 | 2;
  principal_diet: MenuDiet;
  principal_option: 1 | 2;
  postre_diet: MenuDiet;
  postre_option: 1 | 2;
  created_at: string;
  updated_at: string;
}

export type MemoriesPhotoSection = "hero" | "torn_a" | "torn_b" | "rsvp";

export interface InvitationPhoto {
  id: string;
  url: string;
  caption: string | null;
  display_order: number;
  memories_section?: MemoriesPhotoSection | null;
}
export interface WeddingEventRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  event_type: string;
  event_date: string | null;
  venue_name: string | null;
  venue_address: string | null;
  venue_latitude: number | null;
  venue_longitude: number | null;
  sort_order: number;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GuestEventParticipationRow {
  id: string;
  guest_id: string;
  wedding_event_id: string;
  invited: boolean;
  max_attendees: number;
  rsvp_status: InvitationStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  attends_party: boolean | null;
  confirmation_notes: string | null;
  confirmed_at: string | null;
  declined_at: string | null;
  created_at: string;
  updated_at: string;
}

export type CanvasElementType =
  | "table"
  | "stage"
  | "altar"
  | "dance_floor"
  | "bar"
  | "stairs"
  | "wall"
  | "column"
  | "space";

export type SiteSettingKey =
  | "gallery_enabled"
  | "gallery_public_uploads_enabled"
  | "moderation_enabled"
  | "public_gallery_enabled"
  | "wedding_date"
  | "couple_names"
  | "site_title"
  // Visual / appearance
  | "primary_color"
  | "secondary_color"
  | "accent_color"
  | "background_color"
  | "divider_color"
  | "font_heading"
  | "font_body"
  | "music_enabled"
  | "gallery_title"
  | "gallery_subtitle"
  | "invitation_a_theme_config"
  | "invitation_b_theme_config"
  | "wedding_budget_total"
  | "party_mode_enabled";

// ─── Named interfaces (for use in app code) ───────────────────────────────────

export interface Profile {
  id: string;
  user_id: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface InvitationType {
  id: string;
  slug: InvitationTypeSlug;
  name: string;
  active: boolean;
  created_at: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Guest {
  id: string;
  profile_id: string;
  invitation_type_id: string | null;
  email: string;
  name: string;
  username: string | null;
  technical_email: string | null;
  phone: string | null;
  side: GuestSide | null;
  /** Icono novio/novia en el plano de mesas; `side` sigue siendo lado familiar (import). */
  seating_ceremony_side: GuestSide | null;
  invitation_status: InvitationStatus;
  approval_status: ApprovalStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  max_attendees: number;
  confirmed_at: string | null;
  declined_at: string | null;
  confirmation_notes: string | null;
  approved_at: string | null;
  approved_by: string | null;
  invitation_sent_at: string | null;
  invitation_email_delivered_at: string | null;
  invitation_email_opened_at: string | null;
  whatsapp_sent_at: string | null;
  first_login_at: string | null;
  whatsapp_followup_sent_at: string | null;
  credentials_generated_at: string | null;
  import_batch_id: string | null;
  raw_import_data: Record<string, unknown> | null;
  import_notes: string | null;
  family_group: string | null;
  family_group_id: string | null;
  is_family_primary: boolean;
  active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  // Template B — reception party RSVP
  reception_rsvp_status: InvitationStatus;
  reception_attendees: number;
  reception_confirmed_at: string | null;
  reception_declined_at: string | null;
  gender: GuestGender;
  avatar_url: string | null;
  avatar_style: string | null;
  dietary_notes: string | null;
  attends_party: boolean | null;
}

export interface GuestImportBatch {
  id: string;
  filename: string;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  duplicate_rows: number;
  bride_side_count: number;
  groom_side_count: number;
  created_by: string | null;
  created_at: string;
}

export interface InvitationDeliveryLog {
  id: string;
  guest_id: string;
  channel: DeliveryChannel;
  status: DeliveryStatus;
  provider: string | null;
  provider_message_id: string | null;
  error_message: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  opened_at: string | null;
  clicked_at: string | null;
  bounced_at: string | null;
  complained_at: string | null;
  last_event_type: string | null;
  last_event_at: string | null;
  created_at: string;
}

export interface EmailWebhookEvent {
  id: string;
  svix_id: string;
  event_type: string;
  resend_email_id: string;
  guest_id: string | null;
  delivery_log_id: string | null;
  payload: Record<string, unknown>;
  occurred_at: string;
  created_at: string;
}

export interface WhatsAppSessionConfig {
  id: string;
  external_session_id: number;
  name: string;
  phone_number: string | null;
  api_key: string;
  status: string;
  is_default: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingTable {
  id: string;
  name: string;
  table_number: number | null;
  shape: TableShape;
  element_type: CanvasElementType;
  max_seats: number;
  x_position: number;
  y_position: number;
  width: number;
  height: number;
  rotation: number;
  color: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TableAssignment {
  id: string;
  table_id: string;
  guest_id: string;
  seat_number: number | null;
  assigned_by: string | null;
  created_at: string;
}

/** Subset of Guest used for RSVP state in invitation components */
export interface GuestRsvpState {
  id: string;
  invitation_status: InvitationStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  max_attendees: number;
  confirmed_at: string | null;
  declined_at: string | null;
  confirmation_notes: string | null;
  // Template B — exclusive reception/party RSVP
  reception_rsvp_status: InvitationStatus;
  reception_attendees: number;
  reception_confirmed_at: string | null;
  reception_declined_at: string | null;
  attends_party: boolean | null;
}

export interface WeddingContent {
  id: string;
  invitation_type_id: string;
  key: string;
  value: string;
  updated_at: string;
}

export interface CmsMedia {
  id: string;
  key: string;
  url: string;
  bucket: string | null;
  mime_type: string;
  size: number;
  width: number | null;
  height: number | null;
  uploaded_by: string;
  created_at: string;
  deleted_at: string | null;
}

export interface GalleryImage {
  id: string;
  uploader_id: string | null;
  uploader_name: string | null;
  key: string;
  url: string;
  caption: string | null;
  status: GalleryImageStatus;
  width: number | null;
  height: number | null;
  created_at: string;
  updated_at: string;
}

export interface SiteSetting {
  key: string;
  value: string;
  updated_by: string | null;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface BingoChallenge {
  id: string;
  page_number: number;
  position: number;
  text: string;
  is_active: boolean;
  party_only: boolean;
  wedding_event_id: string;
  created_at: string;
  updated_at: string;
}

export interface BingoCompletion {
  id: string;
  guest_id: string;
  guest_name: string;
  challenge_id: string;
  photo_url: string | null;
  gallery_image_id: string | null;
  completed_at: string;
}

// ─── Wedding module named interfaces ─────────────────────────────────────────

export interface WeddingBudgetCategory {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WeddingBudgetItem {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  estimated_budget: number;
  final_cost: number | null;
  amount_paid: number;
  amount_to_raise: number;
  payment_status: BudgetPaymentStatus;
  priority: TaskPriority;
  vendor_id: string | null;
  due_date: string | null;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingVendor {
  id: string;
  name: string;
  contact_name: string | null;
  category: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  contract_status: VendorContractStatus;
  payment_status: VendorPaymentStatus;
  total_contract_amount: number | null;
  amount_paid: number;
  remaining_amount: number | null;
  next_payment_due: string | null;
  arrival_time: string | null;
  event_day_contact: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingPurchase {
  id: string;
  budget_item_id: string | null;
  name: string;
  description: string | null;
  category: string;
  estimated_cost: number | null;
  final_cost: number | null;
  quantity: number;
  purchased_quantity: number;
  status: PurchaseStatus;
  priority: TaskPriority;
  needed_by: string | null;
  store_name: string | null;
  store_url: string | null;
  vendor_id: string | null;
  responsible_person: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingMusicTrack {
  id: string;
  title: string;
  artist: string | null;
  version: string | null;
  usage_context: MusicUsageContext;
  spotify_url: string | null;
  youtube_url: string | null;
  file_url: string | null;
  start_at_seconds: number | null;
  fade_in_seconds: number | null;
  fade_out_seconds: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingPlaylist {
  id: string;
  name: string;
  description: string | null;
  event_section: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingPlaylistTrack {
  id: string;
  playlist_id: string;
  track_id: string;
  sort_order: number;
  created_at: string;
}

export interface WeddingTimelineEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number | null;
  location: string | null;
  event_type: TimelineEventType;
  icon_key: string | null;
  responsible_person: string | null;
  vendor_id: string | null;
  music_track_id: string | null;
  playlist_id: string | null;
  cue_type: TimelineCueType;
  is_critical: boolean;
  requires_microphone: boolean;
  requires_lighting: boolean;
  requires_projector: boolean;
  requires_music: boolean;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WeddingTask {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  assigned_to: string | null;
  related_vendor_id: string | null;
  related_budget_item_id: string | null;
  related_purchase_id: string | null;
  related_timeline_event_id: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingPayment {
  id: string;
  budget_item_id: string | null;
  vendor_id: string | null;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_number: string | null;
  receipt_url: string | null;
  receipt_r2_key: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface WeddingDocument {
  id: string;
  title: string;
  description: string | null;
  document_type: DocumentType;
  file_url: string;
  r2_key: string;
  vendor_id: string | null;
  budget_item_id: string | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface WeddingNote {
  id: string;
  title: string;
  body: string;
  category: string | null;
  pinned: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeddingDayEventStatus {
  id: string;
  timeline_event_id: string;
  status: DayEventStatus;
  actual_start_time: string | null;
  actual_end_time: string | null;
  delay_minutes: number;
  notes: string | null;
  updated_by: string | null;
  updated_at: string;
}

// Re-export theme types so callers can import from a single location
export type { ThemeConfig } from "@/lib/validations/theme";
export type { ResolvedTheme } from "@/lib/theme/resolve";

// ─── Database type for Supabase client ───────────────────────────────────────
// NOTE: All Row/Insert/Update types are INLINE (not references to named interfaces)
// to satisfy postgrest-js's `GenericTable.Row: Record<string, unknown>` constraint.

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          user_id: string;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: UserRole;
          updated_at?: string;
        };
        Relationships: [];
      };
      invitation_types: {
        Row: {
          id: string;
          slug: InvitationTypeSlug;
          name: string;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: InvitationTypeSlug;
          name: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          slug?: InvitationTypeSlug;
          name?: string;
          active?: boolean;
        };
        Relationships: [];
      };
      family_groups: {
        Row: {
          id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      guests: {
        Row: {
          id: string;
          profile_id: string;
          invitation_type_id: string | null;
          email: string;
          name: string;
          username: string | null;
          technical_email: string | null;
          phone: string | null;
          side: GuestSide | null;
          seating_ceremony_side: GuestSide | null;
          invitation_status: InvitationStatus;
          approval_status: ApprovalStatus;
          number_of_attendees: number;
          vegetarian_attendees: number;
          is_vegetarian: boolean | null;
          max_attendees: number;
          confirmed_at: string | null;
          declined_at: string | null;
          confirmation_notes: string | null;
          approved_at: string | null;
          approved_by: string | null;
          invitation_sent_at: string | null;
          invitation_email_delivered_at: string | null;
          invitation_email_opened_at: string | null;
          whatsapp_sent_at: string | null;
          first_login_at: string | null;
          whatsapp_followup_sent_at: string | null;
          credentials_generated_at: string | null;
          import_batch_id: string | null;
          raw_import_data: Record<string, unknown> | null;
          import_notes: string | null;
          family_group: string | null;
          family_group_id: string | null;
          is_family_primary: boolean;
          active: boolean;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
          reception_rsvp_status: InvitationStatus;
          reception_attendees: number;
          reception_confirmed_at: string | null;
          reception_declined_at: string | null;
          gender: GuestGender;
          avatar_url: string | null;
          avatar_style: string | null;
          dietary_notes: string | null;
          attends_party: boolean | null;
        };
        Insert: {
          id?: string;
          profile_id?: string | null;
          invitation_type_id?: string | null;
          email?: string | null;
          name: string;
          username?: string | null;
          technical_email?: string | null;
          phone?: string | null;
          side?: GuestSide | null;
          seating_ceremony_side?: GuestSide | null;
          invitation_status?: InvitationStatus;
          approval_status?: ApprovalStatus;
          number_of_attendees?: number;
          vegetarian_attendees?: number;
          is_vegetarian?: boolean | null;
          max_attendees?: number;
          confirmed_at?: string | null;
          declined_at?: string | null;
          confirmation_notes?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          invitation_sent_at?: string | null;
          invitation_email_delivered_at?: string | null;
          invitation_email_opened_at?: string | null;
          whatsapp_sent_at?: string | null;
          first_login_at?: string | null;
          whatsapp_followup_sent_at?: string | null;
          credentials_generated_at?: string | null;
          import_batch_id?: string | null;
          raw_import_data?: Record<string, unknown> | null;
          import_notes?: string | null;
          family_group?: string | null;
          family_group_id?: string | null;
          is_family_primary?: boolean;
          active?: boolean;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
          reception_rsvp_status?: InvitationStatus;
          reception_attendees?: number;
          reception_confirmed_at?: string | null;
          reception_declined_at?: string | null;
          gender?: GuestGender;
          avatar_url?: string | null;
          avatar_style?: string | null;
          dietary_notes?: string | null;
          attends_party?: boolean | null;
        };
        Update: {
          profile_id?: string;
          invitation_type_id?: string | null;
          email?: string | null;
          name?: string;
          username?: string | null;
          technical_email?: string | null;
          phone?: string | null;
          side?: GuestSide | null;
          seating_ceremony_side?: GuestSide | null;
          invitation_status?: InvitationStatus;
          approval_status?: ApprovalStatus;
          number_of_attendees?: number;
          vegetarian_attendees?: number;
          is_vegetarian?: boolean | null;
          max_attendees?: number;
          confirmed_at?: string | null;
          declined_at?: string | null;
          confirmation_notes?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          invitation_sent_at?: string | null;
          invitation_email_delivered_at?: string | null;
          invitation_email_opened_at?: string | null;
          whatsapp_sent_at?: string | null;
          first_login_at?: string | null;
          whatsapp_followup_sent_at?: string | null;
          credentials_generated_at?: string | null;
          import_batch_id?: string | null;
          raw_import_data?: Record<string, unknown> | null;
          import_notes?: string | null;
          family_group?: string | null;
          family_group_id?: string | null;
          is_family_primary?: boolean;
          active?: boolean;
          deleted_at?: string | null;
          updated_at?: string;
          reception_rsvp_status?: InvitationStatus;
          reception_attendees?: number;
          reception_confirmed_at?: string | null;
          reception_declined_at?: string | null;
          gender?: GuestGender;
          avatar_url?: string | null;
          avatar_style?: string | null;
          dietary_notes?: string | null;
          attends_party?: boolean | null;
        };
        Relationships: [];
      };
      guest_import_errors: {
        Row: {
          id: string;
          batch_id: string;
          row_number: number;
          field: string | null;
          message: string;
          raw_data: Record<string, unknown> | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          row_number: number;
          field?: string | null;
          message: string;
          raw_data?: Record<string, unknown> | null;
          created_at?: string;
        };
        Update: {
          message?: string;
        };
        Relationships: [];
      };
      guest_import_batches: {
        Row: {
          id: string;
          filename: string;
          total_rows: number;
          valid_rows: number;
          invalid_rows: number;
          duplicate_rows: number;
          bride_side_count: number;
          groom_side_count: number;
          created_by: string | null;
          created_at: string;
          target_wedding_event_id: string | null;
        };
        Insert: {
          id?: string;
          filename: string;
          total_rows?: number;
          valid_rows?: number;
          invalid_rows?: number;
          duplicate_rows?: number;
          bride_side_count?: number;
          groom_side_count?: number;
          created_by?: string | null;
          created_at?: string;
          target_wedding_event_id?: string | null;
        };
        Update: {
          total_rows?: number;
          valid_rows?: number;
          invalid_rows?: number;
          duplicate_rows?: number;
          bride_side_count?: number;
          groom_side_count?: number;
          target_wedding_event_id?: string | null;
        };
        Relationships: [];
      };
      invitation_delivery_logs: {
        Row: {
          id: string;
          guest_id: string;
          channel: DeliveryChannel;
          status: DeliveryStatus;
          provider: string | null;
          provider_message_id: string | null;
          error_message: string | null;
          sent_at: string | null;
          delivered_at: string | null;
          opened_at: string | null;
          clicked_at: string | null;
          bounced_at: string | null;
          complained_at: string | null;
          last_event_type: string | null;
          last_event_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          guest_id: string;
          channel: DeliveryChannel;
          status?: DeliveryStatus;
          provider?: string | null;
          provider_message_id?: string | null;
          error_message?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          opened_at?: string | null;
          clicked_at?: string | null;
          bounced_at?: string | null;
          complained_at?: string | null;
          last_event_type?: string | null;
          last_event_at?: string | null;
          created_at?: string;
        };
        Update: {
          status?: DeliveryStatus;
          provider_message_id?: string | null;
          error_message?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          opened_at?: string | null;
          clicked_at?: string | null;
          bounced_at?: string | null;
          complained_at?: string | null;
          last_event_type?: string | null;
          last_event_at?: string | null;
        };
        Relationships: [];
      };
      email_webhook_events: {
        Row: {
          id: string;
          svix_id: string;
          event_type: string;
          resend_email_id: string;
          guest_id: string | null;
          delivery_log_id: string | null;
          payload: Record<string, unknown>;
          occurred_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          svix_id: string;
          event_type: string;
          resend_email_id: string;
          guest_id?: string | null;
          delivery_log_id?: string | null;
          payload?: Record<string, unknown>;
          occurred_at: string;
          created_at?: string;
        };
        Update: {
          guest_id?: string | null;
          delivery_log_id?: string | null;
          payload?: Record<string, unknown>;
        };
        Relationships: [];
      };
      whatsapp_sessions_config: {
        Row: {
          id: string;
          external_session_id: number;
          name: string;
          phone_number: string | null;
          api_key: string;
          status: string;
          is_default: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          external_session_id: number;
          name: string;
          phone_number?: string | null;
          api_key: string;
          status?: string;
          is_default?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          phone_number?: string | null;
          api_key?: string;
          status?: string;
          is_default?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      wedding_tables: {
        Row: {
          id: string;
          name: string;
          table_number: number | null;
          shape: TableShape;
          element_type: CanvasElementType;
          max_seats: number;
          x_position: number;
          y_position: number;
          width: number;
          height: number;
          rotation: number;
          color: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          seating_canvas_prefs: Record<string, unknown> | null;
          wedding_event_id: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          table_number?: number | null;
          shape?: TableShape;
          element_type?: CanvasElementType;
          max_seats?: number;
          x_position?: number;
          y_position?: number;
          width?: number;
          height?: number;
          rotation?: number;
          color?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          seating_canvas_prefs?: Record<string, unknown> | null;
          wedding_event_id?: string | null;
        };
        Update: {
          name?: string;
          table_number?: number | null;
          shape?: TableShape;
          element_type?: CanvasElementType;
          max_seats?: number;
          x_position?: number;
          y_position?: number;
          width?: number;
          height?: number;
          rotation?: number;
          color?: string | null;
          notes?: string | null;
          updated_at?: string;
          seating_canvas_prefs?: Record<string, unknown> | null;
          wedding_event_id?: string | null;
        };
        Relationships: [];
      };
      table_assignments: {
        Row: {
          id: string;
          table_id: string;
          guest_id: string;
          seat_number: number | null;
          assigned_by: string | null;
          created_at: string;
          wedding_event_id: string | null;
        };
        Insert: {
          id?: string;
          table_id: string;
          guest_id: string;
          seat_number?: number | null;
          assigned_by?: string | null;
          created_at?: string;
          wedding_event_id?: string | null;
        };
        Update: {
          table_id?: string;
          seat_number?: number | null;
          wedding_event_id?: string | null;
        };
        Relationships: [];
      };
      wedding_content: {
        Row: {
          id: string;
          invitation_type_id: string;
          key: string;
          value: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          invitation_type_id: string;
          key: string;
          value?: string;
          updated_at?: string;
        };
        Update: {
          value?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cms_media: {
        Row: {
          id: string;
          key: string;
          url: string;
          bucket: string | null;
          mime_type: string;
          size: number;
          width: number | null;
          height: number | null;
          uploaded_by: string;
          created_at: string;
          deleted_at: string | null;
          original_filename: string | null;
        };
        Insert: {
          id?: string;
          key: string;
          url: string;
          bucket?: string | null;
          mime_type: string;
          size: number;
          width?: number | null;
          height?: number | null;
          uploaded_by: string;
          created_at?: string;
          deleted_at?: string | null;
          original_filename?: string | null;
        };
        Update: {
          bucket?: string | null;
          width?: number | null;
          height?: number | null;
          deleted_at?: string | null;
          original_filename?: string | null;
        };
        Relationships: [];
      };
      gallery_images: {
        Row: {
          id: string;
          uploader_id: string | null;
          uploader_name: string | null;
          key: string;
          url: string;
          caption: string | null;
          status: GalleryImageStatus;
          gallery_tier: "a" | "b";
          source: string;
          wedding_event_id: string | null;
          width: number | null;
          height: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          uploader_id?: string | null;
          uploader_name?: string | null;
          key: string;
          url: string;
          caption?: string | null;
          status?: GalleryImageStatus;
          gallery_tier?: "a" | "b";
          source?: string;
          wedding_event_id?: string | null;
          width?: number | null;
          height?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          uploader_name?: string | null;
          caption?: string | null;
          status?: GalleryImageStatus;
          gallery_tier?: "a" | "b";
          source?: string;
          wedding_event_id?: string | null;
          width?: number | null;
          height?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      bingo_challenges: {
        Row: {
          id: string; page_number: number; position: number;
          text: string; is_active: boolean; party_only: boolean;
          wedding_event_id: string;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; page_number: number; position: number;
          text?: string; is_active?: boolean; party_only?: boolean;
          wedding_event_id: string;
          created_at?: string; updated_at?: string;
        };
        Update: {
          text?: string; is_active?: boolean; party_only?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      bingo_completions: {
        Row: {
          id: string; guest_id: string; guest_name: string;
          challenge_id: string; photo_url: string | null;
          gallery_image_id: string | null; completed_at: string;
        };
        Insert: {
          id?: string; guest_id: string; guest_name?: string;
          challenge_id: string; photo_url?: string | null;
          gallery_image_id?: string | null; completed_at?: string;
        };
        Update: { guest_name?: string; photo_url?: string | null; };
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          value: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          value?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string;
          action: string;
          entity: string;
          entity_id: string | null;
          metadata: Record<string, unknown> | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id: string;
          action: string;
          entity: string;
          entity_id?: string | null;
          metadata?: Record<string, unknown> | null;
          created_at?: string;
        };
        Update: {
          id?: never;
        };
        Relationships: [];
      };
      invitation_photos: {
        Row: {
          id: string;
          invitation_type_id: string;
          url: string;
          caption: string | null;
          display_order: number;
          memories_section: MemoriesPhotoSection | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          invitation_type_id: string;
          url: string;
          caption?: string | null;
          display_order?: number;
          memories_section?: MemoriesPhotoSection | null;
          created_at?: string;
        };
        Update: {
          url?: string;
          caption?: string | null;
          display_order?: number;
          memories_section?: MemoriesPhotoSection | null;
        };
        Relationships: [];
      };
      // ── Wedding module tables ──────────────────────────────────────────────

      wedding_events: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          event_type: string;
          event_date: string | null;
          event_time: string | null;
          venue_name: string | null;
          venue_address: string | null;
          venue_latitude: number | null;
          venue_longitude: number | null;
          sort_order: number;
          is_primary: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string | null;
          event_type?: string;
          event_date?: string | null;
          event_time?: string | null;
          venue_name?: string | null;
          venue_address?: string | null;
          venue_latitude?: number | null;
          venue_longitude?: number | null;
          sort_order?: number;
          is_primary?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          slug?: string;
          name?: string;
          description?: string | null;
          event_type?: string;
          event_date?: string | null;
          event_time?: string | null;
          venue_name?: string | null;
          venue_address?: string | null;
          venue_latitude?: number | null;
          venue_longitude?: number | null;
          sort_order?: number;
          is_primary?: boolean;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      guest_meal_choices: {
        Row: {
          id: string;
          guest_id: string;
          wedding_event_id: string;
          attendee_slot: number;
          is_vegetarian: boolean;
          entrada_diet: MenuDiet;
          entrada_option: 1 | 2;
          principal_diet: MenuDiet;
          principal_option: 1 | 2;
          postre_diet: MenuDiet;
          postre_option: 1 | 2;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          guest_id: string;
          wedding_event_id: string;
          attendee_slot?: number;
          is_vegetarian: boolean;
          entrada_diet: MenuDiet;
          entrada_option: 1 | 2;
          principal_diet: MenuDiet;
          principal_option: 1 | 2;
          postre_diet: MenuDiet;
          postre_option: 1 | 2;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          guest_id?: string;
          wedding_event_id?: string;
          attendee_slot?: number;
          is_vegetarian?: boolean;
          entrada_diet?: MenuDiet;
          entrada_option?: 1 | 2;
          principal_diet?: MenuDiet;
          principal_option?: 1 | 2;
          postre_diet?: MenuDiet;
          postre_option?: 1 | 2;
          updated_at?: string;
        };
        Relationships: [];
      };
      guest_event_participation: {
        Row: {
          id: string;
          guest_id: string;
          wedding_event_id: string;
          invited: boolean;
          max_attendees: number;
          rsvp_status: InvitationStatus;
          number_of_attendees: number;
          vegetarian_attendees: number;
          is_vegetarian: boolean | null;
          attends_party: boolean | null;
          confirmation_notes: string | null;
          confirmed_at: string | null;
          declined_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          guest_id: string;
          wedding_event_id: string;
          invited?: boolean;
          max_attendees?: number;
          rsvp_status?: InvitationStatus;
          number_of_attendees?: number;
          vegetarian_attendees?: number;
          is_vegetarian?: boolean | null;
          attends_party?: boolean | null;
          confirmation_notes?: string | null;
          confirmed_at?: string | null;
          declined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          invited?: boolean;
          max_attendees?: number;
          rsvp_status?: InvitationStatus;
          number_of_attendees?: number;
          vegetarian_attendees?: number;
          is_vegetarian?: boolean | null;
          attends_party?: boolean | null;
          confirmation_notes?: string | null;
          confirmed_at?: string | null;
          declined_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      wedding_menu_options: {
        Row: {
          id: string;
          wedding_event_id: string;
          course: MenuCourse;
          diet: MenuDiet;
          option_index: 1 | 2;
          label: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          wedding_event_id: string;
          course: MenuCourse;
          diet: MenuDiet;
          option_index: 1 | 2;
          label: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          wedding_event_id?: string;
          course?: MenuCourse;
          diet?: MenuDiet;
          option_index?: 1 | 2;
          label?: string;
          description?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      wedding_event_content: {
        Row: {
          id: string;
          wedding_event_id: string;
          key: string;
          value: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          wedding_event_id: string;
          key: string;
          value?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_analytics: {
        Row: {
          id: string;
          wedding_event_id: string;
          guest_id: string | null;
          kind: string;
          metadata: Record<string, unknown> | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_event_id: string;
          guest_id?: string | null;
          kind: string;
          metadata?: Record<string, unknown> | null;
          created_at?: string;
        };
        Update: {
          kind?: string;
          metadata?: Record<string, unknown> | null;
        };
        Relationships: [];
      };
      wedding_event_photos: {
        Row: {
          id: string;
          wedding_event_id: string;
          url: string;
          caption: string | null;
          display_order: number;
          memories_section: MemoriesPhotoSection | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_event_id: string;
          url: string;
          caption?: string | null;
          display_order?: number;
          memories_section?: MemoriesPhotoSection | null;
          created_at?: string;
        };
        Update: {
          url?: string;
          caption?: string | null;
          display_order?: number;
          memories_section?: MemoriesPhotoSection | null;
        };
        Relationships: [];
      };
      wedding_budget_categories: {
        Row: {
          id: string; name: string; description: string | null; color: string;
          icon: string | null; sort_order: number; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; name: string; description?: string | null; color?: string;
          icon?: string | null; sort_order?: number; created_at?: string; updated_at?: string;
        };
        Update: {
          name?: string; description?: string | null; color?: string;
          icon?: string | null; sort_order?: number; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_vendors: {
        Row: {
          id: string; name: string; contact_name: string | null; category: string;
          phone: string | null; email: string | null; website: string | null;
          instagram: string | null; contract_status: VendorContractStatus;
          payment_status: VendorPaymentStatus; total_contract_amount: number | null;
          amount_paid: number; remaining_amount: number | null;
          next_payment_due: string | null; arrival_time: string | null;
          event_day_contact: string | null; notes: string | null;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; name: string; contact_name?: string | null; category?: string;
          phone?: string | null; email?: string | null; website?: string | null;
          instagram?: string | null; contract_status?: VendorContractStatus;
          payment_status?: VendorPaymentStatus; total_contract_amount?: number | null;
          amount_paid?: number; remaining_amount?: number | null;
          next_payment_due?: string | null; arrival_time?: string | null;
          event_day_contact?: string | null; notes?: string | null;
          created_at?: string; updated_at?: string;
        };
        Update: {
          name?: string; contact_name?: string | null; category?: string;
          phone?: string | null; email?: string | null; website?: string | null;
          instagram?: string | null; contract_status?: VendorContractStatus;
          payment_status?: VendorPaymentStatus; total_contract_amount?: number | null;
          amount_paid?: number; remaining_amount?: number | null;
          next_payment_due?: string | null; arrival_time?: string | null;
          event_day_contact?: string | null; notes?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_budget_items: {
        Row: {
          id: string; category_id: string | null; name: string; description: string | null;
          estimated_budget: number; final_cost: number | null; amount_paid: number;
          amount_to_raise: number; payment_status: BudgetPaymentStatus;
          priority: TaskPriority; vendor_id: string | null; due_date: string | null;
          paid_at: string | null; notes: string | null; created_at: string; updated_at: string;
          wedding_event_id: string | null;
        };
        Insert: {
          id?: string; category_id?: string | null; name: string; description?: string | null;
          estimated_budget?: number; final_cost?: number | null; amount_paid?: number;
          amount_to_raise?: number; payment_status?: BudgetPaymentStatus;
          priority?: TaskPriority; vendor_id?: string | null; due_date?: string | null;
          paid_at?: string | null; notes?: string | null; created_at?: string; updated_at?: string;
        };
        Update: {
          category_id?: string | null; name?: string; description?: string | null;
          estimated_budget?: number; final_cost?: number | null; amount_paid?: number;
          amount_to_raise?: number; payment_status?: BudgetPaymentStatus;
          priority?: TaskPriority; vendor_id?: string | null; due_date?: string | null;
          paid_at?: string | null; notes?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_purchases: {
        Row: {
          id: string; budget_item_id: string | null; name: string; description: string | null;
          category: string; estimated_cost: number | null; final_cost: number | null;
          quantity: number; purchased_quantity: number; status: PurchaseStatus;
          priority: TaskPriority; needed_by: string | null; store_name: string | null;
          store_url: string | null; vendor_id: string | null; responsible_person: string | null;
          notes: string | null; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; budget_item_id?: string | null; name: string; description?: string | null;
          category?: string; estimated_cost?: number | null; final_cost?: number | null;
          quantity?: number; purchased_quantity?: number; status?: PurchaseStatus;
          priority?: TaskPriority; needed_by?: string | null; store_name?: string | null;
          store_url?: string | null; vendor_id?: string | null; responsible_person?: string | null;
          notes?: string | null; created_at?: string; updated_at?: string;
        };
        Update: {
          budget_item_id?: string | null; name?: string; description?: string | null;
          category?: string; estimated_cost?: number | null; final_cost?: number | null;
          quantity?: number; purchased_quantity?: number; status?: PurchaseStatus;
          priority?: TaskPriority; needed_by?: string | null; store_name?: string | null;
          store_url?: string | null; vendor_id?: string | null; responsible_person?: string | null;
          notes?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_music_tracks: {
        Row: {
          id: string; title: string; artist: string | null; version: string | null;
          usage_context: MusicUsageContext; spotify_url: string | null;
          youtube_url: string | null; file_url: string | null;
          start_at_seconds: number | null; fade_in_seconds: number | null;
          fade_out_seconds: number | null; notes: string | null;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; title: string; artist?: string | null; version?: string | null;
          usage_context?: MusicUsageContext; spotify_url?: string | null;
          youtube_url?: string | null; file_url?: string | null;
          start_at_seconds?: number | null; fade_in_seconds?: number | null;
          fade_out_seconds?: number | null; notes?: string | null;
          created_at?: string; updated_at?: string;
        };
        Update: {
          title?: string; artist?: string | null; version?: string | null;
          usage_context?: MusicUsageContext; spotify_url?: string | null;
          youtube_url?: string | null; file_url?: string | null;
          start_at_seconds?: number | null; fade_in_seconds?: number | null;
          fade_out_seconds?: number | null; notes?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_playlists: {
        Row: {
          id: string; name: string; description: string | null;
          event_section: string | null; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; name: string; description?: string | null;
          event_section?: string | null; created_at?: string; updated_at?: string;
        };
        Update: {
          name?: string; description?: string | null;
          event_section?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_playlist_tracks: {
        Row: { id: string; playlist_id: string; track_id: string; sort_order: number; created_at: string; };
        Insert: { id?: string; playlist_id: string; track_id: string; sort_order?: number; created_at?: string; };
        Update: { sort_order?: number; };
        Relationships: [];
      };
      wedding_timeline_events: {
        Row: {
          id: string; title: string; description: string | null;
          event_date: string | null; start_time: string | null; end_time: string | null;
          duration_minutes: number | null; location: string | null;
          event_type: TimelineEventType; icon_key: string | null; responsible_person: string | null;
          vendor_id: string | null; music_track_id: string | null;
          playlist_id: string | null; cue_type: TimelineCueType;
          is_critical: boolean; requires_microphone: boolean; requires_lighting: boolean;
          requires_projector: boolean; requires_music: boolean;
          notes: string | null; sort_order: number; created_at: string; updated_at: string;
          wedding_event_id: string | null;
        };
        Insert: {
          id?: string; title: string; description?: string | null;
          event_date?: string | null; start_time?: string | null; end_time?: string | null;
          duration_minutes?: number | null; location?: string | null;
          event_type?: TimelineEventType; icon_key?: string | null; responsible_person?: string | null;
          vendor_id?: string | null; music_track_id?: string | null;
          playlist_id?: string | null; cue_type?: TimelineCueType;
          is_critical?: boolean; requires_microphone?: boolean; requires_lighting?: boolean;
          requires_projector?: boolean; requires_music?: boolean;
          notes?: string | null; sort_order?: number; created_at?: string; updated_at?: string;
          wedding_event_id?: string | null;
        };
        Update: {
          title?: string; description?: string | null;
          event_date?: string | null; start_time?: string | null; end_time?: string | null;
          duration_minutes?: number | null; location?: string | null;
          event_type?: TimelineEventType; icon_key?: string | null; responsible_person?: string | null;
          vendor_id?: string | null; music_track_id?: string | null;
          playlist_id?: string | null; cue_type?: TimelineCueType;
          is_critical?: boolean; requires_microphone?: boolean; requires_lighting?: boolean;
          requires_projector?: boolean; requires_music?: boolean;
          notes?: string | null; sort_order?: number; updated_at?: string;
          wedding_event_id?: string | null;
        };
        Relationships: [];
      };
      wedding_tasks: {
        Row: {
          id: string; title: string; description: string | null; category: string | null;
          status: TaskStatus; priority: TaskPriority; due_date: string | null;
          assigned_to: string | null; related_vendor_id: string | null;
          related_budget_item_id: string | null; related_purchase_id: string | null;
          related_timeline_event_id: string | null; completed_at: string | null;
          notes: string | null; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; title: string; description?: string | null; category?: string | null;
          status?: TaskStatus; priority?: TaskPriority; due_date?: string | null;
          assigned_to?: string | null; related_vendor_id?: string | null;
          related_budget_item_id?: string | null; related_purchase_id?: string | null;
          related_timeline_event_id?: string | null; completed_at?: string | null;
          notes?: string | null; created_at?: string; updated_at?: string;
        };
        Update: {
          title?: string; description?: string | null; category?: string | null;
          status?: TaskStatus; priority?: TaskPriority; due_date?: string | null;
          assigned_to?: string | null; related_vendor_id?: string | null;
          related_budget_item_id?: string | null; related_purchase_id?: string | null;
          related_timeline_event_id?: string | null; completed_at?: string | null;
          notes?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_payments: {
        Row: {
          id: string; budget_item_id: string | null; vendor_id: string | null;
          amount: number; payment_date: string; payment_method: string;
          reference_number: string | null; receipt_url: string | null;
          receipt_r2_key: string | null; notes: string | null;
          created_by: string | null; created_at: string;
        };
        Insert: {
          id?: string; budget_item_id?: string | null; vendor_id?: string | null;
          amount: number; payment_date?: string; payment_method?: string;
          reference_number?: string | null; receipt_url?: string | null;
          receipt_r2_key?: string | null; notes?: string | null;
          created_by?: string | null; created_at?: string;
        };
        Update: {
          budget_item_id?: string | null;
          vendor_id?: string | null;
          amount?: number; payment_date?: string; payment_method?: string;
          reference_number?: string | null; receipt_url?: string | null;
          receipt_r2_key?: string | null; notes?: string | null;
        };
        Relationships: [];
      };
      wedding_documents: {
        Row: {
          id: string; title: string; description: string | null;
          document_type: DocumentType; file_url: string; r2_key: string;
          vendor_id: string | null; budget_item_id: string | null;
          uploaded_by: string | null; created_at: string;
        };
        Insert: {
          id?: string; title: string; description?: string | null;
          document_type?: DocumentType; file_url: string; r2_key: string;
          vendor_id?: string | null; budget_item_id?: string | null;
          uploaded_by?: string | null; created_at?: string;
        };
        Update: {
          title?: string; description?: string | null;
          document_type?: DocumentType; vendor_id?: string | null;
          budget_item_id?: string | null;
        };
        Relationships: [];
      };
      wedding_notes: {
        Row: {
          id: string; title: string; body: string; category: string | null;
          pinned: boolean; created_by: string | null;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; title: string; body?: string; category?: string | null;
          pinned?: boolean; created_by?: string | null;
          created_at?: string; updated_at?: string;
        };
        Update: {
          title?: string; body?: string; category?: string | null;
          pinned?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      wedding_day_event_status: {
        Row: {
          id: string; timeline_event_id: string; status: DayEventStatus;
          actual_start_time: string | null; actual_end_time: string | null;
          delay_minutes: number; notes: string | null;
          updated_by: string | null; updated_at: string;
        };
        Insert: {
          id?: string; timeline_event_id: string; status?: DayEventStatus;
          actual_start_time?: string | null; actual_end_time?: string | null;
          delay_minutes?: number; notes?: string | null;
          updated_by?: string | null; updated_at?: string;
        };
        Update: {
          status?: DayEventStatus; actual_start_time?: string | null;
          actual_end_time?: string | null; delay_minutes?: number;
          notes?: string | null; updated_by?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}
