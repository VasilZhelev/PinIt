import { loadOutages, loadSignals } from "@/lib/data";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [res, outages] = await Promise.all([loadSignals(), loadOutages()]);
  return <HomeClient initial={res.data ?? []} outages={outages} loadError={res.error} />;
}
