import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { isStaff } from "@/lib/staff";
import { loadSignals } from "@/lib/data";
import { config } from "@/lib/config";
import { t } from "@/lib/strings.bg";
import { staffLogin } from "./actions";
import AdminClient from "./AdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.adminTitle };

export default async function AdminPage() {
  if (!(await isStaff())) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <div className="w-full max-w-sm text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/mark-128.png" alt="" width={64} height={64} className="mx-auto rounded-2xl" />
          <h1 className="mt-5 text-[28px] font-bold leading-tight">{t.adminTitle}</h1>
          <p className="mt-1 text-[17px] text-ink-2">{config.name}</p>
          <form action={staffLogin} className="mt-8">
            <button className="btn btn-primary w-full">
              <ShieldCheck size={20} aria-hidden /> {t.staffLogin}
            </button>
          </form>
          <p className="mt-3 text-[13px] text-ink-2">{t.staffLoginHint}</p>
          <Link href="/" className="mt-8 inline-flex min-h-[44px] items-center text-[15px] text-accent">
            {t.successHome}
          </Link>
        </div>
      </main>
    );
  }
  const res = await loadSignals();
  return <AdminClient initial={res.data ?? []} loadError={res.error} />;
}
