"use client";

import { useReveal } from "@/hooks/use-reveal";
import { WeddingSection } from "@/components/ui/wedding-section";
import { WeddingContainer } from "@/components/ui/wedding-container";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

/**
 * Notes format (one block per line, with optional icon prefix):
 *   🚫 SIN NIÑOS | Será una noche para adultos, ¡disfruta sin preocupaciones!
 *   ⏰ PUNTUALIDAD | Te pedimos llegar 15 min antes de la ceremonia
 *   👗 VESTIMENTA | Elegante — evita el blanco
 */
function parseNotes(raw: string) {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const pipe = line.indexOf("|");
      if (pipe !== -1) {
        return { title: line.slice(0, pipe).trim(), body: line.slice(pipe + 1).trim() };
      }
      return { title: "", body: line };
    });
}

export function NotesSection({ content, theme }: Props) {
  const ref = useReveal();

  if (!content.notes) return null;

  const notes = parseNotes(content.notes);
  if (!notes.length) return null;

  return (
    <section ref={ref} className="w-full">
      <WeddingSection spacing="default" align="center">
        <WeddingContainer size="narrow" center>
          <WeddingHeading
            as="p"
            size="label"
            font="sans"
            className="mb-10 text-center"
            style={{ color: theme.accent_color, letterSpacing: "0.5em" }}
            data-reveal
          >
            Recomendaciones
          </WeddingHeading>

          <div className="space-y-5 w-full">
            {notes.map((note, i) => (
              <div
                key={i}
                className="text-center"
                data-reveal
                data-delay={String(i * 100) as "100" | "200" | "300" | "400" | "500" | "600"}
              >
                {note.title && (
                  <p
                    className="text-[10px] tracking-[0.4em] uppercase font-semibold mb-1"
                    style={{ color: theme.heading_color, fontFamily: "var(--font-body)" }}
                  >
                    {note.title}
                  </p>
                )}
                <p
                  className="text-base leading-loose"
                  style={{ color: theme.text_color, fontFamily: "var(--font-serif)" }}
                >
                  {note.body}
                </p>
              </div>
            ))}
          </div>
        </WeddingContainer>
      </WeddingSection>
    </section>
  );
}
