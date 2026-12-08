import { createClient } from '@supabase/supabase-js';

// Client untuk browser: hanya untuk login/logout.
let client;
export function getSupabase() {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }
  return client;
}
