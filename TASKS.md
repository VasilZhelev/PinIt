# Tasks

Order matters. One developer, one Claude Code profile.
Claude Code: take the first unchecked task, do only that, tick it, stop.

## 0. Setup
- [ ] Scaffold Next.js (TS, Tailwind, App Router, ESLint) in repo root without overwriting CLAUDE.md, docs/, supabase/, config/, .claude/
- [ ] Add deps: @supabase/supabase-js, @supabase/ssr, leaflet, react-leaflet; create lib/supabase/client.ts + server.ts
- [ ] lib/config.ts loading config/municipalities/${NEXT_PUBLIC_MUNICIPALITY}.json with types
- [ ] lib/strings.bg.ts with all UI strings; PWA manifest + icons placeholder
- [ ] Deploy empty app to Vercel with env vars; confirm public URL works on phone

## 1. MVP — closed loop (must work end to end)
- [ ] Home: full-screen map, signals as colored pins, bottom sheet preview, big "Подай сигнал" button
- [ ] Report step 1: photo capture/upload (client resize ≤1024px), upload to Storage `photos`
- [ ] Report step 2: GPS + draggable pin, clamp to city bounds, manual fallback
- [ ] Report step 3: category picker (from config), note, send; success screen with deadline
- [ ] Duplicate check via RPC nearby_signals → "Това ли е същият проблем?" sheet → +1 or new
- [ ] Signal page: photo, status timeline, deadline/overdue badge, +1 button, staff reply
- [ ] /admin: demo login button (httpOnly cookie), list from view signals_ranked (overdue first)
- [ ] Admin filters (department, neighborhood, category, status) + map panel
- [ ] Detail drawer + status buttons via server actions; "Поправено" requires after-photo
- [ ] Reporter sees before/after and can confirm or reject (reject → reopened)
- [ ] Realtime: admin list updates live; citizen toast on own signal status change
- [ ] Full loop test on two real phones + laptop; fix everything found

## 2. Extras (only after section 1 is green)
- [ ] /api/classify with Anthropic vision; prefill category/severity; graceful null fallback
- [ ] Outages table UI in admin + /outages page for citizens (by neighborhood)
- [ ] "Нямам ток/вода" button + auto-alert rule (≥5 in 15 min, same neighborhood)
- [ ] Try importing planned outages from official sites; keep manual fallback
- [ ] Stats strip: open, overdue, avg response time per department
- [ ] camera/: video → blur people/vehicles → vision check → insert camera signal
- [ ] "Камера" badge + "непотвърден" state for camera signals

## 3. Demo & submission (freeze features at 12 Dec ~12:30)
- [ ] /seed → supabase/demo.sql with ~45 realistic Dobrich signals; load it
- [ ] /jury-test and fix top issues
- [ ] Logo (PinIt), QR code to live URL, 5-min pitch slides
- [ ] Loom demo video (≤3 min) following docs/PLAN.md demo script
- [ ] GitHub README (what, why, how to run, live link) + submission text
- [ ] /ship checklist all green, submit before 14:00
