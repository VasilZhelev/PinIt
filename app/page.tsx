import { redirect } from "next/navigation";
import { fetchWeatherWarnings, loadOutages, loadSignals } from "@/lib/data";
import { getMe } from "@/lib/auth";
import { loadNeeds } from "@/lib/needs";
import { loadAddresses } from "@/lib/addresses";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Staff have their own app: dashboard, map and profile, no reporting.
  if ((await getMe())?.role === "admin") redirect("/admin");
  const [res, outages, warnings, me] = await Promise.all([loadSignals(), loadOutages(), fetchWeatherWarnings(), getMe()]);
  const [needs, addresses] = me ? await Promise.all([loadNeeds(me.id), loadAddresses(me.id)]) : [null, []];
  return (
    <HomeClient
      initial={res.data ?? []}
      outages={outages}
      warnings={warnings}
      loadError={res.error}
      addresses={addresses}
      me={me ? { email: me.email, role: me.role } : null}
      needs={needs ? { summary: needs.summary, avoid: needs.avoid, avoidAll: needs.avoidAll, preferMode: needs.preferMode } : null}
    />
  );
}
