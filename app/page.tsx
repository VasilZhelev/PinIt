import { fetchWeatherWarnings, loadOutages, loadSignals } from "@/lib/data";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [res, outages, warnings] = await Promise.all([loadSignals(), loadOutages(), fetchWeatherWarnings()]);
  return <HomeClient initial={res.data ?? []} outages={outages} warnings={warnings} loadError={res.error} />;
}
