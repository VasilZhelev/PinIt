"use server";
import { revalidatePath } from "next/cache";
import { MUNI, config, getCategory, inBounds } from "@/lib/config";
import { hasSupabase, supabaseAdmin, supabasePublic } from "@/lib/supabase/server";
import { reverseNeighborhood } from "@/lib/geo";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function hasService() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function createSignal(input: {
  category: string;
  description: string;
  photoUrl: string | null;
  lat: number;
  lng: number;
  token: string;
  severity?: number;
  /** Up to 3 photos of the surroundings (for the AI "can I pass?" check). */
  extraPhotos?: string[];
}): Promise<Result<{ id: string; createdAt: string }>> {
  if (!hasSupabase()) return { ok: false, error: "config" };
  const cat = getCategory(input.category);
  if (!cat) return { ok: false, error: "category" };
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng) || !inBounds(input.lat, input.lng))
    return { ok: false, error: "location" };
  const photo = input.photoUrl && /^https:\/\//.test(input.photoUrl) ? input.photoUrl : null;
  const extra = (input.extraPhotos ?? []).filter((u) => typeof u === "string" && /^https:\/\//.test(u)).slice(0, 3);
  const neighborhood = await reverseNeighborhood(input.lat, input.lng);
  const row = {
    municipality_id: MUNI,
    category_id: cat.id,
    description: input.description.trim().slice(0, 500) || null,
    photo_url: photo,
    lat: input.lat,
    lng: input.lng,
    neighborhood,
    severity: Math.min(3, Math.max(1, Math.round(input.severity ?? 2))),
    source: "citizen" as const,
    status: "new" as const,
    reporter_token: String(input.token).slice(0, 64),
    ...(extra.length ? { extra_photos: extra } : {}),
  };
  const sb = hasService() ? supabaseAdmin() : supabasePublic();
  let { data, error } = await sb.from("signals").insert(row).select("id,created_at").single();
  // Extra photos need patch-04; never lose a report because that column is missing.
  if (error && extra.length) {
    const { extra_photos: _drop, ...plain } = row as typeof row & { extra_photos?: string[] };
    void _drop;
    ({ data, error } = await sb.from("signals").insert(plain).select("id,created_at").single());
  }
  if (error || !data) {
    console.error("createSignal", error?.message);
    return { ok: false, error: "db" };
  }
  revalidatePath("/");
  return { ok: true, data: { id: data.id, createdAt: data.created_at } };
}

/** Reporter confirms (→ confirmed) or rejects (→ reopened) a fix. Checks reporter_token server-side. */
export async function reviewFix(id: string, token: string, fixed: boolean): Promise<Result<null>> {
  if (!hasService()) return { ok: false, error: "config" };
  const sb = supabaseAdmin();
  const { data: s } = await sb.from("signals").select("status,reporter_token").eq("id", id).maybeSingle();
  if (!s) return { ok: false, error: "notfound" };
  if (!token || s.reporter_token !== token) return { ok: false, error: "forbidden" };
  if (s.status !== "fixed") return { ok: false, error: "state" };
  const { error } = await sb
    .from("signals")
    .update({ status: fixed ? "confirmed" : "reopened" })
    .eq("id", id);
  if (error) return { ok: false, error: "db" };
  revalidatePath(`/s/${id}`);
  return { ok: true, data: null };
}

/** Whether this browser's token is the reporter of the signal (token never leaves the server otherwise). */
export async function isReporter(id: string, token: string): Promise<boolean> {
  if (!hasService() || !token) return false;
  const { data } = await supabaseAdmin().from("signals").select("reporter_token").eq("id", id).maybeSingle();
  return !!data && data.reporter_token === token;
}

/** Neighborhood from GPS, only if it is one of the city's known neighborhoods. */
export async function whichNeighborhood(lat: number, lng: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inBounds(lat, lng)) return null;
  const h = await reverseNeighborhood(lat, lng);
  return h && config.neighborhoods.includes(h) ? h : null;
}
