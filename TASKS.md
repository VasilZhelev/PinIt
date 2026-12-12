# Tasks

Order matters. One developer, one Claude Code profile.
Claude Code: take the first unchecked task, do only that, tick it, stop.

## Status (for a fresh session)
- Section 1 loop verified locally against live Supabase (report → dup/+1 → admin accept/in work/fixed with after-photo → reporter reject/confirm → realtime).
- NEXT_PUBLIC_SUPABASE_URL is normalized in lib/supabase/url.ts (a trailing /rest/v1 is tolerated).
- Map: MapLibre GL + ArcGIS Basemap Styles v2 (satellite default, streets toggle) when NEXT_PUBLIC_ARCGIS_API_KEY is set; OSM raster fallback without key. Worker copied to public/ by scripts/copy-maplibre-worker.mjs. Neighborhood via Nominatim reverse geocode (lib/geo.ts).
- Live outage data (lib/liveSources.ts, server-side, cached 30 min): ЕРП Север JSON (region_id=4, city filter), ВиК Добрич daily bulletin (Район Добрич), MeteoAlarm BG332 weather warnings. Seeded "demo" outages are hidden.
- Live: https://pin-it-xi.vercel.app/ (Vercel deploys from main).
- Staff have a separate app at /admin (board, map, outages, profile; no reporting). Admin accounts are redirected there from / and /report.
- Neighborhoods now match OSM names (config + demo.sql regenerated) — re-run supabase/demo.sql.
- Submission files: README.md, docs/submission/ (QR, text).
- Waiting on human: phone test; OPENROUTER_API_KEY (classify returns null without it); run supabase/patch-01.sql.
- Known gap: reporter_token is readable via the public API (RLS select on signals); acceptable for demo.

## 0. Setup
- [x] Scaffold Next.js (TS, Tailwind, App Router, ESLint) in repo root without overwriting CLAUDE.md, docs/, supabase/, config/, .claude/
- [x] Add deps: @supabase/supabase-js, @supabase/ssr, leaflet, react-leaflet; create lib/supabase/client.ts + server.ts
- [x] lib/config.ts loading config/municipalities/${NEXT_PUBLIC_MUNICIPALITY}.json with types
- [x] lib/strings.bg.ts with all UI strings; PWA manifest + icons placeholder
- [ ] Deploy empty app to Vercel with env vars; confirm public URL works on phone

## 1. MVP — closed loop (must work end to end)
- [x] Home: full-screen map, signals as colored pins, bottom sheet preview, big "Подай сигнал" button
- [x] Report step 1: photo capture/upload (client resize ≤1024px), upload to Storage `photos`
- [x] Report step 2: GPS + draggable pin, clamp to city bounds, manual fallback
- [x] Report step 3: category picker (from config), note, send; success screen with deadline
- [x] Duplicate check via RPC nearby_signals → "Това ли е същият проблем?" sheet → +1 or new
- [x] Signal page: photo, status timeline, deadline/overdue badge, +1 button, staff reply
- [x] /admin: demo login button (httpOnly cookie), list from view signals_ranked (overdue first)
- [x] Admin filters (department, neighborhood, category, status) + map panel
- [x] Detail drawer + status buttons via server actions; "Поправено" requires after-photo
- [x] Reporter sees before/after and can confirm or reject (reject → reopened)
- [x] Realtime: admin list updates live; citizen toast on own signal status change
- [ ] Full loop test on two real phones + laptop; fix everything found

## 2. Extras (only after section 1 is green)
- [x] /api/classify with Anthropic vision; prefill category/severity; graceful null fallback
- [x] Outages table UI in admin + /outages page for citizens (by neighborhood)
- [x] "Нямам ток/вода" button + auto-alert rule (≥5 in 15 min, same neighborhood)
- [ ] Try importing planned outages from official sites; keep manual fallback (skipped: manual entry in admin works)
- [x] Stats strip: open, overdue, avg response time per department
- [x] camera/: video → blur people/vehicles → vision check → insert camera signal
- [x] "Камера" badge + "непотвърден" state for camera signals

## 3. Demo & submission (freeze features at 12 Dec ~12:30)
- [x] /seed → supabase/demo.sql with ~45 realistic Dobrich signals; load it
- [x] /jury-test and fix top issues
- [x] /story scroll explainer (public, linked from login + Account)
- [ ] Logo (PinIt), QR code to live URL, 5-min pitch slides
- [ ] Loom demo video (≤3 min) following docs/PLAN.md demo script
- [ ] GitHub README (what, why, how to run, live link) + submission text
- [ ] /ship checklist all green, submit before 14:00
