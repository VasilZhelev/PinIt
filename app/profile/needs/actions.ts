"use server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { analyzeNeeds, type NeedsAnalysis } from "@/lib/needs";
import { supabaseAdmin } from "@/lib/supabase/server";
import { config } from "@/lib/config";

const CAT_IDS = config.categories.map((c) => c.id);
const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/");

/** AI (or keyword) suggestion for what to avoid; nothing is saved yet. */
export async function suggestNeeds(text: string): Promise<NeedsAnalysis | { error: string }> {
  if (!(await getMe())) return { error: "auth" };
  if (!text.trim()) return { error: "empty" };
  return analyzeNeeds(text);
}

export async function saveNeeds(input: {
  text: string;
  summary: string;
  avoid: string[];
  avoidAll: boolean;
  preferMode: "car" | "foot" | null;
  next?: string;
}): Promise<{ error: string } | void> {
  const me = await getMe();
  if (!me) return { error: "auth" };
  const { error } = await supabaseAdmin()
    .from("profiles")
    .update({
      needs_text: input.text.trim().slice(0, 1500) || null,
      needs_summary: input.summary.trim().slice(0, 200) || null,
      avoid_categories: input.avoid.filter((c) => CAT_IDS.includes(c)),
      avoid_all: !!input.avoidAll,
      prefer_mode: input.preferMode === "car" || input.preferMode === "foot" ? input.preferMode : null,
      needs_prompted: true,
    })
    .eq("id", me.id);
  if (error) {
    console.error("saveNeeds", error.message);
    return { error: "server" };
  }
  redirect(safeNext(input.next));
}

/** "Пропусни": remember that the step was shown, keep any existing settings. */
export async function skipNeeds(next?: string) {
  const me = await getMe();
  if (me) await supabaseAdmin().from("profiles").update({ needs_prompted: true }).eq("id", me.id);
  redirect(safeNext(next));
}
