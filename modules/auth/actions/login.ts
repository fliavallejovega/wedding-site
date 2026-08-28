"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { signInGuestByExactName } from "@/lib/auth/guest-name-login";
import {
  normalizeUserRole,
  resolveAdminLoginRedirect,
  resolveGuestLoginRedirect,
} from "@/lib/auth/roles";
import { signOutAction } from "@/modules/auth/actions/sign-out";

const guestLoginSchema = z.object({
  loginMode: z.literal("guest"),
  name: z.string().min(3).max(120),
});

const adminLoginSchema = z.object({
  loginMode: z.literal("admin"),
  email: z.string().min(3),
  password: z.string().min(6),
});

const ADMIN_ERROR = "Correo o contraseña incorrectos.";

export type LoginActionResult = { error: string } | { redirectTo: string };

async function resolveAdminRedirectPath(
  supabase: Awaited<ReturnType<typeof createClient>>,
  redirectTo: string
): Promise<LoginActionResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: ADMIN_ERROR };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .single();

  const role = normalizeUserRole(profile?.role);
  return { redirectTo: resolveAdminLoginRedirect(redirectTo, role) };
}

export async function loginAction(formData: FormData): Promise<LoginActionResult> {
  const loginMode = formData.get("loginMode") === "admin" ? "admin" : "guest";
  const redirectTo = String(formData.get("redirectTo") ?? "");
  const supabase = await createClient();

  if (loginMode === "guest") {
    const parsed = guestLoginSchema.safeParse({
      loginMode: "guest",
      name: formData.get("name"),
    });

    if (!parsed.success) {
      return {
        error: "No encontramos tu invitación. Revisa que el nombre sea el de tu invitación.",
      };
    }

    const result = await signInGuestByExactName(parsed.data.name, supabase);
    if ("error" in result) return { error: result.error };

    revalidatePath("/", "layout");
    return { redirectTo: resolveGuestLoginRedirect(redirectTo) };
  }

  const parsed = adminLoginSchema.safeParse({
    loginMode: "admin",
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: ADMIN_ERROR };
  }

  const { email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  const { error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) return { error: ADMIN_ERROR };

  revalidatePath("/", "layout");
  return resolveAdminRedirectPath(supabase, redirectTo);
}

export async function logoutAction() {
  await signOutAction();
}
