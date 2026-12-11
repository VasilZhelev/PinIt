import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/ssr";

/** OAuth (Google) returns here with ?code=…; exchange it for a session cookie and go into the app. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const next = req.nextUrl.searchParams.get("next") || "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, req.url));
  }
  return NextResponse.redirect(new URL("/login?error=oauth", req.url));
}
