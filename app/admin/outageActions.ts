"use server";
import { revalidatePath } from "next/cache";
import { isStaff } from "@/lib/staff";
import { supabaseAdmin } from "@/lib/supabase/server";
import { MUNI, config } from "@/lib/config";

type Result = { ok: true } | { ok: false; error: string };

async function guard(): Promise<string | null> {
  if (!(await isStaff())) return "auth";
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return "config";
  return null;
}

export async function createOutage(input: {
  type: "power" | "water";
  neighborhoods: string[];
  startsAt: string;
  endsAt: string | null;
  description: string;
  planned: boolean;
  source?: "manual" | "auto";
}): Promise<Result> {
  const g = await guard();
  if (g) return { ok: false, error: g };
  if (!["power", "water"].includes(input.type)) return { ok: false, error: "type" };
  const hoods = input.neighborhoods.filter((n) => typeof n === "string" && n.length < 80).slice(0, 30);
  const starts = new Date(input.startsAt);
  const ends = input.endsAt ? new Date(input.endsAt) : null;
  if (!hoods.length || isNaN(starts.getTime()) || (ends && (isNaN(ends.getTime()) || ends <= starts)))
    return { ok: false, error: "input" };
  const { error } = await supabaseAdmin().from("outages").insert({
    municipality_id: MUNI,
    type: input.type,
    neighborhoods: hoods,
    description: input.description.trim().slice(0, 500) || null,
    starts_at: starts.toISOString(),
    ends_at: ends?.toISOString() ?? null,
    planned: input.planned,
    source: input.source ?? "manual",
  });
  if (error) return { ok: false, error: "db" };
  revalidatePath("/outages");
  return { ok: true };
}

export async function endOutage(id: string): Promise<Result> {
  const g = await guard();
  if (g) return { ok: false, error: g };
  const { error } = await supabaseAdmin()
    .from("outages")
    .update({ ends_at: new Date().toISOString() })
    .eq("id", id)
    .eq("municipality_id", MUNI);
  if (error) return { ok: false, error: "db" };
  revalidatePath("/outages");
  return { ok: true };
}

export async function deleteOutage(id: string): Promise<Result> {
  const g = await guard();
  if (g) return { ok: false, error: g };
  const { error } = await supabaseAdmin().from("outages").delete().eq("id", id).eq("municipality_id", MUNI);
  if (error) return { ok: false, error: "db" };
  revalidatePath("/outages");
  return { ok: true };
}

export async function loadAlerts() {
  if (!(await isStaff()) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const { data } = await supabaseAdmin().rpc("outage_alerts", {
    p_muni: MUNI,
    p_minutes: config.outages.alertWindowMinutes,
    p_min: config.outages.alertMinReports,
  });
  return (data ?? []) as { type: "power" | "water"; neighborhood: string; reports: number; last_at: string }[];
}
