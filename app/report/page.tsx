import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import ReportFlow from "./ReportFlow";
import { t } from "@/lib/strings.bg";

export const metadata: Metadata = { title: t.report };

export default async function ReportPage() {
  if (await isAdmin()) redirect("/admin");
  return <ReportFlow />;
}
