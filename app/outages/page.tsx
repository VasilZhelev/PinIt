import type { Metadata } from "next";
import { hasSupabase, supabasePublic } from "@/lib/supabase/server";
import { MUNI } from "@/lib/config";
import { tOut } from "@/lib/strings.bg";
import type { Outage } from "@/lib/types";
import OutagesClient from "./OutagesClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: tOut.title };

export default async function OutagesPage() {
  let outages: Outage[] = [];
  let error = false;
  if (hasSupabase()) {
    const { data, error: e } = await supabasePublic()
      .from("outages")
      .select("*")
      .eq("municipality_id", MUNI)
      .or(`ends_at.is.null,ends_at.gte.${new Date().toISOString()}`)
      .order("starts_at");
    outages = (data ?? []) as Outage[];
    error = !!e;
  } else error = true;
  return <OutagesClient initial={outages} loadError={error} />;
}
