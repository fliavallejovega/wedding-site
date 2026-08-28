import { NextResponse } from "next/server";
import { activateHubOrdenIfDue } from "@/lib/guest-hub/hub-orden-live";

/**
 * Cron: respaldo para activar el orden del día en el hub cuando llega la hora de la boda.
 *
 * - Vercel Hobby solo permite 1 ejecución/día; el handler ignora días que no sean la boda.
 * - La activación en tiempo real la hace el contador en el cliente al llegar a cero.
 * - `?force=1` + CRON_SECRET activa de inmediato (pruebas).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";

  try {
    const result = await activateHubOrdenIfDue(force);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
