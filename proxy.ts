import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Everyone needs an account to use the app. Refreshes the Supabase session cookie on every request
// and sends signed-out visitors to /login. Role checks (admin) happen on the server pages/actions.
const PUBLIC = ["/login", "/auth", "/privacy", "/story"];

export async function proxy(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const path = req.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));

  if (!data.user && !isPublic) {
    const to = req.nextUrl.clone();
    // The product story is the front door for visitors who are not signed in.
    to.pathname = path === "/" ? "/story" : "/login";
    to.search = path !== "/" ? `?next=${encodeURIComponent(path + req.nextUrl.search)}` : "";
    return NextResponse.redirect(to);
  }
  if (data.user && path === "/login") return NextResponse.redirect(new URL("/", req.url));
  return res;
}

export const config = {
  // Skip static files, images, API routes and PWA assets.
  matcher: ["/((?!_next/|api/|icons/|favicon|logo|manifest|maplibre|sw\\.js|.*\\.(?:png|jpg|jpeg|svg|webp|ico|mjs|js|css|txt|json)$).*)"],
};
