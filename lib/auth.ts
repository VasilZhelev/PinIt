import "server-only";
import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/server";

export type Role = "citizen" | "admin";
export type Me = { id: string; email: string | null; role: Role };

/** The signed-in user and their role, or null. Cached per request. */
export const getMe = cache(async (): Promise<Me | null> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  const user = data.user;
  if (!user) return null;
  // Role comes from the profiles table (service role: works even before RLS/patch quirks).
  let role: Role = "citizen";
  try {
    const { data: p } = await supabaseAdmin().from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (p?.role === "admin") role = "admin";
  } catch {
    /* no service key / table missing → citizen */
  }
  return { id: user.id, email: user.email ?? null, role };
});

export async function isAdmin() {
  return (await getMe())?.role === "admin";
}
