# PinIt Добрич

**Live:** https://pin-it-xi.vercel.app/ · **Staff dashboard:** https://pin-it-xi.vercel.app/admin

> Сигнал за проблем в града — за 30 секунди. **Нито един сигнал без отговор.**
> Снимай, посочи на картата, изпрати. Общината вижда сигналите подредени по приоритет, насочва ги към отдела и ги затваря със снимка „след“, а ти потвърждаваш, че е оправено.

Built for **HACK9300** (Dobrich, Dec 2026).

## Why
Residents report broken lights, potholes and full bins, hear nothing back and stop reporting. The municipality gets duplicates by phone and e-mail and can't see what affects the most people. PinIt closes the loop:

1. **Report in 3 steps** — photo → pin on the map → category. AI suggests the category from the photo.
2. **No duplicates** — if the same problem is already open within 50 m, you're asked *"Това ли е същият проблем?"* and can add **+1** instead. Every +1 raises its priority.
3. **Priority, not chaos** — staff see one list ranked by `(1 + confirmations) × severity × place × age`, overdue first, routed to the right department with a deadline (SLA) per category.
4. **Proof of fix** — "Поправено" requires an *after* photo. The reporter sees before/after and confirms or reopens it.
5. **Ток и вода** — planned power/water outages per neighborhood, plus a "Нямам ток / Нямам вода" button. 5 reports from one neighborhood in 15 minutes raise an alert for staff.
6. **Cameras watch objects, not people** — `camera/detect.py` blurs people and vehicles first, then asks a vision model about bins, garbage, lights and trees and files an unverified camera signal.

A new city is a new JSON file (`config/municipalities/<id>.json`) plus a seed — no code changes.

## Try it (no explanation needed)
- **Citizen:** open the live link on a phone → **Подай сигнал**.
- **Staff:** open `/admin` → **Влез като служител** (demo, no password) → pick the top signal → Приеми → Започни работа → add an after photo → Поправено.
- Back on the phone you get a live notification and can confirm the fix.

## Stack
Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres + PostGIS, Storage, Realtime, RLS) · Leaflet + OpenStreetMap · Claude (`claude-haiku-5-5`) vision for photo → category · Vercel · Python + OpenCV + YOLO for the camera demo.

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in Supabase keys (Project Settings → API)
npm run dev
```
Database (Supabase → SQL Editor), in order: `supabase/schema.sql`, `supabase/seed.sql`, `supabase/patch-01.sql`, then optionally `supabase/demo.sql` (45 demo signals, safe to re-run).

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_MUNICIPALITY` | city config id, e.g. `dobrich` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public Supabase access |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only, staff actions |
| `OPENROUTER_API_KEY` | optional; AI photo → category via OpenRouter. Without it the category is chosen by hand |
| `OPENROUTER_MODEL` | optional; default `anthropic/claude-haiku-5.5` |
| `STAFF_DEMO_SECRET` | signs the demo staff cookie |

## Project map
```
app/            pages: / (map), /report, /s/[id], /outages, /admin, /api/classify
components/     map, sheets, status pills, toasts, realtime hooks
lib/            config loader, Bulgarian strings, Supabase clients
config/         per-city JSON (neighborhoods, departments, categories, SLAs)
supabase/       schema, RLS, triggers, ranking view, seed + demo data
camera/         object-only camera detection demo
```
