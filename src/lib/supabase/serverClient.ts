import "server-only";
import { createClient } from "@supabase/supabase-js";

// Server-only Supabase client using the service_role key, which bypasses
// Row Level Security. The `server-only` import throws a build error if this
// module is ever pulled into a client component/bundle, so a secret leak
// into the browser fails the build rather than shipping silently.
//
// Every table has RLS enabled with zero anon/authenticated policies (see
// sql/schema.sql) - this client is the ONLY thing in the app that can read
// or write experiment data.

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.local.example to .env.local and fill in your Supabase project's service role credentials."
  );
}

export const supabaseServer = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
