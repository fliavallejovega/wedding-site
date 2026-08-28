import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  DollarSign,
  ShoppingCart,
  Clock,
  CheckSquare,
  Users,
  CreditCard,
  FileText,
  StickyNote,
  Settings,
} from "lucide-react";

export const EVENT_SUB_LINKS = [
  { suffix: "dashboard", label: "Dashboard" },
  { suffix: "timeline", label: "Timeline" },
  { suffix: "day-control", label: "Día D" },
  { suffix: "guests", label: "Invitados", guestsRoute: true as const },
  { suffix: "comunicaciones", label: "Comunicaciones" },
  { suffix: "rsvp", label: "RSVP" },
  { suffix: "seating", label: "Seating" },
  { suffix: "gallery", label: "Galería" },
  { suffix: "bingo", label: "Bingo" },
] as const;

export const OPS_NAV_ITEMS = [
  { href: "/admin/wedding/budget", label: "Presupuesto", icon: DollarSign },
  { href: "/admin/wedding/payments", label: "Pagos", icon: CreditCard },
  { href: "/admin/wedding/vendors", label: "Proveedores", icon: Users },
  { href: "/admin/wedding/purchases", label: "Compras", icon: ShoppingCart },
  { href: "/admin/wedding/tasks", label: "Tareas", icon: CheckSquare },
  { href: "/admin/wedding/documents", label: "Documentos", icon: FileText },
  { href: "/admin/wedding/notes", label: "Notas", icon: StickyNote },
  { href: "/admin/wedding/settings", label: "Ajustes boda", icon: Settings },
] as const;

export const OPS_LINKS = OPS_NAV_ITEMS.map(({ href, label }) => ({ href, label }));

export const LEGACY_BODAS_NAV: {
  href: string;
  label: string;
  icon: LucideIcon;
}[] = [
  { href: "/admin/wedding/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/wedding/timeline", label: "Timeline", icon: Clock },
  { href: "/admin/wedding/day-control", label: "Día D", icon: Clock },
];

/** @deprecated Usar LEGACY_BODAS_NAV + OPS_NAV_ITEMS */
export const LEGACY_WEDDING_NAV: {
  href: string;
  label: string;
  icon: LucideIcon;
}[] = [...LEGACY_BODAS_NAV, ...OPS_NAV_ITEMS];

export function eventHref(eventSlug: string, suffix: string, guestsRoute?: boolean) {
  if (guestsRoute) return `/admin/guests/event/${eventSlug}`;
  return `/admin/wedding/${eventSlug}/${suffix}`;
}

export function isBodaRoute(pathname: string) {
  return pathname.startsWith("/admin/wedding") || pathname.startsWith("/admin/guests/event/");
}

export function isOperacionesRoute(pathname: string) {
  return OPS_NAV_ITEMS.some((l) => isLinkActive(l.href, pathname));
}

export function isBodasAccordionRoute(pathname: string) {
  return isBodaRoute(pathname) && !isOperacionesRoute(pathname);
}

export function isLegacyWeddingActive(href: string, pathname: string) {
  return href === "/admin/wedding/dashboard"
    ? pathname === href
    : pathname === href || pathname.startsWith(href + "/");
}

export function isLinkActive(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(href + "/");
}
