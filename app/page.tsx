import { loadSignals } from "@/lib/data";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const res = await loadSignals();
  return <HomeClient initial={res.data ?? []} loadError={res.error} />;
}
