# PinIt — guide for Claude Code

You are the lead engineer and designer of PinIt. Own the result: plan, build, test, polish. Work autonomously through `TASKS.md` in order. Make reasonable decisions yourself; stop and ask the human only for things only they can do (create accounts, paste API keys, run SQL in Supabase, deploy/link Vercel, test on their phone) — then say exactly what to click.

## What we build
Civic issue reporting web app for Dobrich (BG), hackathon HACK9300. Residents report city problems (broken light, pothole, full bin, broken bench, water leak) with photo + map pin. Municipal staff see reports ranked by priority, route them to departments and close them with an "after" photo; the resident confirms the fix.
Promise: **no report is left without an answer.**

Full spec and demo script: `docs/PLAN.md` · work queue: `TASKS.md` · DB: `supabase/schema.sql` · city config: `config/municipalities/dobrich.json`.

## How we win
Judges open the live URL and test it themselves. Criteria: **it works · useful for the city · easy with no explanation · presentation.**
- A judge must report a problem in under 30 seconds without help.
- Reliability beats feature count. Never leave a broken or half-built screen reachable.
- Deadline: **2026-12-12 14:00 (Europe/Sofia)**. Feature freeze ~12:30; after that only fixes.
- Order: full loop works on a phone (TASKS section 1) → extras (section 2) → demo & submission (section 3).

## Design bar
Aim for award-level quality, not a template.
- Before the first UI work, study award-winning references (Awwwards, CSS Design Awards, Godly, Mobbin, Apple Design Award winners). Pick 2–3 that fit a calm, trustworthy civic app; note them in `docs/DESIGN.md` with what you take from each (layout, type, color, motion). Revisit them when a screen feels plain.
- Follow skill `pinit-ui` (iOS-like web: system fonts, 44px targets, bottom sheets, clear status colors, dark mode).
- Taste: generous whitespace, one strong accent, crisp typography, subtle motion, real photos and map as the hero. Every screen has loading, empty and error states.
- If the `frontend-design` plugin is installed, use it.

## Stack
Next.js (App Router, TypeScript strict) + Tailwind, PWA, mobile-first · Supabase (Postgres + PostGIS, Storage bucket `photos`, Realtime) · Leaflet + OpenStreetMap (client-only) · OpenRouter API for photo → category (`app/api/classify`, model `anthropic/claude-haiku-5.5`, key `OPENROUTER_API_KEY`, graceful fallback without key) · Vercel · Python camera demo in `camera/`.
You may add libraries that clearly save time (e.g. lucide-react, framer-motion, shadcn/ui); avoid heavy or exotic ones.

## Domain rules (keep these)
- Statuses: `new → accepted → in_progress → fixed → confirmed`; `fixed → reopened` if the reporter rejects the fix.
- `fixed` requires an after-photo (DB trigger enforces it too).
- Duplicates: before insert call RPC `nearby_signals(p_lat, p_lng, p_category, p_muni, 50)`. Open match → "Това ли е същият проблем?" → "+1 Потвърждавам" (insert into `confirmations`) or new signal.
- Priority and deadline come from SQL view `signals_ranked`; overdue first in admin, red publicly.
- Category → department → SLA comes from city config, never hardcoded. Every row has `municipality_id`; a new city = new JSON + seed, zero code changes.
- Camera signals: `source='camera'`, shown "непотвърден" until a citizen +1s them. Cameras watch objects, never people: blur people/vehicles before storing.
- Citizens: no login, `reporter_token` in localStorage. Staff demo: "Влез като служител" button → httpOnly cookie; staff mutations via server actions with `SUPABASE_SERVICE_ROLE_KEY`.
- Never expose the service key to the client. Never read or print `.env*` files.

## Conventions
- UI text in Bulgarian (short, verb-first) from `lib/strings.bg.ts`; code, comments, commits in English.
- Server Components by default; `"use client"` only where needed.
- Commit after each finished task with a short message; tick it in `TASKS.md`.
- Done = `npm run build` passes, works at 375px and desktop, states handled, Bulgarian text.
- Before demos run `/jury-test`; before submitting run `/ship`.

## Save tokens
- Short replies: what changed, how to test, what you need from me. No recaps.
- Read only what a task needs; search before opening big files.
- Don't keep dev servers running; don't paste whole files back.
- When the conversation gets long, update `TASKS.md` so a fresh session can continue after `/clear`.
