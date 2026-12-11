/** Accepts the project URL with or without a trailing /rest/v1 path (a common copy-paste slip). */
export function supabaseUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return undefined;
  return raw.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}
