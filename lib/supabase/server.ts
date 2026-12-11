import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./url";

const url = supabaseUrl();
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export function hasSupabase() {
  return Boolean(url && anon);
}

/** Public, RLS-bound client for server-side reads. */
export function supabasePublic(): SupabaseClient {
  if (!url || !anon) throw new Error("Supabase env vars missing");
  return createClient(url, anon, opts);
}

/** Service-role client. Server only — never pass to the client. */
export function supabaseAdmin(): SupabaseClient {
  if (!url || !service) throw new Error("Supabase service key missing");
  return createClient(url, service, opts);
}
