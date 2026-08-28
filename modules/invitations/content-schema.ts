import { z } from "zod";

export type InvitationTypeSlug = "invitation_type_a" | "invitation_type_b";
export type TemplateScope = InvitationTypeSlug | "both";
export type FieldStatus = "active" | "partial" | "unused";
export type EditorSection =
  | "global"
  | "main"
  | "party"
  | "music"
  | "experience"
  | "gallery"
  | "unused";

export type StorageTarget = "type_a" | "type_b";

export type InvitationFontRole = "display" | "serif" | "sans";

export interface InvitationFieldDef {
  key: string;
  label: string;
  section: EditorSection;
  /** Where this row is stored in `wedding_content` */
  storageTarget: StorageTarget;
  templateScope: TemplateScope[];
  type:
    | "text"
    | "textarea"
    | "url"
    | "audio"
    | "boolean"
    | "number"
    | "select";
  description: string;
  placeholder: string;
  defaultValue: string;
  usedInTemplate: boolean;
  required: boolean;
  status: FieldStatus;
  /** Badge shown in editor */
  badge: "A" | "B" | "Ambos" | "No usado";
  selectOptions?: { value: string; label: string }[];
  /** Rol tipográfico en la invitación (text/textarea). Ver lib/invitation/field-typography.ts */
  fontRole?: InvitationFontRole;
}

/** Defaults for party UI (must match previous hardcoded copy). */
export const PARTY_COPY_DEFAULTS = {
  party_wall_exclusive_label: "Exclusivo para ti",
  party_wall_title_line1: "Segunda",
  party_wall_title_line2: "Parte",
  party_hero_pill: "La Rumba",
  party_hero_title_line1: "La Fiesta",
  party_hero_title_line2: "Privada",
  party_hero_subtext: "Seleccionados especiales.\nLa noche apenas comienza.",
  party_scroll_hint: "Sigue",
  party_location_kicker: "♪ Recepción ♪",
  party_rsvp_section_label: "♪ Confirmación de fiesta ♪",
  party_rsvp_title: "¿Vienes a la rumba?",
  party_rsvp_subtitle:
    "Además de la boda, estás invitado/a\na nuestra fiesta privada.",
  party_rsvp_confirm_button: "✓  Sí, ¡allá estaré bailando!",
  party_rsvp_decline_button: "✕  No podré quedarme",
  party_rsvp_submit: "¡Confirmar fiesta!",
  party_rsvp_submit_updating: "Actualizar",
  party_rsvp_personas_label: "Personas",
  party_rsvp_success_confirmed: "¡Ahí estaremos! 🎉",
  party_rsvp_success_declined: "Gracias por avisarnos.",
  party_rsvp_change_response: "Cambiar respuesta",
  party_rsvp_sending: "Enviando…",
  party_close_body:
    "Los esperamos para bailar, celebrar y seguir\ncreando recuerdos juntos.",
  party_close_footer: "¡Nos vemos en la pista!",
} as const;

const partyCopyField = (
  key: keyof typeof PARTY_COPY_DEFAULTS,
  label: string,
  type: "text" | "textarea",
  description: string
): InvitationFieldDef => ({
  key,
  label,
  section: "party",
  storageTarget: "type_b",
  templateScope: ["invitation_type_b"],
  type,
  description,
  placeholder: "",
  defaultValue: PARTY_COPY_DEFAULTS[key],
  usedInTemplate: true,
  required: false,
  status: "active",
  badge: "B",
});

export const INVITATION_CONTENT_FIELDS: InvitationFieldDef[] = [
  {
    key: "headline",
    label: "Título principal (hero)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Línea pequeña sobre el título en la portada.",
    placeholder: "We're Getting Married",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "subheadline",
    label: "Subtítulo / respaldo de nombres",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description:
      "Si no hay nombres en Ajustes, puede usarse como respaldo en el hero.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "body",
    label: "Mensaje personal (historia)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Texto principal después del hero.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "body_quote",
    label: "Cita / subtítulo del mensaje",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description:
      "Línea breve bajo el mensaje principal (tracking ancho). Si se deja vacía, se muestra «Agosto 2026 · Panamá».",
    placeholder: "Agosto 2026 · Panamá",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "memories_love_message",
    label: "Memories — mensaje de amor (religiosa)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description:
      "Texto narrativo en la invitación Memories. Solo visible en boda religiosa.",
    placeholder: "",
    defaultValue:
      "Desde que nuestros caminos se cruzaron, supimos que la vida tenía preparado algo especial para nosotros. Hoy queremos compartir contigo ese sueño hecho realidad: nuestra boda religiosa, símbolo del amor, la confianza y la felicidad que hemos construido juntos.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_parents_heading",
    label: "Memories — título de padres",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    fontRole: "display",
    description:
      "Encabezado de la sección de padres (máx. 2 líneas). Usa Enter para la segunda línea. Visible en civil y religiosa.",
    placeholder: "Nuestros padres",
    defaultValue: "Nuestros padres",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_bride_parents_label",
    label: "Memories — etiqueta padres de la novia",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    fontRole: "sans",
    description: "Texto pequeño sobre la columna de padres de la novia.",
    placeholder: "De la novia",
    defaultValue: "De la novia",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_groom_parents_label",
    label: "Memories — etiqueta padres del novio",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    fontRole: "sans",
    description: "Texto pequeño sobre la columna de padres del novio.",
    placeholder: "Del novio",
    defaultValue: "Del novio",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_rsvp_success_confirmed",
    label: "Memories — mensaje tras confirmar RSVP",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description:
      "Pantalla de éxito al confirmar asistencia. Después se redirige al hub del invitado (mesa y detalles).",
    placeholder: "",
    defaultValue:
      "¡Gracias por confirmar! En un momento te llevaremos a tu aplicación, donde podrás ver tu mesa y los detalles de la boda.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_rsvp_success_declined",
    label: "Memories — mensaje tras declinar RSVP",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Pantalla de éxito cuando el invitado indica que no podrá asistir.",
    placeholder: "",
    defaultValue: "Gracias por avisarnos. Hemos registrado tu respuesta.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_hub_seating_intro",
    label: "Hub — mensaje de tu mesa",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description:
      "Texto en la pestaña «Mesa» del hub (invitados confirmados). Placeholders: {nombre}, {mesa}, {mesa_numero}, {asiento}, {grupo}.",
    placeholder: "",
    defaultValue:
      "Con mucho cariño hemos preparado tu asiento para que compartas esta celebración junto a los tuyos. Te esperamos en la {mesa}, asiento {asiento}.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_hub_seating_family_note",
    label: "Hub — nota grupo familiar (mesa)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description:
      "Línea bajo el mensaje principal cuando el invitado pertenece a un grupo familiar. Placeholder: {grupo}.",
    placeholder: "",
    defaultValue: "Todos en {grupo} pueden ver aquí los asientos de la familia.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_hub_seating_pending",
    label: "Hub — mesa aún no publicada",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Mensaje cuando el invitado aún no tiene mesa asignada en el hub.",
    placeholder: "",
    defaultValue: "Tu mesa se publicará pronto. Vuelve a consultar más cerca del evento.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "bride_parent_1",
    label: "Padres de la novia (1)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Nombre del primer padre/madre de la novia.",
    placeholder: "Berlizabeth Ramos",
    defaultValue: "Berlizabeth Ramos",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "bride_parent_2",
    label: "Padres de la novia (2)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Nombre del segundo padre/madre de la novia.",
    placeholder: "Jaime Vega",
    defaultValue: "Jaime Vega",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "groom_parent_1",
    label: "Padres del novio (1)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Nombre del primer padre/madre del novio.",
    placeholder: "Javier Vallejo",
    defaultValue: "Javier Vallejo",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "groom_parent_2",
    label: "Padres del novio (2)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Nombre del segundo padre/madre del novio.",
    placeholder: "Piedad Mendoza",
    defaultValue: "Piedad Mendoza",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "date_label",
    label: "Fecha (texto visible)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Fecha decorativa en la portada.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "memories_calendar_intro",
    label: "Memories — texto sobre el calendario",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    fontRole: "display",
    description:
      "Frase encima del calendario mensual (sección Fecha). Usa --font-display.",
    placeholder: "Te esperamos para celebrar nuestra boda",
    defaultValue: "Te esperamos para celebrar nuestra boda",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "ceremony_time",
    label: "Hora de ceremonia",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description:
      "Hora del evento (RSVP, countdown y tarjeta de ceremonia). Predeterminada en Ajustes; por boda en Countdown o Ceremonia.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "venue_name",
    label: "Nombre del lugar (ceremonia)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Tarjeta de ceremonia.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "venue_address",
    label: "Dirección ceremonia",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Usa el buscador de mapa debajo del formulario.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "venue_lat",
    label: "Latitud ceremonia",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Rellenado por el mapa.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "venue_lng",
    label: "Longitud ceremonia",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Rellenado por el mapa.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "reception_venue",
    label: "Nombre lugar recepción / fiesta (invitación principal)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description:
      "En Type A: tarjeta de recepción diurna si aplica. En Type B: la misma clave se sobrescribe en la pestaña Party para la fiesta. Pulsa Enter para una segunda línea.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "reception_time",
    label: "Hora recepción (texto principal)",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Misma clave que la fiesta en Type B (overlay).",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "reception_address",
    label: "Dirección recepción / fiesta",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Mapa de recepción. En Type B se guarda copia en la invitación B.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "reception_lat",
    label: "Latitud recepción",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "reception_lng",
    label: "Longitud recepción",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "partial",
    badge: "Ambos",
  },
  {
    key: "dress_code",
    label: "Código de vestimenta",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Se muestra si hay contenido.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "itinerary",
    label: "Itinerario del día",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Una línea por actividad: HH:MM | Actividad",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "notes",
    label: "Recomendaciones",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "TÍTULO | descripción por línea.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "gift_qr_url",
    label: "URL imagen QR regalos",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "Opcional, sección regalos.",
    placeholder: "https://…",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "gift_note",
    label: "Nota de regalos",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Texto junto al QR.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "closing_message",
    label: "Mensaje de cierre",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Cierre antes del monograma.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "cover_image_url",
    label: "Imagen de portada",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "URL pública de la portada (subida desde el editor).",
    placeholder: "https://…",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "rsvp_url",
    label: "URL de RSVP externo",
    section: "unused",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "Aún no conectado al formulario RSVP de la plantilla.",
    placeholder: "https://…",
    defaultValue: "",
    usedInTemplate: false,
    required: false,
    status: "unused",
    badge: "No usado",
  },
  {
    key: "party_enabled",
    label: "Mostrar sección Party (Type B)",
    section: "party",
    storageTarget: "type_b",
    templateScope: ["invitation_type_b"],
    type: "boolean",
    description: "Si está desactivado, solo se muestra la invitación principal.",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "B",
  },
  {
    key: "secret_message",
    label: "Mensaje secreto (party)",
    section: "party",
    storageTarget: "type_b",
    templateScope: ["invitation_type_b"],
    type: "textarea",
    description: "Cita opcional en el hero de la fiesta.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "B",
  },
  partyCopyField(
    "party_wall_exclusive_label",
    "Muro transición — etiqueta exclusiva",
    "text",
    "Texto pequeño sobre el título del muro."
  ),
  partyCopyField(
    "party_wall_title_line1",
    "Muro — título línea 1",
    "text",
    "Primera línea del titular grande."
  ),
  partyCopyField(
    "party_wall_title_line2",
    "Muro — título línea 2",
    "text",
    "Segunda línea del titular grande."
  ),
  partyCopyField(
    "party_hero_pill",
    "Hero party — pastilla",
    "text",
    "Etiqueta tipo pill bajo el confetti."
  ),
  partyCopyField(
    "party_hero_title_line1",
    "Hero party — título línea 1",
    "text",
    "Primera línea del título principal."
  ),
  partyCopyField(
    "party_hero_title_line2",
    "Hero party — título línea 2",
    "text",
    "Segunda línea del título principal."
  ),
  partyCopyField(
    "party_hero_subtext",
    "Hero party — subtítulo",
    "textarea",
    "Párrafo bajo el título (admite salto de línea)."
  ),
  partyCopyField(
    "party_scroll_hint",
    "Indicador de scroll",
    "text",
    "Texto sobre la línea animada."
  ),
  partyCopyField(
    "party_location_kicker",
    "Tarjeta ubicación — rótulo",
    "text",
    "Encabezado pequeño sobre hora/lugar."
  ),
  partyCopyField(
    "party_rsvp_section_label",
    "RSVP fiesta — etiqueta de sección",
    "text",
    "Pastilla superior del bloque RSVP."
  ),
  partyCopyField(
    "party_rsvp_title",
    "RSVP fiesta — título",
    "text",
    "Pregunta principal."
  ),
  partyCopyField(
    "party_rsvp_subtitle",
    "RSVP fiesta — subtítulo",
    "textarea",
    "Texto aclaratorio (admite salto de línea)."
  ),
  partyCopyField(
    "party_rsvp_confirm_button",
    "RSVP — botón confirmar",
    "text",
    ""
  ),
  partyCopyField(
    "party_rsvp_decline_button",
    "RSVP — botón declinar",
    "text",
    ""
  ),
  partyCopyField("party_rsvp_submit", "RSVP — enviar", "text", ""),
  partyCopyField(
    "party_rsvp_submit_updating",
    "RSVP — botón actualizar",
    "text",
    ""
  ),
  partyCopyField(
    "party_rsvp_personas_label",
    "RSVP — etiqueta personas",
    "text",
    ""
  ),
  partyCopyField(
    "party_rsvp_success_confirmed",
    "RSVP — mensaje éxito (confirmado)",
    "text",
    ""
  ),
  partyCopyField(
    "party_rsvp_success_declined",
    "RSVP — mensaje éxito (declinado)",
    "text",
    ""
  ),
  partyCopyField(
    "party_rsvp_change_response",
    "RSVP — cambiar respuesta",
    "text",
    ""
  ),
  partyCopyField("party_rsvp_sending", "RSVP — enviando", "text", ""),
  partyCopyField(
    "party_close_body",
    "Cierre party — cuerpo",
    "textarea",
    "Texto antes de los nombres."
  ),
  partyCopyField(
    "party_close_footer",
    "Cierre party — firma",
    "text",
    "Línea final antes de los iconos."
  ),
  {
    key: "memories_music_kicker",
    label: "Memories — música, línea superior",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    fontRole: "sans",
    description: "Texto pequeño encima del mensaje de invitación en el bloque de música.",
    placeholder: "Con todo nuestro cariño",
    defaultValue: "Con todo nuestro cariño",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "memories_music_lede",
    label: "Memories — música, mensaje de invitación",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    fontRole: "display",
    description: "Párrafo bajo la línea superior, antes de los nombres de la pareja.",
    placeholder: "Les invitamos a ser parte de este capítulo tan especial de nuestra historia.",
    defaultValue:
      "Les invitamos a ser parte de este capítulo tan especial de nuestra historia.",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "audio_url",
    label: "Música principal (URL)",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "audio",
    description: "Pista de la invitación principal. También acepta subida MP3.",
    placeholder: "https://…/cancion.mp3",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "main_audio_title",
    label: "Título de la pista principal",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Solo informativo en el editor / futuro UI.",
    placeholder: "Nuestra canción",
    defaultValue: "",
    usedInTemplate: false,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "main_audio_enabled",
    label: "Activar música principal",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description:
      "Vacío = usar el interruptor global en Ajustes. true/false fuerza aquí.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "reception_audio_url",
    label: "Música de la fiesta (URL)",
    section: "music",
    storageTarget: "type_b",
    templateScope: ["invitation_type_b"],
    type: "audio",
    description: "Pista al entrar en la sección party.",
    placeholder: "https://…/fiesta.mp3",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "B",
  },
  {
    key: "party_audio_title",
    label: "Título pista fiesta",
    section: "music",
    storageTarget: "type_b",
    templateScope: ["invitation_type_b"],
    type: "text",
    description: "Informativo.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: false,
    required: false,
    status: "active",
    badge: "B",
  },
  {
    key: "party_audio_enabled",
    label: "Activar música de fiesta",
    section: "music",
    storageTarget: "type_b",
    templateScope: ["invitation_type_b"],
    type: "boolean",
    description: "Si está en false, no se reproduce pista party.",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "B",
  },
  {
    key: "audio_fade_duration_ms",
    label: "Duración crossfade (ms)",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "number",
    description: "Entre 300 y 8000. Por defecto 1800.",
    placeholder: "1800",
    defaultValue: "1800",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "audio_start_volume",
    label: "Volumen pista principal (0–1)",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Ejemplo: 0.85",
    placeholder: "0.85",
    defaultValue: "0.85",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "audio_party_volume",
    label: "Volumen pista fiesta (0–1)",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Ejemplo: 0.9",
    placeholder: "0.9",
    defaultValue: "0.9",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "audio_volume_prompt_enabled",
    label: "Mostrar aviso de volumen",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description: "Banner inicial para mejor experiencia con audio.",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "audio_volume_prompt_text",
    label: "Texto aviso de volumen",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "Se muestra junto al botón de activar música.",
    placeholder: "Sube el volumen para una mejor experiencia",
    defaultValue: "Sube el volumen para una mejor experiencia",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
  },
  {
    key: "party_audio_missing_behavior",
    label: "Si no hay audio de fiesta",
    section: "music",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "select",
    description: "Qué hacer al entrar en party sin URL de pista.",
    placeholder: "",
    defaultValue: "keep_main",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "Ambos",
    selectOptions: [
      { value: "keep_main", label: "Mantener música principal" },
      { value: "fade_main", label: "Solo bajar / silenciar principal" },
    ],
  },
  // ── Guest Experience (Type A) — valores editados en pestaña Experiencia ──
  {
    key: "guest_experience_enabled",
    label: "Activar Guest Experience",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description: "Muestra el bloque editorial premium en la invitación (mapa ampliado, llegada, dress, hoteles, etc.).",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "venue_notes",
    label: "Venue — notas",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Texto bajo la ubicación (editor Experiencia).",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "venue_image_url",
    label: "Venue — imagen URL",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "Imagen hero opcional del lugar.",
    placeholder: "https://…",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "maps_url_override",
    label: "Google Maps URL (override)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "Si vacío, se genera desde coordenadas/dirección.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "waze_url_override",
    label: "Waze URL (override)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "apple_maps_url_override",
    label: "Apple Maps URL (override)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "url",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "parking_info",
    label: "Llegada — estacionamiento",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "valet_info",
    label: "Llegada — valet",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "arrival_recommendations",
    label: "Llegada — recomendaciones",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "transportation_notes",
    label: "Llegada — transporte",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "parking_info_enabled",
    label: "Llegada — mostrar estacionamiento",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description: "",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "transportation_notes_enabled",
    label: "Llegada — mostrar transporte",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description: "",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "venue_exterior_enabled",
    label: "Llegada — mostrar foto exterior",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "boolean",
    description: "",
    placeholder: "",
    defaultValue: "true",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_sections_json",
    label: "Memories — visibilidad de secciones",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a"],
    type: "text",
    description: "JSON con interruptores Mostrar/Ocultar por sección del diseño Memories.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "memories_section_order_json",
    label: "Memories — orden de secciones",
    section: "main",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a"],
    type: "text",
    description: "JSON con el orden de las secciones del diseño Memories (invitación y CMS).",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "dress_code_title",
    label: "Dress code — título",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "text",
    description: "",
    placeholder: "Etiqueta rigurosa",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "dress_code_description",
    label: "Dress code — descripción",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Si vacío, puede usarse el campo clásico «Código de vestimenta» en Principal.",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "dress_code_notes",
    label: "Dress code — notas",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "avoid_colors",
    label: "Dress code — colores a evitar",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "",
    placeholder: "",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "dress_code_palette_json",
    label: "Dress code — paleta (JSON)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Array [{\"hex\":\"#F5F0E8\",\"label\":\"Ivory\"},…] — usar editor Experiencia.",
    placeholder: "[]",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "dress_code_gallery_json",
    label: "Dress code — galería URLs (JSON)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Array de URLs [\"https://…\",…]",
    placeholder: "[]",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "guest_experience_hotels_json",
    label: "Hoteles (JSON)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Lista curada — usar editor Experiencia con reordenar.",
    placeholder: "[]",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "gx_schedule_json",
    label: "Itinerario estructurado (JSON)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Si no vacío, sustituye la vista del itinerario texto en Principal.",
    placeholder: "[]",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
  {
    key: "gx_contextual_notes_json",
    label: "Notas contextuales (JSON)",
    section: "experience",
    storageTarget: "type_a",
    templateScope: ["invitation_type_a", "invitation_type_b"],
    type: "textarea",
    description: "Tarjetas clima/tips — editor Experiencia.",
    placeholder: "[]",
    defaultValue: "",
    usedInTemplate: true,
    required: false,
    status: "active",
    badge: "A",
  },
];

const fieldKeys = INVITATION_CONTENT_FIELDS.map((f) => f.key);

/** Keys always stored on type A rows (includes ceremony + global music tuning). */
export const WEDDING_CONTENT_KEYS_TYPE_A = [
  ...new Set([
    "headline",
    "subheadline",
    "body",
    "date_label",
    "ceremony_time",
    "venue_name",
    "venue_address",
    "venue_lat",
    "venue_lng",
    "reception_venue",
    "reception_address",
    "reception_lat",
    "reception_lng",
    "reception_time",
    "dress_code",
    "rsvp_url",
    "closing_message",
    "cover_image_url",
    "audio_url",
    /** Canonical mirror of `audio_url` for templates / legacy readers */
    "main_audio_file_url",
    "itinerary",
    "gift_qr_url",
    "gift_note",
    "notes",
    "secret_message",
    "wedding_kind",
    "rsvp_deadline",
    ...fieldKeys.filter(
      (k) =>
        INVITATION_CONTENT_FIELDS.find((f) => f.key === k)?.storageTarget ===
        "type_a"
    ),
  ]),
] as const;

/** Keys stored on type B overlay (party + party music URL). */
export const WEDDING_CONTENT_KEYS_TYPE_B = [
  ...new Set([
    "secret_message",
    "reception_venue",
    "reception_address",
    "reception_lat",
    "reception_lng",
    "reception_time",
    "reception_audio_url",
    /** Canonical mirror of `reception_audio_url` */
    "party_audio_file_url",
    "wedding_kind",
    "rsvp_deadline",
    ...fieldKeys.filter(
      (k) =>
        INVITATION_CONTENT_FIELDS.find((f) => f.key === k)?.storageTarget ===
        "type_b"
    ),
  ]),
] as const;

export type WeddingContentKeyTypeA = (typeof WEDDING_CONTENT_KEYS_TYPE_A)[number];
export type WeddingContentKeyTypeB = (typeof WEDDING_CONTENT_KEYS_TYPE_B)[number];

const partyLocationKeysStatic = new Set([
  "reception_venue",
  "reception_time",
  "reception_address",
  "reception_lat",
  "reception_lng",
]);

export function getPersistedKeysForTypeSlug(
  slug: InvitationTypeSlug
): readonly string[] {
  return slug === "invitation_type_b"
    ? WEDDING_CONTENT_KEYS_TYPE_B
    : WEDDING_CONTENT_KEYS_TYPE_A;
}

export function getEditorFieldsForTab(
  tab: EditorSection,
  slug: InvitationTypeSlug
): InvitationFieldDef[] {
  const partyLocationKeys = new Set([
    "reception_venue",
    "reception_time",
    "reception_address",
    "reception_lat",
    "reception_lng",
  ]);

  if (tab === "global" || tab === "gallery") return [];

  if (tab === "unused") {
    return INVITATION_CONTENT_FIELDS.filter((f) => f.section === "unused");
  }

  if (tab === "music") {
    if (slug === "invitation_type_a") {
      return INVITATION_CONTENT_FIELDS.filter((f) => f.section === "music");
    }
    return INVITATION_CONTENT_FIELDS.filter((f) =>
      ["reception_audio_url", "party_audio_title", "party_audio_enabled"].includes(
        f.key
      )
    );
  }

  if (tab === "party" && slug === "invitation_type_b") {
    // Solo ubicación + hora de la fiesta (mismo patrón que "Ceremonia": estos
    // dos inputs + el VenueMapPicker de reception_address/lat/lng en content-form.tsx).
    // El resto de campos de "party" (section === "party") siguen existiendo en
    // INVITATION_CONTENT_FIELDS para la página de fiesta legacy de Type B, pero
    // ya no se editan desde este formulario.
    return INVITATION_CONTENT_FIELDS.filter((f) =>
      ["reception_venue", "reception_time"].includes(f.key)
    );
  }

  if (tab === "main" && slug === "invitation_type_a") {
    return INVITATION_CONTENT_FIELDS.filter(
      (f) => f.section === "main" && f.storageTarget === "type_a"
    );
  }

  if (tab === "party" && slug === "invitation_type_a") {
    return [];
  }

  if (tab === "experience" && slug === "invitation_type_a") {
    return [];
  }

  return [];
}

export function getFieldsForSection(
  section: EditorSection,
  slug: InvitationTypeSlug
): InvitationFieldDef[] {
  return getEditorFieldsForTab(section, slug);
}

export function getSchemaFieldsForEditor(slug: InvitationTypeSlug): InvitationFieldDef[] {
  if (slug === "invitation_type_b") {
    return INVITATION_CONTENT_FIELDS.filter(
      (f) =>
        f.storageTarget === "type_b" ||
        partyLocationKeysStatic.has(f.key) ||
        (f.section === "music" &&
          ["reception_audio_url", "party_audio_title", "party_audio_enabled"].includes(
            f.key
          ))
    );
  }
  return INVITATION_CONTENT_FIELDS.filter(
    (f) => !(f.section === "party" && f.storageTarget === "type_b")
  );
}

/** Music fields edited only on type A (fade, prompt, main track). */
export const MUSIC_GLOBAL_KEYS = new Set([
  "audio_url",
  "main_audio_title",
  "main_audio_enabled",
  "audio_fade_duration_ms",
  "audio_start_volume",
  "audio_party_volume",
  "audio_volume_prompt_enabled",
  "audio_volume_prompt_text",
  "party_audio_missing_behavior",
]);

export const invitationAudioConfigZod = z.object({
  audio_fade_duration_ms: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number().int().min(300).max(8000).optional()
  ),
  audio_start_volume: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number().min(0).max(1).optional()
  ),
  audio_party_volume: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
    z.number().min(0).max(1).optional()
  ),
});

export function getInvitationFieldValue(
  map: Record<string, string>,
  key: string,
  fallback = ""
): string {
  const v = map[key];
  if (v != null && v !== "") return v;
  if (key === "main_audio_file_url" || key === "audio_url")
    return map["audio_url"] ?? fallback;
  if (key === "party_audio_file_url" || key === "reception_audio_url")
    return map["reception_audio_url"] ?? fallback;
  const def = INVITATION_CONTENT_FIELDS.find((f) => f.key === key);
  if (def) return def.defaultValue;
  if (key in PARTY_COPY_DEFAULTS)
    return PARTY_COPY_DEFAULTS[key as keyof typeof PARTY_COPY_DEFAULTS];
  return fallback;
}
