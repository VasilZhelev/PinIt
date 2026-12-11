"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { getMine, setMine } from "@/lib/reporter";
import { useToast } from "./Toast";
import { statusLabel, t } from "@/lib/strings.bg";
import { getCategory } from "@/lib/config";
import type { Status } from "@/lib/types";

/** Shows an in-app toast when one of the citizen's own signals changes status. */
export function MySignalsWatcher() {
  const toast = useToast();
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  useEffect(() => {
    if (isAdmin || !supabaseConfigured()) return;
    const sb = getSupabase();

    const notify = (id: string, status: Status, category: string) => {
      const name = getCategory(category)?.name ?? "";
      toast({
        text: status === "fixed" ? t.fixedToast : t.statusChanged(name, statusLabel[status]),
        href: `/s/${id}`,
        tone: status === "fixed" ? "ok" : "info",
      });
    };

    // Catch up on changes that happened while the app was closed.
    const ids = Object.keys(getMine());
    if (ids.length) {
      sb.from("signals")
        .select("id,status,category_id")
        .in("id", ids)
        .then(({ data }) => {
          const mine = getMine();
          for (const r of data ?? []) {
            if (mine[r.id] && mine[r.id] !== r.status) {
              setMine(r.id, r.status);
              notify(r.id, r.status, r.category_id);
            }
          }
        });
    }

    const ch = sb
      .channel("my-signals")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "signals" }, (p) => {
        const row = p.new as { id: string; status: Status; category_id: string };
        const mine = getMine();
        if (!(row.id in mine) || mine[row.id] === row.status) return;
        setMine(row.id, row.status);
        notify(row.id, row.status, row.category_id);
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [isAdmin, toast]);

  return null;
}
