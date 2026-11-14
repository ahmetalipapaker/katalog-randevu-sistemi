import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

// Service-role client: bypasses RLS entirely. Server-only — never import
// this from a Client Component or anything that reaches the browser.
// Used for Storage uploads because @supabase/ssr's server client doesn't
// forward the user's session to the Storage API, so RLS-based ownership
// checks on storage.objects never see an authenticated user there. Callers
// must verify ownership themselves before using this client.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
