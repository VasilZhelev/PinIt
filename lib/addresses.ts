import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { MUNI } from "@/lib/config";
import type { Address } from "@/lib/types";

/** Saved addresses of a profile; [] when the table is missing (patch-05 not run). */
export async function loadAddresses(userId: string): Promise<Address[]> {
  try {
    const { data, error } = await supabaseAdmin()
      .from("addresses")
      .select("id,label,street,neighborhood")
      .eq("user_id", userId)
      .eq("municipality_id", MUNI)
      .order("created_at");
    if (error) return [];
    return (data ?? []) as Address[];
  } catch {
    return [];
  }
}
