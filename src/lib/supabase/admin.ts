import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Admin Supabase client using the secret/service_role key.
 * This BYPASSES Row Level Security — use only in trusted server code
 * (webhooks, scheduled jobs, BBP admin actions that need cross-store access).
 * The "server-only" import makes a build fail if this file is ever
 * imported from client code.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
