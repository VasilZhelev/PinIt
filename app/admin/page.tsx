import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { loadSignals } from "@/lib/data";
import { t } from "@/lib/strings.bg";
import AdminClient from "./AdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.adminTitle };

/** Staff dashboard: only profiles with role 'admin'. Everyone else goes back to the map. */
export default async function AdminPage() {
  const me = await getMe();
  if (me?.role !== "admin") redirect("/");
  const res = await loadSignals();
  return <AdminClient initial={res.data ?? []} loadError={res.error} email={me.email} />;
}
