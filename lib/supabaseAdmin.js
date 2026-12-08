import { createClient } from '@supabase/supabase-js';
import { cleanSupabaseUrl } from './supabaseUrl';

// Client server sahaja (guna service role key). JANGAN import dalam page browser.
let client;
export function getAdmin() {
  if (!client) {
    client = createClient(
      cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return client;
}
