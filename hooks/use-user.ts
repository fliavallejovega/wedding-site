"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AuthUser } from "@/types";

/**
 * Client-side hook to read the current authenticated user + their profile/guest data.
 * For server components, use createClient() from lib/supabase/server directly.
 */
export function useUser() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    async function loadUser() {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      // Fetch profile for role
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, role")
        .eq("user_id", authUser.id)
        .single();

      // Fetch guest record for invitation type (invitation_type_id lives on guests)
      let invitationTypeId: string | null = null;
      if (profile?.id) {
        const { data: guest } = await supabase
          .from("guests")
          .select("invitation_type_id")
          .eq("profile_id", profile.id)
          .eq("active", true)
          .is("deleted_at", null)
          .single();
        invitationTypeId = guest?.invitation_type_id ?? null;
      }

      setUser({
        id: authUser.id,
        email: authUser.email ?? "",
        role: profile?.role ?? "viewer",
        invitationTypeId,
      });
      setLoading(false);
    }

    loadUser();

    const { data: subscription } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  return { user, loading };
}
