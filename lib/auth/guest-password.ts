import { adminClient } from "@/lib/supabase/admin";

/** Contraseña legible: primer nombre en minúsculas + año (p. ej. claudia2026). */
export function generateGuestPassword(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const normalized = first
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return `${normalized || "invitado"}2026`;
}

/** Password for email/WhatsApp delivery. Reuses session password or rotates a new one server-side. */
export async function resolveGuestPasswordForDelivery(
  guestId: string,
  providedPassword?: string
): Promise<{ password: string; rotated: boolean } | { error: string }> {
  if (providedPassword?.trim()) {
    return { password: providedPassword, rotated: false };
  }

  const { data: guest, error: guestErr } = await adminClient
    .from("guests")
    .select("id, name, profile_id, approval_status, username")
    .eq("id", guestId)
    .single();

  if (guestErr || !guest) return { error: "Invitado no encontrado." };
  if (guest.approval_status !== "approved") {
    return { error: "El invitado no está aprobado." };
  }
  if (!guest.profile_id) {
    return {
      error:
        "El invitado está aprobado pero no tiene cuenta de acceso. Usa «Cambiar contraseña» o vuelve a aprobar.",
    };
  }

  const { data: profileRow } = await adminClient
    .from("profiles")
    .select("user_id")
    .eq("id", guest.profile_id)
    .single();

  if (!profileRow) return { error: "Perfil de acceso no encontrado." };

  const password = generateGuestPassword(guest.name);
  const { error: pwErr } = await adminClient.auth.admin.updateUserById(
    profileRow.user_id,
    { password }
  );

  if (pwErr) return { error: pwErr.message };

  return { password, rotated: true };
}
