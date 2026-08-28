"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizeUserRole } from "@/lib/auth/roles";

/** Cierra la sesión de Supabase y redirige según el rol (invitado → inicio, admin → login). */
export async function signOutAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let redirectTo = "/";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (normalizeUserRole(profile?.role) === "admin") {
      redirectTo = "/login";
    }
  }

  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect(redirectTo);
}
