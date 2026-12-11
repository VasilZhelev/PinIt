"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isStaff, STAFF_COOKIE, staffToken } from "@/lib/staff";
import { supabaseAdmin } from "@/lib/supabase/server";
import { MUNI } from "@/lib/config";
import type { HistoryRow, Status } from "@/lib/types";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

export async function staffLogin() {
  (await cookies()).set(STAFF_COOKIE, staffToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  revalidatePath("/admin");
}

export async function staffLogout() {
  (await cookies()).delete(STAFF_COOKIE);
  revalidatePath("/admin");
}

const ALLOWED: Record<Status, Status[]> = {
  new: ["accepted", "in_progress", "fixed"],
  accepted: ["in_progress", "fixed"],
  in_progress: ["fixed"],
  reopened: ["accepted", "in_progress", "fixed"],
  fixed: [],
  confirmed: [],
};

export async function updateSignal(
  id: string,
  patch: { status?: Status; reply?: string; afterPhotoUrl?: string },
): Promise<Result> {
  if (!(await isStaff())) return { ok: false, error: "auth" };
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, error: "config" };
  const sb = supabaseAdmin();
  const { data: cur } = await sb
    .from("signals")
    .select("status,after_photo_url")
    .eq("id", id)
    .eq("municipality_id", MUNI)
    .maybeSingle();
  if (!cur) return { ok: false, error: "notfound" };

  const upd: Record<string, unknown> = {};
  if (patch.reply !== undefined) upd.staff_reply = patch.reply.trim().slice(0, 1000) || null;
  if (patch.afterPhotoUrl) {
    if (!/^https:\/\//.test(patch.afterPhotoUrl)) return { ok: false, error: "photo" };
    upd.after_photo_url = patch.afterPhotoUrl;
  }
  if (patch.status && patch.status !== cur.status) {
    if (!ALLOWED[cur.status as Status].includes(patch.status)) return { ok: false, error: "state" };
    if (patch.status === "fixed" && !(upd.after_photo_url || cur.after_photo_url))
      return { ok: false, error: "photo_required" };
    // A reopened signal gets a fresh after-photo next time.
    if (cur.status === "reopened") upd.after_photo_url = upd.after_photo_url ?? null;
    upd.status = patch.status;
  }
  if (!Object.keys(upd).length) return { ok: true, data: null };
  const { error } = await sb.from("signals").update(upd).eq("id", id);
  if (error) {
    console.error("updateSignal", error.message);
    return { ok: false, error: "db" };
  }
  revalidatePath(`/s/${id}`);
  return { ok: true, data: null };
}

export async function loadHistory(id: string): Promise<HistoryRow[]> {
  if (!(await isStaff()) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const { data } = await supabaseAdmin()
    .from("status_history")
    .select("*")
    .eq("signal_id", id)
    .order("created_at", { ascending: false });
  return (data ?? []) as HistoryRow[];
}
