"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { WeddingEvent } from "@/lib/wedding-events/types";
import { MULTI_EVENT_MIGRATION_HINT } from "@/lib/wedding-events/schema";
import {
  EVENT_SUB_LINKS,
  LEGACY_BODAS_NAV,
  eventHref,
  isLegacyWeddingActive,
  isLinkActive,
} from "@/modules/wedding/components/wedding-nav-config";

type WeddingNavSectionsProps = {
  events: WeddingEvent[];
  multiEventEnabled: boolean;
  schemaReady: boolean;
  pathname: string;
  onNavigate?: () => void;
  /** mobile drawer uses darker active state for top-level legacy links */
  mobileLegacyActive?: boolean;
};

export function WeddingNavSections({
  events,
  multiEventEnabled,
  schemaReady,
  pathname,
  onNavigate,
  mobileLegacyActive = false,
}: WeddingNavSectionsProps) {
  const activeEvents = events.filter((e) => e.is_active);

  const subLinkClass = (active: boolean) =>
    cn(
      "block rounded-lg py-1.5 pl-9 pr-3 text-[13px] transition-colors",
      active
        ? "bg-neutral-100 font-medium text-neutral-900"
        : "text-neutral-600 hover:bg-neutral-50"
    );

  const generalActive = pathname === "/admin/wedding/dashboard";

  return (
    <div className="space-y-3 pb-1">
      {multiEventEnabled ? (
        <>
          <Link
            href="/admin/wedding/dashboard"
            onClick={onNavigate}
            className={subLinkClass(generalActive)}
          >
            Dashboard General
          </Link>

          {activeEvents.map((ev) => (
            <div key={ev.id} className="space-y-0.5">
              <p className="px-3 pt-1 text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                {ev.name}
              </p>
              {EVENT_SUB_LINKS.map((link) => {
                const href = eventHref(
                  ev.slug,
                  link.suffix,
                  "guestsRoute" in link ? link.guestsRoute : undefined
                );
                const active = isLinkActive(href, pathname);
                return (
                  <Link key={href} href={href} onClick={onNavigate} className={subLinkClass(active)}>
                    {link.label}
                  </Link>
                );
              })}
            </div>
          ))}

          <Link
            href="/admin/wedding/events"
            onClick={onNavigate}
            className={cn(
              subLinkClass(pathname.startsWith("/admin/wedding/events")),
              "mt-2 border-t border-neutral-100 pt-3"
            )}
          >
            Eventos
          </Link>
        </>
      ) : (
        <div className="space-y-0.5">
          {LEGACY_BODAS_NAV.map(({ href, label, icon: Icon }) => {
            const active = isLegacyWeddingActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg py-2 pl-6 pr-3 text-[13px] font-medium transition-colors",
                  active
                    ? mobileLegacyActive
                      ? "bg-neutral-900 text-white"
                      : "bg-neutral-100 text-neutral-900"
                    : "text-neutral-600 hover:bg-neutral-50"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </Link>
            );
          })}
        </div>
      )}

      {!schemaReady && (
        <p className="mx-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {MULTI_EVENT_MIGRATION_HINT}{" "}
          <Link href="/admin/wedding/events" className="font-medium underline" onClick={onNavigate}>
            Eventos
          </Link>
        </p>
      )}
      {!multiEventEnabled && schemaReady && (
        <p className="mx-1 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Multi-evento desactivado. Activa{" "}
          <code className="text-[10px]">MULTI_EVENT_WEDDING_ENABLED</code> tras reporte verde.
        </p>
      )}
    </div>
  );
}
