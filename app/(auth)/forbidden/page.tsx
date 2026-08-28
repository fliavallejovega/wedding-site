import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth/session";

export const metadata = { title: "Acceso denegado" };

export default async function ForbiddenPage() {
  const userProfile = await getCurrentUserProfile();

  // Invitados que llegan aquí por error (p. ej. /admin) vuelven a su invitación.
  if (userProfile?.role === "viewer") {
    redirect("/invite");
  }

  const backHref = !userProfile
    ? "/login"
    : userProfile.role === "admin"
      ? "/admin"
      : "/invite";

  const backLabel = !userProfile
    ? "Iniciar sesión"
    : userProfile.role === "admin"
      ? "Ir al panel"
      : "Ir a mi invitación";

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div className="text-center max-w-sm">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-neutral-100 mb-6">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-6 h-6 text-neutral-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m0 3.75h.008v.008H12v-.008zm-6.938 4.5A9 9 0 1118.938 6.938 9 9 0 015.062 18.44z"
            />
          </svg>
        </div>

        <h1 className="text-xl font-semibold text-neutral-900 mb-2">
          Acceso denegado
        </h1>
        <p className="text-sm text-neutral-500 mb-8">
          No tienes permiso para ver esta página. Si eres invitado, entra con tu nombre en el
          login y abre tu invitación.
        </p>

        <Link
          href={backHref}
          className="inline-flex items-center justify-center rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          {backLabel}
        </Link>
      </div>
    </main>
  );
}
