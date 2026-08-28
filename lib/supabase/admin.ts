/**
 * Supabase admin client using the service-role key.
 *
 * WARNING: Bypasses Row Level Security.
 * Import ONLY from server/ directory (Server Actions, Route Handlers).
 * NEVER import in Client Components or expose to the browser.
 *
 * The underlying SupabaseClient is lazy-initialized on first property access
 * so that `next build` does not throw when env vars are absent from the build
 * environment.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

function buildClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars."
    );
  }

  return createClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

let _instance: SupabaseClient<Database> | null = null;

function getInstance(): SupabaseClient<Database> {
  if (!_instance) _instance = buildClient();
  return _instance;
}

/**
 * Proxy that defers client construction to first use.
 * Callers use `adminClient.from(...)` exactly as before.
 */
export const adminClient = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop: string | symbol) {
    const client = getInstance();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
}) as SupabaseClient<Database>;
