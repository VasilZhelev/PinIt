import type { Metadata } from "next";
import ReportFlow from "./ReportFlow";
import { t } from "@/lib/strings.bg";

export const metadata: Metadata = { title: t.report };

export default function ReportPage() {
  return <ReportFlow />;
}
