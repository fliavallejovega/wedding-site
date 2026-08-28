"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/modules/auth/actions/login";
import { WeddingNavSections } from "@/modules/wedding/components/wedding-nav-sections";
import {
  isBodasAccordionRoute,
  isOperacionesRoute,
  isLinkActive,
  OPS_NAV_ITEMS,
} from "@/modules/wedding/components/wedding-nav-config";
import type { WeddingEvent } from "@/lib/wedding-events/types";
import {
  LayoutDashboard,
  Users,
  FileText,
  Image,
  GalleryHorizontal,
  Settings,
  LogOut,
  Eye,
  MessageCircle,
  MessageSquareQuote,
  LayoutGrid,
  Diamond,
  Menu,
  X,
  ChevronDown,
  Briefcase,
  ClipboardCheck,
  type LucideIcon,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  activePrefix?: string;
  excludePrefix?: string;
};

const MAIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/guests",
    label: "Invitados",
    icon: Users,
    activePrefix: "/admin/guests",
    excludePrefix: "/admin/guests/event",
  },
  { href: "/admin/rsvp", label: "RSVP", icon: ClipboardCheck },
  { href: "/admin/mensajes", label: "Mensajes", icon: MessageSquareQuote },
  { href: "/admin/seating", label: "Mesas", icon: LayoutGrid },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { href: "/admin/content", label: "Contenido", icon: FileText },
  {
    href: "/admin/invitations/preview/invitation_type_a",
    label: "Preview",
    icon: Eye,
    activePrefix: "/admin/invitations/preview",
  },
  { href: "/admin/media", label: "Media", icon: Image },
  { href: "/admin/gallery", label: "Galería", icon: GalleryHorizontal },
  { href: "/admin/settings", label: "Ajustes", icon: Settings },
];

function isMainNavActive(item: NavItem, pathname: string) {
  if (item.excludePrefix && pathname.startsWith(item.excludePrefix)) return false;
  if (item.exact) return pathname === item.href;
  return pathname.startsWith(item.activePrefix ?? item.href);
}

function getCurrentPageLabel(
  pathname: string,
  bodasOpen: boolean,
  operacionesOpen: boolean
): string {
  const main = MAIN_NAV_ITEMS.find((item) => isMainNavActive(item, pathname));
  if (main) return main.label;
  const op = OPS_NAV_ITEMS.find((item) => isLinkActive(item.href, pathname));
  if (op) return op.label;
  if (isOperacionesRoute(pathname) || operacionesOpen) return "Operaciones";
  if (isBodasAccordionRoute(pathname) || bodasOpen) return "Bodas";
  return "CMS";
}

type AdminSidebarProps = {
  events: WeddingEvent[];
  multiEventEnabled: boolean;
  schemaReady: boolean;
};

function AdminSignOutButton({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <form action={logoutAction} className={className}>
      <button
        type="submit"
        onClick={onNavigate}
        className="flex w-full min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-700"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        Cerrar sesión
      </button>
    </form>
  );
}

function AdminNavTree({
  pathname,
  events,
  multiEventEnabled,
  schemaReady,
  operacionesExpanded,
  onToggleOperaciones,
  bodasExpanded,
  onToggleBodas,
  onNavigate,
  mobileLegacyActive,
}: {
  pathname: string;
  events: WeddingEvent[];
  multiEventEnabled: boolean;
  schemaReady: boolean;
  operacionesExpanded: boolean;
  onToggleOperaciones: () => void;
  bodasExpanded: boolean;
  onToggleBodas: () => void;
  onNavigate?: () => void;
  mobileLegacyActive?: boolean;
}) {
  const operacionesActive = isOperacionesRoute(pathname);
  const bodasActive = isBodasAccordionRoute(pathname);

  const nestedLinkClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg py-1.5 pl-9 pr-3 text-[13px] transition-colors",
      active
        ? mobileLegacyActive
          ? "bg-neutral-900 text-white"
          : "bg-neutral-100 font-medium text-neutral-900"
        : "text-neutral-600 hover:bg-neutral-50"
    );

  return (
    <>
      {MAIN_NAV_ITEMS.map((item) => {
        const { href, label, icon: Icon } = item;
        const active = isMainNavActive(item, pathname);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? mobileLegacyActive
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-900"
                : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        );
      })}

      <div className="pt-1">
        <button
          type="button"
          onClick={onToggleOperaciones}
          aria-expanded={operacionesExpanded}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            operacionesActive
              ? mobileLegacyActive
                ? "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-900"
              : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700"
          )}
        >
          <Briefcase className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Operaciones</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 transition-transform duration-200",
              operacionesExpanded ? "rotate-180" : "rotate-0"
            )}
          />
        </button>

        {operacionesExpanded && (
          <div className="mt-1 space-y-0.5">
            {OPS_NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                className={nestedLinkClass(isLinkActive(href, pathname))}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={onToggleBodas}
          aria-expanded={bodasExpanded}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            bodasActive
              ? mobileLegacyActive
                ? "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-900"
              : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700"
          )}
        >
          <Diamond className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Bodas</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 transition-transform duration-200",
              bodasExpanded ? "rotate-180" : "rotate-0"
            )}
          />
        </button>

        {mobileLegacyActive ? (
          <div className="mt-1 border-t border-neutral-100 pt-2">
            <AdminSignOutButton onNavigate={onNavigate} />
          </div>
        ) : null}

        {bodasExpanded && (
          <div className="mt-1">
            <WeddingNavSections
              events={events}
              multiEventEnabled={multiEventEnabled}
              schemaReady={schemaReady}
              pathname={pathname}
              onNavigate={onNavigate}
              mobileLegacyActive={mobileLegacyActive}
            />
          </div>
        )}
      </div>
    </>
  );
}

export function AdminSidebar({ events, multiEventEnabled, schemaReady }: AdminSidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [operacionesExpanded, setOperacionesExpanded] = useState(() => isOperacionesRoute(pathname));
  const [bodasExpanded, setBodasExpanded] = useState(() => isBodasAccordionRoute(pathname));

  useEffect(() => {
    if (isOperacionesRoute(pathname)) setOperacionesExpanded(true);
    if (isBodasAccordionRoute(pathname)) setBodasExpanded(true);
  }, [pathname]);

  const currentLabel = getCurrentPageLabel(pathname, bodasExpanded, operacionesExpanded);
  const CurrentIcon =
    MAIN_NAV_ITEMS.find((item) => isMainNavActive(item, pathname))?.icon ??
    OPS_NAV_ITEMS.find((item) => isLinkActive(item.href, pathname))?.icon ??
    (isBodasAccordionRoute(pathname) ? Diamond : isOperacionesRoute(pathname) ? Briefcase : LayoutDashboard);

  const closeDrawer = () => setOpen(false);

  return (
    <>
      <aside className="hidden min-h-screen w-60 shrink-0 flex-col border-r border-neutral-200 bg-white py-6 lg:flex">
        <div className="mb-6 px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Blei & Davo" className="h-10 w-auto" />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          <AdminNavTree
            pathname={pathname}
            events={events}
            multiEventEnabled={multiEventEnabled}
            schemaReady={schemaReady}
            operacionesExpanded={operacionesExpanded}
            onToggleOperaciones={() => setOperacionesExpanded((v) => !v)}
            bodasExpanded={bodasExpanded}
            onToggleBodas={() => setBodasExpanded((v) => !v)}
          />
        </nav>

        <div className="mt-4 px-3">
          <AdminSignOutButton />
        </div>
      </aside>

      <div className="fixed top-0 right-0 left-0 z-10 flex h-12 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-3 lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="rounded-md p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100"
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <CurrentIcon className="h-4 w-4 shrink-0 text-neutral-500" />
          <span className="truncate text-sm font-semibold text-neutral-800">{currentLabel}</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Blei & Davo" className="h-6 w-auto shrink-0" />
      </div>

      <div
        className={cn(
          "fixed inset-0 z-20 bg-black/40 transition-opacity duration-200 lg:hidden",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <div
        className={cn(
          "fixed top-0 left-0 z-30 flex h-full w-64 flex-col bg-white shadow-2xl transition-transform duration-200 ease-out lg:hidden",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Blei & Davo" className="h-8 w-auto" />
          <button
            onClick={closeDrawer}
            className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-2 pb-6">
          <AdminNavTree
            pathname={pathname}
            events={events}
            multiEventEnabled={multiEventEnabled}
            schemaReady={schemaReady}
            operacionesExpanded={operacionesExpanded}
            onToggleOperaciones={() => setOperacionesExpanded((v) => !v)}
            bodasExpanded={bodasExpanded}
            onToggleBodas={() => setBodasExpanded((v) => !v)}
            onNavigate={closeDrawer}
            mobileLegacyActive
          />
        </nav>
      </div>
    </>
  );
}
