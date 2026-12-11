import { fetchWeatherWarnings, loadOutages, loadSignals } from "@/lib/data";
import { getMe } from "@/lib/auth";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [res, outages, warnings, me] = await Promise.all([loadSignals(), loadOutages(), fetchWeatherWarnings(), getMe()]);
  return (
    <HomeClient
      initial={res.data ?? []}
      outages={outages}
      warnings={warnings}
      loadError={res.error}
      me={me ? { email: me.email, role: me.role } : null}
    />
  );
}
