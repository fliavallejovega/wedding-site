"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/site-url";

const emailSchema = z.object({
  email: z.string().email(),
});

const passwordSchema = z.object({
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  confirm: z.string().min(8),
});

export type ResetActionResult = { error: string } | { success: true };

/**
 * Step 1 — Request a password reset email.
 * Always returns success to avoid revealing whether the email exists.
 */
export async function requestPasswordResetAction(
  formData: FormData
): Promise<ResetActionResult> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: "Ingresa un correo válido." };
  }

  const siteUrl = getSiteUrl();

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/callback?next=/update-password`,
  });

  return { success: true };
}

/**
 * Step 2 — Set a new password after the callback has established a session.
 */
export async function updatePasswordAction(
  formData: FormData
): Promise<ResetActionResult> {
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  if (parsed.data.password !== parsed.data.confirm) {
    return { error: "Las contraseñas no coinciden." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: "No se pudo actualizar la contraseña. El enlace puede haber expirado." };
  }

  redirect("/login");
}
