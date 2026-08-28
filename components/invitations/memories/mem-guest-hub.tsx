"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useMemo, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Armchair,
  CalendarClock,
  Camera,
  Palette,
  UtensilsCrossed,
} from "lucide-react";
import { HubRingIcon } from "./hub-ring-icon";
import { MemHubOrdenPanel } from "./mem-hub-orden-panel";
import { useHubOrdenLive } from "./use-hub-orden-live";
import { MemHubFooter } from "./mem-hub-footer";
import { initAttendeeMealsFromRows } from "./mem-meal-picker";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { GuestRsvpState } from "@/types/database";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import type { GuestMealChoiceRow, WeddingMenuCatalog } from "@/lib/menu/types";
import { MemHubEventSwitcher } from "./mem-hub-event-switcher";
import { MemHubCivilRsvpPrompt } from "./mem-hub-civil-rsvp-prompt";
import { MemHubPartyRsvpPrompt } from "./mem-hub-party-rsvp-prompt";
import { MemPartyBurst } from "./mem-party-burst";
import {
  resolveActiveEventForToday,
  weddingTodayDateString,
} from "@/lib/wedding-events/resolve-active-event";
import type { GuestHubBingo } from "@/modules/bingo/queries/bingo";
import type { GuestHubEventScope } from "@/lib/wedding-events/resolve-hub-events";
import type {
  GuestHubGallery,
  GuestHubSeating,
  GuestSeatingInfo,
  GuestHubDayTimelineEvent,
} from "@/modules/guest/queries/guest-hub";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import {
  buildMemoriesSectionVisibilityContext,
  isMemoriesSectionVisible,
  type MemoriesSectionId,
} from "@/lib/invitation/memories-section-visibility";
import {
  applyHubSeatingTemplate,
  hubSeatingVars,
  HUB_SEATING_INTRO_DEFAULT,
  HUB_SEATING_PENDING_DEFAULT,
} from "@/lib/guest-hub/hub-seating-message";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import { cn } from "@/lib/utils";
import type { HubGuestScope } from "@/lib/guest-hub/hub-guest-scope";
import {
  shouldHideMesaCopy,
  tableTabLabelForContext,
} from "@/lib/guest-hub/hub-guest-scope";

const MemMealOrderReview = dynamic(
  () => import("./mem-meal-picker").then((m) => m.MemMealOrderReview),
  { loading: () => <HubTabLoading /> }
);

const MemHubGallery = dynamic(
  () => import("./mem-hub-gallery").then((m) => m.MemHubGallery),
  { loading: () => <HubTabLoading /> }
);

const MemHubBingo = dynamic(
  () => import("./mem-hub-bingo").then((m) => m.MemHubBingo),
  { loading: () => <HubTabLoading /> }
);

const MemPalette = dynamic(
  () => import("./memories-sections").then((m) => m.MemPalette),
  { loading: () => <HubTabLoading /> }
);

function HubTabError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
        No pudimos cargar esta sección.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full px-5 py-2 text-[13px] uppercase tracking-[0.1em]"
        style={{
          fontFamily: "var(--font-sans)",
          border: "1px solid var(--accent)",
          color: "var(--accent)",
        }}
      >
        Reintentar
      </button>
    </div>
  );
}

function HubTabLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center px-6">
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
        Cargando…
      </p>
    </div>
  );
}

function HubComingSoon({ label }: { label: string }) {
  return (
    <div className="mem-hub-venue mx-auto mt-2 max-w-sm text-center">
      <div className="mem-hub-venue__ornament" aria-hidden="true" />
      <p className="mem-hub-venue__kicker">{label}</p>
      <h2 className="mem-hub-venue__name">Próximamente</h2>
      <p className="mem-hub-table__pending mt-2">
        Esta sección se abrirá cuando comience el evento.
      </p>
    </div>
  );
}

type HubTab = "timeline" | "palette" | "menu" | "gallery" | "table" | "bingo";

type HubGroupMember = {
  id: string;
  name: string;
};

const TABS: {
  id: HubTab;
  label: string;
  Icon: typeof CalendarClock;
  center?: boolean;
}[] = [
  { id: "timeline", label: "Orden", Icon: CalendarClock },
  { id: "palette", label: "Dresscode", Icon: Palette },
  { id: "menu", label: "Menú", Icon: UtensilsCrossed },
  { id: "gallery", label: "Galería", Icon: Camera, center: true },
  { id: "table", label: "Mesa Y Grupo", Icon: Armchair },
  { id: "bingo", label: "Bingo", Icon: HubRingIcon },
];

interface Props {
  content: InvitationContent;
  eventContents?: Record<string, InvitationContent>;
  guestRsvp: GuestRsvpState;
  guestName: string;
  eventRsvps: EventGuestRsvpState[];
  familyGroup: FamilyGroupRsvp | null;
  menuCatalog: WeddingMenuCatalog;
  menuCatalogByEventId?: Record<string, WeddingMenuCatalog>;
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>;
  seating: GuestSeatingInfo;
  hubSeating: GuestHubSeating;
  hubEvents: GuestHubEventScope[];
  initialHubEventId?: string;
  galleryByEventId: Record<string, import("@/modules/guest/queries/guest-hub").GuestHubGallery>;
  luxuryPwaEnabled?: boolean;
  dayTimelineByEventId: Record<string, GuestHubDayTimelineEvent[]>;
  hubOrdenForceLive: boolean;
  hubOrdenScheduledTest: HubOrdenScheduledTestState;
  bingoByEventId: Record<string, GuestHubBingo>;
  isPartyMode?: boolean;
  hubGuestScope: HubGuestScope;
}

const HUB_TAB_SECTION: Partial<Record<HubTab, MemoriesSectionId>> = {
  palette: "palette",
  menu: "menu",
  table: "hub_seating",
};

function hubContentForEvent(
  eventId: string,
  fallback: InvitationContent,
  eventContents: Record<string, InvitationContent>
): InvitationContent {
  return eventContents[eventId] ?? fallback;
}

function isHubTabVisibleForEvent(
  tabId: HubTab,
  eventId: string,
  fallback: InvitationContent,
  eventContents: Record<string, InvitationContent>
): boolean {
  const sectionId = HUB_TAB_SECTION[tabId];
  if (!sectionId) return true;
  const eventContent = hubContentForEvent(eventId, fallback, eventContents);
  const ctx = buildMemoriesSectionVisibilityContext(eventContent);
  return isMemoriesSectionVisible(sectionId, ctx, eventContent.memories_sections);
}

function GroupAccessHeroCard({
  member,
  isCurrentUser,
  style,
}: {
  member: HubGroupMember;
  isCurrentUser: boolean;
  style?: CSSProperties;
}) {
  if (isCurrentUser) {
    return (
      <div
        className="mem-hub-table__hero mem-hub-table__hero--self"
        style={style}
      >
        <p className="mem-hub-table__hero-eyebrow">
          {member.name}
          <span className="mem-hub-table__you">Tú</span>
        </p>
        <p className="mem-hub-table__hero-name mem-hub-table__hero-name--welcome">
          ¡Ya Estás Dentro! Disfruta La Fiesta.
        </p>
      </div>
    );
  }

  return (
    <div className="mem-hub-table__hero" style={style}>
      <p className="mem-hub-table__hero-eyebrow">Nombre Para Entrar</p>
      <p className="mem-hub-table__hero-name">{member.name}</p>
      <div className="mem-hub-table__hero-meta mem-hub-table__hero-meta--stack">
        <span className="mem-hub-table__chip">bleiydavo.com/login</span>
        <Link
          href="/login"
          className="mem-hub-table__chip mem-hub-table__chip--accent mem-hub-table__chip--link"
        >
          Abrir Página De Acceso
        </Link>
      </div>
    </div>
  );
}

function buildGroupMembers(
  guestRsvp: GuestRsvpState,
  guestName: string,
  familyGroup: FamilyGroupRsvp | null
): { members: HubGroupMember[]; hasFamily: boolean; familyName?: string } {
  const hasFamily = !!(familyGroup && familyGroup.members.length > 1);
  const members: HubGroupMember[] = hasFamily
    ? familyGroup!.members.map((m) => ({ id: m.id, name: m.name }))
    : [{ id: guestRsvp.id, name: guestName }];

  return {
    members,
    hasFamily,
    familyName: hasFamily ? familyGroup!.name : undefined,
  };
}

function buildMenuEntries(
  guestRsvp: GuestRsvpState,
  familyGroup: FamilyGroupRsvp | null,
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>,
  menuCatalog: WeddingMenuCatalog,
  weddingEventId?: string
) {
  // Las filas de menú son por evento: muestra solo las del evento activo.
  const rowsForGuest = (guestId: string) => {
    const all = mealChoicesByGuestId[guestId] ?? [];
    if (!weddingEventId) return all;
    return all.filter((r) => !r.wedding_event_id || r.wedding_event_id === weddingEventId);
  };

  if (familyGroup && familyGroup.isPrimaryViewer && familyGroup.members.length > 1) {
    return familyGroup.members
      .filter((m) => m.invitationStatus === "confirmed")
      .map((m) => {
        const rows = rowsForGuest(m.id);
        const meals = initAttendeeMealsFromRows(1, rows);
        return {
          title: m.name,
          state: meals[0]!,
          catalog: menuCatalog,
        };
      });
  }

  const rows = rowsForGuest(guestRsvp.id);
  const count = Math.max(1, guestRsvp.number_of_attendees ?? 1);
  const meals = initAttendeeMealsFromRows(count, rows);

  return meals.map((meal, idx) => ({
    title: count === 1 ? "Tu pedido" : `Asistente ${idx + 1}${idx === 0 ? " (tú)" : ""}`,
    state: meal,
    catalog: menuCatalog,
  }));
}


function SeatingHeroCard({
  eyebrow,
  tableName,
  seatNumber,
  isSelf,
  pending,
  style,
}: {
  eyebrow: string;
  tableName?: string | null;
  seatNumber?: number | null;
  isSelf?: boolean;
  pending?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("mem-hub-table__hero", isSelf && "mem-hub-table__hero--self")}
      style={style}
    >
      <p className="mem-hub-table__hero-eyebrow">
        {eyebrow}
        {isSelf && <span className="mem-hub-table__you">Tú</span>}
      </p>
      {pending ? (
        <p className="mem-hub-table__hero-name mem-hub-table__hero-name--muted">Sin Asignar Aún</p>
      ) : (
        <>
          <p className="mem-hub-table__hero-name">{tableName}</p>
          {seatNumber != null && (
            <div className="mem-hub-table__hero-meta">
              <span className="mem-hub-table__chip mem-hub-table__chip--accent">
                Asiento {seatNumber}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function HubTablePanel({
  content,
  guestName,
  guestRsvp,
  familyGroup,
  hubSeating,
  hideMesaCopy,
}: {
  content: InvitationContent;
  guestName: string;
  guestRsvp: GuestRsvpState;
  familyGroup: FamilyGroupRsvp | null;
  hubSeating: GuestHubSeating;
  hideMesaCopy: boolean;
}) {
  const seating = hubSeating.self;
  const hasFamilySeating = hubSeating.members.length > 1;
  const { members, hasFamily, familyName } = buildGroupMembers(
    guestRsvp,
    guestName,
    familyGroup
  );
  const introTemplate =
    content.memories_hub_seating_intro?.trim() || HUB_SEATING_INTRO_DEFAULT;
  const pendingText =
    content.memories_hub_seating_pending?.trim() || HUB_SEATING_PENDING_DEFAULT;

  const vars = hubSeatingVars({
    guestName,
    tableName: seating?.tableName,
    tableNumber: seating?.tableNumber,
    seatNumber: seating?.seatNumber,
    familyGroupName: hubSeating.familyGroupName,
  });

  const introText = applyHubSeatingTemplate(introTemplate, vars);
  const groupOffset = hubSeating.members.length;

  return (
    <div className="mem-hub-panel mem-hub-section mem-hub-table">
      {!hideMesaCopy && <p className="mem-hub-section__kicker">Mesa Y Grupo</p>}

      {seating && !hideMesaCopy ? (
        <div className="mem-hub-table__body">
          <p className="mem-hub-table__intro">{introText}</p>

          {hasFamilySeating ? (
            <div className="mem-hub-table__family">
              <div className="mem-hub-table__family-head">
                <span className="mem-hub-table__family-line" aria-hidden />
                <p className="mem-hub-table__family-name">{hubSeating.familyGroupName}</p>
                <span className="mem-hub-table__family-line" aria-hidden />
              </div>
              <div className="mem-hub-table__heroes">
                {hubSeating.members.map((member, index) => (
                  <SeatingHeroCard
                    key={member.guestId}
                    eyebrow={member.isSelf ? "Tu lugar" : member.name}
                    tableName={member.seating?.tableName}
                    seatNumber={member.seating?.seatNumber}
                    isSelf={member.isSelf}
                    pending={!member.seating}
                    style={{ animationDelay: `${index * 0.07}s` }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <SeatingHeroCard
              eyebrow="Tu lugar"
              tableName={seating.tableName}
              seatNumber={seating.seatNumber}
              isSelf
            />
          )}

          <div className="mem-hub-table__family mem-hub-table__family--group">
            <div className="mem-hub-table__family-head">
              <span className="mem-hub-table__family-line" aria-hidden />
              <p className="mem-hub-table__family-name">
                {hasFamily ? familyName : "Acceso A La Plataforma"}
              </p>
              <span className="mem-hub-table__family-line" aria-hidden />
            </div>
            <p className="mem-hub-table__group-lede">
              Cada Persona Entra Con Su Nombre Completo. Comparte El Acceso Con Quien Corresponda.
            </p>
            <div className="mem-hub-table__heroes">
              {members.map((member, index) => (
                <GroupAccessHeroCard
                  key={member.id}
                  member={member}
                  isCurrentUser={member.id === guestRsvp.id}
                  style={{ animationDelay: `${(groupOffset + index) * 0.07}s` }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {!hideMesaCopy && <p className="mem-hub-table__pending">{pendingText}</p>}
          <div
            className={cn(
              "mem-hub-table__body",
              hideMesaCopy && "mem-hub-table__body--group-only"
            )}
          >
            <div className="mem-hub-table__family mem-hub-table__family--group">
              <div className="mem-hub-table__family-head">
                <span className="mem-hub-table__family-line" aria-hidden />
                <p className="mem-hub-table__family-name">
                  {hasFamily ? familyName : "Acceso A La Plataforma"}
                </p>
                <span className="mem-hub-table__family-line" aria-hidden />
              </div>
              <p className="mem-hub-table__group-lede">
                Cada Persona Entra Con Su Nombre Completo. Comparte El Acceso Con Quien Corresponda.
              </p>
              <div className="mem-hub-table__heroes">
                {members.map((member, index) => (
                  <GroupAccessHeroCard
                    key={member.id}
                    member={member}
                    isCurrentUser={member.id === guestRsvp.id}
                    style={{ animationDelay: `${index * 0.07}s` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}


export function MemGuestHub({
  content,
  eventContents = {},
  guestRsvp,
  guestName,
  eventRsvps,
  familyGroup,
  menuCatalog,
  menuCatalogByEventId = {},
  mealChoicesByGuestId,
  hubSeating,
  hubEvents,
  initialHubEventId = "",
  galleryByEventId: galleryByEventIdProp,
  luxuryPwaEnabled = false,
  dayTimelineByEventId,
  hubOrdenForceLive,
  hubOrdenScheduledTest,
  bingoByEventId: bingoByEventIdProp,
  isPartyMode = false,
  hubGuestScope,
}: Props) {
  const [tab, setTab] = useState<HubTab>("timeline");
  const [hubEventId, setHubEventId] = useState(
    initialHubEventId || hubEvents[0]?.weddingEventId || ""
  );
  const coupleTitle = content.couple_names?.trim() || "Tu boda";
  const showEventSwitcher = hubEvents.length > 1;

  const activeTodayId = useMemo(
    () => resolveActiveEventForToday(eventRsvps, eventContents),
    [eventRsvps, eventContents]
  );

  const activeTodayName = hubEvents.find((e) => e.weddingEventId === activeTodayId)?.eventName;

  useEffect(() => {
    if (!activeTodayId) return;
    setHubEventId(activeTodayId);
  }, [activeTodayId]);

  useEffect(() => {
    const onVisible = () => {
      const todayId = resolveActiveEventForToday(eventRsvps, eventContents);
      if (todayId) setHubEventId(todayId);
    };
    document.addEventListener("visibilitychange", onVisible);
    const midnight = window.setInterval(() => {
      const today = weddingTodayDateString();
      const stored = sessionStorage.getItem("mem-hub-last-day");
      if (stored !== today) {
        sessionStorage.setItem("mem-hub-last-day", today);
        onVisible();
      }
    }, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(midnight);
    };
  }, [eventRsvps, eventContents]);

  const visibleTabs = useMemo(
    () =>
      TABS.filter((t) =>
        isHubTabVisibleForEvent(t.id, hubEventId, content, eventContents)
      ),
    [hubEventId, content, eventContents]
  );

  const hideMesaCopy = shouldHideMesaCopy(hubGuestScope, hubEventId);
  const tableNavLabel = tableTabLabelForContext(hubGuestScope, hubEventId);

  const activeHubContent = useMemo(
    () => hubContentForEvent(hubEventId, content, eventContents),
    [hubEventId, content, eventContents]
  );

  // Mismo criterio de "en vivo" que el tab Orden (cuenta regresiva llega a 0,
  // o el admin fuerza/programa una prueba): Bingo se abre en el mismo momento.
  const { live: bingoLive } = useHubOrdenLive(
    activeHubContent,
    hubOrdenForceLive,
    hubOrdenScheduledTest
  );

  useEffect(() => {
    if (visibleTabs.some((t) => t.id === tab)) return;
    const next = visibleTabs[0]?.id ?? "timeline";
    setTab(next);
  }, [visibleTabs, tab]);

  const router = useRouter();

  useEffect(() => {
    if (isPartyMode) {
      window.dispatchEvent(new CustomEvent("party-mode"));
    }
  }, [isPartyMode]);

  // Sondeo del Party Mode. El botón de admin solo escribe en site_settings, y
  // `isPartyMode` es una prop de servidor: sin esto, un invitado con el hub
  // abierto no vería los cartones extra de bingo ni el tema de fiesta hasta
  // recargar a mano. Solo refrescamos cuando el valor cambia de verdad.
  useEffect(() => {
    let cancelled = false;

    let refreshTimer: number | undefined;

    async function check() {
      if (cancelled || document.visibilityState !== "visible") return;
      try {
        const { fetchPartyModeState } = await import(
          "@/modules/guest/actions/hub-tab-data"
        );
        const { enabled } = await fetchPartyModeState();
        if (cancelled || enabled === isPartyMode) return;

        // Estampida: los ~100 invitados detectan el cambio casi a la vez y
        // router.refresh() vuelve a ejecutar la consulta pesada del hub. Un
        // desfase aleatorio de hasta 8 s reparte esa avalancha.
        refreshTimer = window.setTimeout(
          () => { if (!cancelled) router.refresh(); },
          Math.random() * 8_000,
        );
      } catch {
        // Sin red o sesión caducada: se reintenta en el siguiente tick.
      }
    }

    const id = window.setInterval(check, 60_000);
    // Al volver a la app (pantalla desbloqueada) comprobamos de inmediato.
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [isPartyMode, router]);

  const [galleryByEventId, setGalleryByEventId] = useState(galleryByEventIdProp);
  const [bingoByEventId, setBingoByEventId] = useState(bingoByEventIdProp);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [bingoLoading, setBingoLoading] = useState(false);
  // Sin esto, cualquier fallo del server action (red caída, evento no
  // permitido) dejaba la pestaña con el "Cargando…" puesto para siempre.
  const [galleryError, setGalleryError] = useState(false);
  const [bingoError, setBingoError] = useState(false);

  // El servidor manda estos mapas vacíos (las pestañas se cargan bajo demanda),
  // y en cada render de servidor llegan como un objeto nuevo. Reemplazar el
  // estado borraba lo ya cargado en cuanto hubiera un router.refresh(), así que
  // fusionamos: lo que traiga el servidor gana, lo demás se conserva.
  useEffect(() => {
    setGalleryByEventId((prev) =>
      Object.keys(galleryByEventIdProp).length === 0
        ? prev
        : { ...prev, ...galleryByEventIdProp },
    );
    setBingoByEventId((prev) =>
      Object.keys(bingoByEventIdProp).length === 0
        ? prev
        : { ...prev, ...bingoByEventIdProp },
    );
  }, [galleryByEventIdProp, bingoByEventIdProp]);

  useEffect(() => {
    if (tab !== "gallery" || galleryByEventId[hubEventId] || galleryLoading || galleryError) return;
    const eventName = hubEvents.find((e) => e.weddingEventId === hubEventId)?.eventName ?? "";
    setGalleryLoading(true);
    void import("@/modules/guest/actions/hub-tab-data")
      .then((m) => m.fetchHubGalleryTab(hubEventId, eventName))
      .then((gallery) => {
        setGalleryByEventId((prev) => ({ ...prev, [hubEventId]: gallery }));
      })
      .catch(() => setGalleryError(true))
      .finally(() => setGalleryLoading(false));
  }, [tab, hubEventId, galleryByEventId, galleryLoading, galleryError, hubEvents]);

  useEffect(() => {
    if (tab !== "bingo" || bingoByEventId[hubEventId] || bingoLoading || bingoError) return;
    setBingoLoading(true);
    void import("@/modules/guest/actions/hub-tab-data")
      .then((m) => m.fetchHubBingoTab(hubEventId))
      .then((bingo) => {
        setBingoByEventId((prev) => ({ ...prev, [hubEventId]: bingo }));
      })
      .catch(() => setBingoError(true))
      .finally(() => setBingoLoading(false));
  }, [tab, hubEventId, bingoByEventId, bingoLoading, bingoError]);

  // Cambiar de evento reintenta desde cero.
  useEffect(() => {
    setGalleryError(false);
    setBingoError(false);
  }, [hubEventId]);

  // Precarga en reposo: la galería es la pestaña central y la que más pesa
  // (chunk + server action + fotos). Adelantarla mientras el invitado mira el
  // timeline hace que al tocar "Galería" ya esté todo en memoria.
  useEffect(() => {
    if (tab === "gallery" || galleryByEventId[hubEventId] || galleryLoading || galleryError) return;
    const eventName = hubEvents.find((e) => e.weddingEventId === hubEventId)?.eventName ?? "";
    let cancelled = false;

    const prefetch = () => {
      if (cancelled) return;
      void import("@/modules/guest/actions/hub-tab-data")
        .then((m) => m.fetchHubGalleryTab(hubEventId, eventName))
        .then((gallery) => {
          if (cancelled) return;
          setGalleryByEventId((prev) =>
            prev[hubEventId] ? prev : { ...prev, [hubEventId]: gallery },
          );
        })
        // Un fallo al precargar no debe pintar el error: la carga real al
        // abrir la pestaña volverá a intentarlo y ahí sí se informa.
        .catch(() => {});
    };

    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;
    const handle = ric
      ? ric(prefetch, { timeout: 2500 })
      : window.setTimeout(prefetch, 1200);

    return () => {
      cancelled = true;
      const cic = (window as unknown as {
        cancelIdleCallback?: (h: number) => void;
      }).cancelIdleCallback;
      if (ric && cic) cic(handle);
      else window.clearTimeout(handle);
    };
  }, [tab, hubEventId, galleryByEventId, galleryLoading, galleryError, hubEvents]);

  const activeGallery = galleryByEventId[hubEventId];
  const activeBingo = bingoByEventId[hubEventId];

  const activeMenuCatalog = menuCatalogByEventId[hubEventId] ?? menuCatalog;
  const menuEntries = buildMenuEntries(
    guestRsvp,
    familyGroup,
    mealChoicesByGuestId,
    activeMenuCatalog,
    hubEventId || undefined
  );

  return (
    <div
      className="mem-anim mem-hub mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col sm:max-w-[600px] lg:max-w-[760px]"
      data-party-mode={isPartyMode ? "true" : undefined}
    >
      {isPartyMode && <MemPartyBurst />}

      <header className="mem-hub-header px-5 pt-8 pb-4 text-center">
        {activeTodayName && (
          <p
            className="mb-2 text-[12px] tracking-[0.2em] uppercase"
            style={{ fontFamily: "var(--font-body)", color: "var(--accent)" }}
          >
            Hoy: {activeTodayName}
          </p>
        )}
        <p
          className="text-[14px] tracking-[0.22em] uppercase"
          style={{ fontFamily: "var(--font-body)", color: "var(--text-muted)" }}
        >
          Boda De
        </p>
        <h1
          className="mt-1 text-[clamp(2rem,7vw,2.8rem)] italic"
          style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}
        >
          {coupleTitle}
        </h1>
      </header>

      <main className="mem-hub-main flex-1 overflow-y-auto">
        {hubGuestScope.partyRsvpPending && (
          <MemHubPartyRsvpPrompt
            hubGuestScope={hubGuestScope}
            eventRsvps={eventRsvps}
            guestRsvp={guestRsvp}
          />
        )}

        {hubGuestScope.civilRsvpPending && (
          <MemHubCivilRsvpPrompt
            hubGuestScope={hubGuestScope}
            eventRsvps={eventRsvps}
            eventContents={eventContents}
            guestRsvp={guestRsvp}
            familyGroup={familyGroup}
            menuCatalog={menuCatalog}
            mealChoicesByGuestId={mealChoicesByGuestId}
          />
        )}

        {showEventSwitcher && (
          <MemHubEventSwitcher
            events={hubEvents}
            activeEventId={hubEventId}
            onChange={setHubEventId}
            className="px-4 pt-2"
          />
        )}

        {tab === "timeline" && (
          <div className="mem-hub-panel mem-hub-section">
            <MemHubOrdenPanel
              content={activeHubContent}
              dayTimeline={dayTimelineByEventId[hubEventId] ?? []}
              hubOrdenForceLive={hubOrdenForceLive}
              hubOrdenScheduledTest={hubOrdenScheduledTest}
            />
          </div>
        )}

        {tab === "palette" && (
          <div className="mem-hub-panel mem-hub-section">
            <MemPalette
              content={activeHubContent}
              className="w-full px-2 pt-2 pb-4 text-center"
            />
          </div>
        )}

        {tab === "menu" && (
          <div className="mem-hub-panel px-4 py-8">
            {menuEntries.length > 0 ? (
              <MemMealOrderReview
                reviewTitle="Tu menú"
                reviewSubtitle={
                  familyGroup && familyGroup.isPrimaryViewer && familyGroup.members.length > 1
                    ? familyGroup.name
                    : undefined
                }
                entries={menuEntries}
                showPersonHeaders={
                  !!(familyGroup && familyGroup.isPrimaryViewer && familyGroup.members.length > 1)
                }
              />
            ) : (
              <p className="text-center text-sm" style={{ color: "var(--text-muted)" }}>
                No Hay Selección De Menú Registrada.
              </p>
            )}
          </div>
        )}

        {tab === "gallery" && (
          galleryError && !activeGallery ? (
            <HubTabError onRetry={() => setGalleryError(false)} />
          ) : galleryLoading && !activeGallery ? (
            <HubTabLoading />
          ) : activeGallery ? (
            <MemHubGallery
              /* Sin key, cambiar de pestaña Civil↔Religiosa reutilizaba la
                 instancia y el estado seguía mostrando las fotos del evento
                 anterior (images/privateImages se inicializan desde props). */
              key={hubEventId}
              weddingEventId={hubEventId}
              initialImages={activeGallery.images}
              initialPrivateImages={activeGallery.privateImages}
              inviteType={activeGallery.inviteType}
              uploaderName={activeGallery.uploaderName}
              accentColor="#8b7355"
              title={activeGallery.title}
              enabled={activeGallery.enabled}
            />
          ) : (
            <HubTabLoading />
          )
        )}

        {tab === "table" && (
          <HubTablePanel
            content={activeHubContent}
            guestName={guestName}
            guestRsvp={guestRsvp}
            familyGroup={familyGroup}
            hubSeating={hubSeating}
            hideMesaCopy={hideMesaCopy}
          />
        )}

        {tab === "bingo" && (
          !bingoLive ? (
            <div className="mem-hub-panel mem-hub-section">
              <HubComingSoon label="Bingo" />
            </div>
          ) : bingoError && !activeBingo ? (
            <HubTabError onRetry={() => setBingoError(false)} />
          ) : bingoLoading && !activeBingo ? (
            <HubTabLoading />
          ) : activeBingo ? (
            <MemHubBingo
              key={hubEventId}
              bingo={activeBingo}
              guestId={guestRsvp.id}
              guestName={guestName}
              uploaderName={activeGallery?.uploaderName ?? guestName}
              weddingEventId={hubEventId}
              inviteType={activeGallery?.inviteType ?? "a"}
              isPartyMode={isPartyMode}
            />
          ) : (
            <HubTabLoading />
          )
        )}
      </main>

      {tab === "timeline" ? (
        <MemHubFooter coupleTitle={coupleTitle} luxuryPwaEnabled={luxuryPwaEnabled} />
      ) : null}

      <nav className="mem-hub-nav" aria-label="Navegación Del Invitado">
        {visibleTabs.map(({ id, label, Icon, center }) => {
          const active = tab === id;
          const displayLabel = id === "table" ? tableNavLabel : label;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "mem-hub-nav__item",
                center && "mem-hub-nav__item--center",
                active && "mem-hub-nav__item--active"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={cn("h-5 w-5", center && !active && "h-[1.35rem] w-[1.35rem]")} aria-hidden />
              <span>{displayLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
