/**
 * Valida el header `Authorization: Bearer <CRON_SECRET>` de Vercel Cron.
 * Si `CRON_SECRET` no está definido, no bloquea (útil en dev local).
 */
export function authorizeCronRequest(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;

  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
