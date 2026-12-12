import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/ssr";
import { loadNeeds } from "@/lib/needs";

/** OAuth (Google) returns here with ?code=…; exchange it for a session cookie and go into the app. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const next = req.nextUrl.searchParams.get("next") || "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (code) {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) {
      // First time (or never answered): the skippable mobility-needs step.
      const needs = data.user ? await loadNeeds(data.user.id) : null;
      const to = needs && !needs.prompted ? `/profile/needs?first=1&next=${encodeURIComponent(safeNext)}` : safeNext;
      return NextResponse.redirect(new URL(to, req.url));
    }
  }
  return NextResponse.redirect(new URL("/login?error=oauth", req.url));
}
