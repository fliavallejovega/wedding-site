import type { UserRole } from "@/types/database";

/** Coerce DB/profile values to a known app role (defaults to viewer). */
export function normalizeUserRole(role: string | null | undefined): UserRole {
  return role === "admin" ? "admin" : "viewer";
}

/** Viewer-safe post-login destinations for guest name login. */
const VIEWER_LOGIN_DESTINATIONS = ["/invite", "/invite/rsvp", "/gallery"] as const;

export function resolveGuestLoginRedirect(redirectTo: string | null | undefined): string {
  const raw = (redirectTo ?? "").trim();
  if (!raw) return "/invite";

  const pathname = raw.split("?")[0] ?? "";
  const allowed = VIEWER_LOGIN_DESTINATIONS.some(
    (dest) => pathname === dest || pathname.startsWith(`${dest}/`)
  );

  return allowed ? pathname : "/invite";
}

/** Admin post-login destinations (incluye rutas legacy /cms → /admin). */
export function resolveAdminLoginRedirect(
  redirectTo: string | null | undefined,
  role: UserRole
): string {
  if (role !== "admin") return "/invite";

  const raw = (redirectTo ?? "").trim();
  if (!raw) return "/admin";

  const normalized = raw.startsWith("/cms")
    ? raw.replace(/^\/cms(?=\/|$)/, "/admin")
    : raw;
  const pathname = normalized.split("?")[0] ?? "";

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return normalized.startsWith("/") ? normalized : "/admin";
  }

  return "/admin";
}
