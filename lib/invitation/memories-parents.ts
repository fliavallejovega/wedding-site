import type { InvitationContent } from "@/lib/invitation/normalize-invitation-content";

const DEFAULT_LOVE_MESSAGE =
  "Desde que nuestros caminos se cruzaron, supimos que la vida tenía preparado algo especial para nosotros. Hoy queremos compartir contigo ese sueño hecho realidad: nuestra boda religiosa, símbolo del amor, la confianza y la felicidad que hemos construido juntos.";

export function isCivilWeddingContent(content: InvitationContent): boolean {
  return content.wedding_kind === "civil";
}

/** Narrativa principal del bloque (blockquote). En civil viene de `memories_parents_heading`. */
export function resolveMemoriesLoveNarrative(content: InvitationContent): string {
  if (isCivilWeddingContent(content)) {
    return content.memories_parents_heading?.replace(/\r\n/g, "\n").trim() ?? "";
  }
  const raw = content.memories_love_message?.replace(/\r\n/g, "\n");
  if (!raw?.trim()) return DEFAULT_LOVE_MESSAGE;
  return raw.trim();
}

export function isMemoriesLoveMessageVisible(content: InvitationContent): boolean {
  if (isCivilWeddingContent(content)) {
    return Boolean(resolveMemoriesLoveNarrative(content));
  }
  return true;
}

export function hasMemoriesParentsContent(content: InvitationContent): boolean {
  if (isCivilWeddingContent(content)) {
    return [
      content.bride_parent_1,
      content.bride_parent_2,
      content.groom_parent_1,
      content.groom_parent_2,
    ].some((name) => Boolean(name?.trim()));
  }
  if (content.memories_parents_heading?.trim()) return true;
  return [
    content.bride_parent_1,
    content.bride_parent_2,
    content.groom_parent_1,
    content.groom_parent_2,
  ].some((name) => Boolean(name?.trim()));
}

/** Título sobre la lista de padres (religiosa: hasta 2 líneas del CMS). */
export function resolveMemoriesParentsHeadingLines(content: InvitationContent): string[] {
  if (isCivilWeddingContent(content)) {
    return hasMemoriesParentsContent(content) ? ["Nuestros padres"] : [];
  }
  const raw = content.memories_parents_heading;
  const fallback = ["Nuestros padres"];
  if (!raw?.trim()) return fallback;
  const lines = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .slice(0, 2)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return lines.length > 0 ? lines : fallback;
}

export function getMemoriesBrideParentsLabel(content: InvitationContent): string {
  return content.memories_bride_parents_label?.trim() || "De la novia";
}

export function getMemoriesGroomParentsLabel(content: InvitationContent): string {
  return content.memories_groom_parents_label?.trim() || "Del novio";
}
