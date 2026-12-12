"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { config, MUNI } from "@/lib/config";
import type { Address, Outage } from "@/lib/types";

type Result<T> = { ok: true; data: T } | { ok: false; error: "auth" | "input" | "db" | "limit" };
const MAX_ADDRESSES = 5;
/** Simulated outages last this long unless restored earlier. */
const SIM_MINUTES = 15;

export async function addAddress(input: { label: string; street: string; neighborhood: string }): Promise<Result<Address>> {
  const me = await getMe();
  if (!me) return { ok: false, error: "auth" };
  if (!config.neighborhoods.includes(input.neighborhood)) return { ok: false, error: "input" };
  const sb = supabaseAdmin();
  const { count } = await sb.from("addresses").select("id", { count: "exact", head: true }).eq("user_id", me.id);
  if ((count ?? 0) >= MAX_ADDRESSES) return { ok: false, error: "limit" };
  const { data, error } = await sb
    .from("addresses")
    .insert({
      user_id: me.id,
      municipality_id: MUNI,
      label: input.label.trim().slice(0, 30) || "Дом",
      street: input.street.trim().slice(0, 120) || null,
      neighborhood: input.neighborhood,
    })
    .select("id,label,street,neighborhood")
    .single();
  if (error || !data) {
    console.error("addAddress", error?.message);
    return { ok: false, error: "db" };
  }
  revalidatePath("/");
  return { ok: true, data: data as Address };
}

export async function removeAddress(id: string): Promise<Result<null>> {
  const me = await getMe();
  if (!me) return { ok: false, error: "auth" };
  const { error } = await supabaseAdmin().from("addresses").delete().eq("id", id).eq("user_id", me.id);
  if (error) return { ok: false, error: "db" };
  revalidatePath("/");
  return { ok: true, data: null };
}

/**
 * Demo: starts a short unplanned outage in the neighborhood of one of the user's addresses,
 * so the live notification can be shown end to end. Reuses an active simulation if there is one.
 */
export async function simulateOutage(addressId: string, type: "power" | "water"): Promise<Result<Outage>> {
  const me = await getMe();
  if (!me) return { ok: false, error: "auth" };
  if (type !== "power" && type !== "water") return { ok: false, error: "input" };
  const sb = supabaseAdmin();
  const { data: addr } = await sb.from("addresses").select("neighborhood").eq("id", addressId).eq("user_id", me.id).maybeSingle();
  if (!addr) return { ok: false, error: "input" };
  const now = new Date();
  const { data: existing } = await sb
    .from("outages")
    .select("*")
    .eq("municipality_id", MUNI)
    .eq("source", "sim")
    .eq("type", type)
    .contains("neighborhoods", [addr.neighborhood])
    .gt("ends_at", now.toISOString())
    .limit(1)
    .maybeSingle();
  if (existing) return { ok: true, data: existing as Outage };
  const { data, error } = await sb
    .from("outages")
    .insert({
      municipality_id: MUNI,
      type,
      neighborhoods: [addr.neighborhood],
      description: type === "water" ? "Демонстрация: авария на водопровод" : "Демонстрация: авария в електромрежата",
      starts_at: now.toISOString(),
      ends_at: new Date(now.getTime() + SIM_MINUTES * 60000).toISOString(),
      planned: false,
      source: "sim",
    })
    .select("*")
    .single();
  if (error || !data) {
    console.error("simulateOutage", error?.message);
    return { ok: false, error: "db" };
  }
  return { ok: true, data: data as Outage };
}

/** Ends a simulated outage now ("Пусни отново"). Only simulations can be ended this way. */
export async function restoreOutage(id: string): Promise<Result<Outage>> {
  const me = await getMe();
  if (!me) return { ok: false, error: "auth" };
  const { data, error } = await supabaseAdmin()
    .from("outages")
    .update({ ends_at: new Date().toISOString() })
    .eq("id", id)
    .eq("source", "sim")
    .eq("municipality_id", MUNI)
    .select("*")
    .single();
  if (error || !data) return { ok: false, error: "db" };
  return { ok: true, data: data as Outage };
}
