import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { normalizeUserRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database";

// ─── Route classification ─────────────────────────────────────────────────────

/** Accessible without auth — PWA offline shell and service worker assets. */
const PWA_PUBLIC_ROUTES = ["/~offline"];

/** Always accessible — no session required. */
const PUBLIC_ROUTES = [
  "/login",
  "/forbidden",
  "/auth/callback",
  "/update-password",
  "/forgot-password",
  ...PWA_PUBLIC_ROUTES,
];

/** Accessible to unauthenticated users; page itself enforces settings-based logic. */
const CONDITIONALLY_PUBLIC_ROUTES = ["/gallery"];

/** Requires admin role. */
const ADMIN_ROUTES = ["/admin"];

/** Role enforced in RSC layout — skip edge profile query. */
function isViewerAuthRoute(pathname: string) {
  return (
    pathname === "/invite" ||
    pathname.startsWith("/invite/") ||
    pathname === "/gallery" ||
    pathname.startsWith("/gallery/")
  );
}

function matchesAny(pathname: string, routes: string[]) {
  return routes.some((r) => pathname === r || pathname.startsWith(r + "/"));
}

// ─── Proxy (auth + redirects at the network edge) ───────────────────────────

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Pass Next.js internals, static assets, and the service worker (paths with ".")
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname === "/sw.js" ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Always public — no session check needed
  if (matchesAny(pathname, PUBLIC_ROUTES)) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ── Unauthenticated ─────────────────────────────────────────────────────────

  if (!user) {
    // /gallery and / are accessible without auth
    if (pathname === "/" || matchesAny(pathname, CONDITIONALLY_PUBLIC_ROUTES)) return response;

    const loginPath = "/login";
    const redirectTarget = pathname + (request.nextUrl.search || "");

    // Hub invitado: rewrite (sin redirect HTTP) para mejor LCP en móvil/PWA
    if (pathname === "/invite" || pathname.startsWith("/invite/")) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = loginPath;
      rewriteUrl.searchParams.set("redirectTo", redirectTarget);
      return NextResponse.rewrite(rewriteUrl);
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = loginPath;
    loginUrl.searchParams.set("redirectTo", redirectTarget);
    return NextResponse.redirect(loginUrl);
  }

  // Viewer routes: layout runs requireViewerOrAdmin — skip extra profile round-trip
  if (isViewerAuthRoute(pathname)) {
    return response;
  }

  // ── Authenticated — fetch role from profiles (admin / login / root only) ──

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .single();

  const role = normalizeUserRole(profile?.role) as UserRole;

  // Redirect away from login if already authenticated
  if (pathname === "/login") {
    const dest = request.nextUrl.clone();
    dest.pathname = role === "admin" ? "/admin" : "/invite";
    return NextResponse.redirect(dest);
  }

  // Redirect root based on role
  if (pathname === "/") {
    const dest = request.nextUrl.clone();
    dest.pathname = role === "admin" ? "/admin" : "/invite";
    return NextResponse.redirect(dest);
  }

  // Admin-only routes: viewers get /forbidden
  if (matchesAny(pathname, ADMIN_ROUTES) && role !== "admin") {
    const forbidden = request.nextUrl.clone();
    forbidden.pathname = "/forbidden";
    return NextResponse.redirect(forbidden);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
