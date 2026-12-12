import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { loadNeeds } from "@/lib/needs";
import { tNeeds } from "@/lib/strings.bg";
import NeedsForm from "./NeedsForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: tNeeds.title };

export default async function NeedsPage({ searchParams }: { searchParams: Promise<{ first?: string; next?: string }> }) {
  const me = await getMe();
  if (!me) redirect("/login");
  // Staff profiles do not describe mobility needs.
  if (me.role === "admin") redirect("/");
  const sp = await searchParams;
  const needs = await loadNeeds(me.id);
  return <NeedsForm initial={needs} first={sp.first === "1"} next={sp.next ?? "/"} />;
}
