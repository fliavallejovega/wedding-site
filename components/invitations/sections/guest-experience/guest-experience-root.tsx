"use client";

import { useReveal } from "@/hooks/use-reveal";
import { MapLinks } from "@/components/invitations/map-links";
import { WeddingSection } from "@/components/ui/wedding-section";
import { WeddingContainer } from "@/components/ui/wedding-container";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import { hasGuestExperienceContent } from "@/lib/invitation/has-guest-experience-content";

function hasTrim(s: string | undefined) {
  return !!(s && s.trim());
}

interface GuestExperienceRootProps {
  content: InvitationContent;
  theme: ResolvedTheme;
}

export function GuestExperienceRoot({ content, theme }: GuestExperienceRootProps) {
  const ref = useReveal();

  if (!hasGuestExperienceContent(content)) return null;

  const hasMap =
    hasTrim(content.venue_notes) ||
    hasTrim(content.venue_image_url) ||
    hasTrim(content.maps_url_override) ||
    hasTrim(content.waze_url_override) ||
    hasTrim(content.apple_maps_url_override);

  const hasArrival =
    hasTrim(content.parking_info) ||
    hasTrim(content.valet_info) ||
    hasTrim(content.arrival_recommendations) ||
    hasTrim(content.transportation_notes);

  const hasDressGx =
    hasTrim(content.dress_code_title) ||
    hasTrim(content.dress_code_description) ||
    hasTrim(content.dress_code_notes) ||
    hasTrim(content.avoid_colors) ||
    content.dress_code_palette.length > 0 ||
    content.dress_code_gallery_urls.some((u) => hasTrim(u));

  const hotels = content.gx_hotels.filter(
    (h) => hasTrim(h.name) || hasTrim(h.image_url) || hasTrim(h.short_description)
  );

  const schedule = content.gx_schedule.filter(
    (s) =>
      hasTrim(s.title) || hasTrim(s.time) || hasTrim(s.description) || hasTrim(s.location)
  );

  const contextual = content.gx_contextual_notes.filter(
    (n) => hasTrim(n.title) || hasTrim(n.body)
  );

  const prose =
    "text-sm leading-[1.75] opacity-90 whitespace-pre-wrap motion-safe:transition-opacity motion-safe:duration-700 motion-safe:ease-out";
  const subLabel =
    "text-[10px] uppercase tracking-[0.35em] mb-3 block opacity-80";

  return (
    <section ref={ref} className="w-full">
      <WeddingSection spacing="default" align="center">
        <WeddingContainer size="default" center>
          <WeddingHeading
            as="p"
            size="label"
            font="serif"
            className="mb-14"
            style={{ color: "var(--accent)" }}
            data-reveal
          >
            Experiencia
          </WeddingHeading>

          <div className="w-full max-w-lg space-y-16 sm:max-w-xl">
            {hasMap && (
              <div className="space-y-6" data-reveal data-delay="100">
                <p className={subLabel} style={{ color: "var(--accent)" }}>
                  Ubicación
                </p>
                {hasTrim(content.venue_image_url) && (
                  <div className="overflow-hidden rounded-[1.75rem] shadow-sm ring-1 ring-black/[0.04]">
                    <img
                      src={content.venue_image_url}
                      alt=""
                      className="h-[min(52vw,280px)] w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}
                {hasTrim(content.venue_name) && (
                  <WeddingHeading
                    as="p"
                    size="lg"
                    font="serif"
                    weight="medium"
                    className="text-center"
                    style={{ color: "var(--heading)" }}
                  >
                    {content.venue_name}
                  </WeddingHeading>
                )}
                {hasTrim(content.venue_address) && (
                  <p
                    className={`${prose} text-center`}
                    style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                  >
                    {content.venue_address}
                  </p>
                )}
                {hasTrim(content.venue_notes) && (
                  <p
                    className={`${prose} text-center`}
                    style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                  >
                    {content.venue_notes}
                  </p>
                )}
                {(hasTrim(content.venue_address) || hasTrim(content.venue_lat)) && (
                  <div className="flex justify-center pt-1">
                    <MapLinks
                      address={content.venue_address || ""}
                      lat={content.venue_lat}
                      lng={content.venue_lng}
                      googleMapsUrlOverride={content.maps_url_override}
                      appleMapsUrlOverride={content.apple_maps_url_override}
                      wazeUrlOverride={content.waze_url_override}
                      triggerLabel="Ver ubicación"
                      accentColor={theme.accent_color}
                      textColor={theme.text_color}
                    />
                  </div>
                )}
              </div>
            )}

            {hasArrival && (
              <div className="space-y-8 text-center" data-reveal data-delay="200">
                <p className={subLabel} style={{ color: "var(--accent)" }}>
                  Cómo llegar
                </p>
                {hasTrim(content.parking_info) && (
                  <div>
                    <p
                      className="text-xs uppercase tracking-widest mb-2 opacity-70"
                      style={{ color: "var(--heading)", fontFamily: "var(--font-body)" }}
                    >
                      Estacionamiento
                    </p>
                    <p
                      className={prose}
                      style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                    >
                      {content.parking_info}
                    </p>
                  </div>
                )}
                {hasTrim(content.valet_info) && (
                  <div>
                    <p
                      className="text-xs uppercase tracking-widest mb-2 opacity-70"
                      style={{ color: "var(--heading)", fontFamily: "var(--font-body)" }}
                    >
                      Valet
                    </p>
                    <p
                      className={prose}
                      style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                    >
                      {content.valet_info}
                    </p>
                  </div>
                )}
                {hasTrim(content.arrival_recommendations) && (
                  <div>
                    <p
                      className="text-xs uppercase tracking-widest mb-2 opacity-70"
                      style={{ color: "var(--heading)", fontFamily: "var(--font-body)" }}
                    >
                      Recomendaciones
                    </p>
                    <p
                      className={prose}
                      style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                    >
                      {content.arrival_recommendations}
                    </p>
                  </div>
                )}
                {hasTrim(content.transportation_notes) && (
                  <div>
                    <p
                      className="text-xs uppercase tracking-widest mb-2 opacity-70"
                      style={{ color: "var(--heading)", fontFamily: "var(--font-body)" }}
                    >
                      Transporte
                    </p>
                    <p
                      className={prose}
                      style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                    >
                      {content.transportation_notes}
                    </p>
                  </div>
                )}
              </div>
            )}

            {hasDressGx && (
              <div className="space-y-8 text-center" data-reveal data-delay="200">
                <p className={subLabel} style={{ color: "var(--accent)" }}>
                  Vestimenta
                </p>
                {(hasTrim(content.dress_code_title) || hasTrim(content.dress_code_description)) && (
                  <div className="space-y-4">
                    {hasTrim(content.dress_code_title) && (
                      <WeddingHeading
                        as="p"
                        size="xl"
                        font="serif"
                        italic
                        style={{ color: "var(--heading)" }}
                      >
                        {content.dress_code_title}
                      </WeddingHeading>
                    )}
                    {hasTrim(content.dress_code_description) && (
                      <p
                        className={prose}
                        style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                      >
                        {content.dress_code_description}
                      </p>
                    )}
                  </div>
                )}
                {content.dress_code_palette.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-4 pt-2">
                    {content.dress_code_palette.map((sw, i) => (
                      <div key={i} className="flex flex-col items-center gap-2">
                        <span
                          className="h-12 w-12 rounded-full shadow-inner ring-2 ring-white/80 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out"
                          style={{
                            backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(sw.hex) ? sw.hex : "#E8E4DF",
                          }}
                          title={sw.label ?? sw.hex}
                        />
                        {hasTrim(sw.label) && (
                          <span
                            className="max-w-[6rem] text-[11px] leading-tight opacity-75"
                            style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                          >
                            {sw.label}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {content.dress_code_gallery_urls.filter((u) => hasTrim(u)).length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 pt-2">
                    {content.dress_code_gallery_urls.filter((u) => hasTrim(u)).map((url, i) => (
                      <div
                        key={`${url}-${i}`}
                        className="aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-100/80 ring-1 ring-black/[0.06]"
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </div>
                    ))}
                  </div>
                )}
                {hasTrim(content.dress_code_notes) && (
                  <p
                    className={`${prose} text-xs opacity-80`}
                    style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                  >
                    {content.dress_code_notes}
                  </p>
                )}
                {hasTrim(content.avoid_colors) && (
                  <div
                    className="rounded-2xl border px-5 py-4 text-left"
                    style={{ borderColor: "var(--divider)" }}
                  >
                    <p
                      className="text-[10px] uppercase tracking-widest mb-2"
                      style={{ color: "var(--accent)", fontFamily: "var(--font-body)" }}
                    >
                      Evitar
                    </p>
                    <p
                      className={`${prose} text-sm`}
                      style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                    >
                      {content.avoid_colors}
                    </p>
                  </div>
                )}
              </div>
            )}

            {hotels.length > 0 && (
              <div className="space-y-10 w-full" data-reveal data-delay="200">
                <p className={`${subLabel} text-center`} style={{ color: "var(--accent)" }}>
                  Hospedaje
                </p>
                <div className="grid w-full gap-10 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-12">
                  {hotels.map((h) => (
                    <article
                      key={h.id}
                      className="flex flex-col text-left rounded-[1.5rem] border bg-white/[0.35] p-5 shadow-sm motion-safe:transition-shadow motion-safe:duration-700 motion-safe:ease-out hover:shadow-md"
                      style={{ borderColor: "var(--divider)" }}
                    >
                      {h.featured && (
                        <span
                          className="mb-3 inline-flex w-fit rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "color-mix(in srgb, var(--accent) 14%, transparent)",
                            color: "var(--accent)",
                            fontFamily: "var(--font-body)",
                          }}
                        >
                          Recomendado
                        </span>
                      )}
                      {hasTrim(h.image_url) && (
                        <div className="mb-4 overflow-hidden rounded-2xl">
                          <img
                            src={h.image_url}
                            alt=""
                            className="aspect-[16/10] w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      )}
                      {hasTrim(h.name) && (
                        <WeddingHeading
                          as="h3"
                          size="md"
                          font="serif"
                          weight="medium"
                          className="mb-2"
                          style={{ color: "var(--heading)" }}
                        >
                          {h.name}
                        </WeddingHeading>
                      )}
                      <div
                        className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs opacity-80"
                        style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                      >
                        {hasTrim(h.distance_text) && <span>{h.distance_text}</span>}
                        {hasTrim(h.price_range) && <span>{h.price_range}</span>}
                      </div>
                      {hasTrim(h.short_description) && (
                        <p
                          className={`${prose} mb-4 text-sm`}
                          style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                        >
                          {h.short_description}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap gap-4 text-xs">
                        {hasTrim(h.booking_url) && (
                          <a
                            href={h.booking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4 decoration-1 opacity-90 hover:opacity-100"
                            style={{ color: "var(--accent)" }}
                          >
                            Reservar
                          </a>
                        )}
                        {hasTrim(h.maps_url) && (
                          <a
                            href={h.maps_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline underline-offset-4 decoration-1 opacity-90 hover:opacity-100"
                            style={{ color: "var(--accent)" }}
                          >
                            Mapa
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {schedule.length > 0 && (
              <div className="space-y-10 text-left w-full" data-reveal data-delay="300">
                <p className={`${subLabel} text-center`} style={{ color: "var(--accent)" }}>
                  Itinerario
                </p>
                <ul className="mx-auto max-w-md space-y-10" style={{ fontFamily: "var(--font-body)" }}>
                  {schedule.map((row) => (
                    <li key={row.id} className="flex gap-4">
                      <span
                        className="mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs leading-none"
                        style={{
                          borderColor: "var(--divider)",
                          backgroundColor: "color-mix(in srgb, var(--accent) 8%, transparent)",
                          color: "var(--accent)",
                        }}
                        aria-hidden
                      >
                        {hasTrim(row.icon) ? row.icon : "✦"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          {hasTrim(row.time) && (
                            <span
                              className="text-xs font-medium uppercase tracking-widest"
                              style={{ color: "var(--accent)" }}
                            >
                              {row.time}
                            </span>
                          )}
                          {hasTrim(row.title) && (
                            <WeddingHeading
                              as="p"
                              size="md"
                              font="serif"
                              style={{ color: "var(--heading)" }}
                            >
                              {row.title}
                            </WeddingHeading>
                          )}
                        </div>
                        {hasTrim(row.location) && (
                          <p className="mt-1 text-xs opacity-75" style={{ color: "var(--text)" }}>
                            {row.location}
                          </p>
                        )}
                        {hasTrim(row.description) && (
                          <p className={`${prose} mt-3 text-sm`} style={{ color: "var(--text)" }}>
                            {row.description}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {contextual.length > 0 && (
              <div className="space-y-6 w-full" data-reveal data-delay="400">
                <p className={`${subLabel} text-center`} style={{ color: "var(--accent)" }}>
                  Para tener en cuenta
                </p>
                <div className="grid gap-4">
                  {contextual.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-2xl border px-5 py-5 text-left bg-white/[0.25]"
                      style={{ borderColor: "var(--divider)" }}
                    >
                      <div className="flex items-start gap-3">
                        {hasTrim(n.icon) && (
                          <span className="text-lg leading-none opacity-80" aria-hidden>
                            {n.icon}
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-2">
                          {hasTrim(n.title) && (
                            <p
                              className="text-sm font-medium"
                              style={{ fontFamily: "var(--font-body)", color: "var(--heading)" }}
                            >
                              {n.title}
                            </p>
                          )}
                          {hasTrim(n.body) && (
                            <p
                              className={prose}
                              style={{ fontFamily: "var(--font-body)", color: "var(--text)" }}
                            >
                              {n.body}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </WeddingContainer>
      </WeddingSection>
    </section>
  );
}
