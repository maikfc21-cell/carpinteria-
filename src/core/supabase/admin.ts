import { createClient } from "@supabase/supabase-js";

// Solo usar en API Routes / Server Actions (NUNCA en componentes 'use client')
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
