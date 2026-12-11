import { TabBar } from "@/components/home/TabBar";

/** Staff area keeps the app's bottom tab bar, so it feels like a tab, not a separate site. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <TabBar tab="staff" />
    </>
  );
}
