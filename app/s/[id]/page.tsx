import type { Metadata } from "next";
import Link from "next/link";
import { loadSignal } from "@/lib/data";
import { t } from "@/lib/strings.bg";
import SignalView from "./SignalView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const res = await loadSignal(id);
  const s = res.data?.signal;
  return s
    ? { title: s.category_name, openGraph: { images: s.photo_url ? [s.photo_url] : [] } }
    : { title: t.notFound };
}

export default async function SignalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await loadSignal(id);
  if (!res.data?.signal) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[20px] font-semibold">
          {res.error === "config" ? t.notConfigured : res.error ? t.offline : t.notFound}
        </p>
        <Link href="/" className="btn btn-primary">
          {t.successHome}
        </Link>
      </main>
    );
  }
  return <SignalView initial={res.data.signal} history={res.data.history} />;
}
