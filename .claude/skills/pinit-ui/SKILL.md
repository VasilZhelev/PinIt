---
name: pinit-ui
description: Design rules for every PinIt screen (citizen mobile app and staff dashboard) — clean iOS-like web UI, Bulgarian copy, states, accessibility. Use whenever building or changing UI, layouts, components, colors or text.
---

# PinIt UI

Goal: a judge who has never seen the app reports a problem in under 30 seconds without help. Calm, native-feeling, iOS-like web UI. Clarity over decoration.

## Principles
1. One primary action per screen, visually dominant (filled, full-width on mobile).
2. Content first: map and photos are the interface; chrome stays light.
3. Never a dead end: every screen has a clear way forward or back.
4. Show state: loading, empty, error, success — always designed, never blank.
5. Plain Bulgarian, verb-first, ≤ 6 words for buttons ("Подай сигнал", "Потвърждавам", "Изпрати").

## Layout (mobile-first, 375px baseline)
- Tap targets ≥ 44×44 px. Spacing scale 4/8/12/16/24/32.
- Respect safe areas: `padding-bottom: env(safe-area-inset-bottom)` on fixed bottom bars.
- Citizen app: full-screen map + floating primary button at bottom; details open as bottom sheets (rounded top 16px, drag handle), not new pages where possible.
- Report flow = 3 steps with a small step indicator ("1 от 3"), back arrow top-left, primary button pinned bottom.
- Staff dashboard (≥1024px): left list (priority-sorted), right map; detail in a side drawer. Dense but readable rows.

## Typography
- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif` (Inter via next/font as fallback; it supports Cyrillic).
- Sizes: large title 28–34/bold, title 20/semibold, body 17, secondary 15, caption 13. Line-height 1.35–1.5.
- Max 2 weights per screen. No ALL CAPS paragraphs.

## Color
- Neutral surfaces: background `#F2F2F7` (light) / `#000` (dark), cards `#FFF` / `#1C1C1E`.
- One accent (brand): `#0A84FF`-ish blue for primary actions and links.
- Status colors (always paired with text/icon, never color alone):
  new `#8E8E93` gray · accepted `#0A84FF` blue · in_progress `#FF9F0A` orange · fixed `#30D158` green · confirmed `#248A3D` dark green · reopened/overdue `#FF3B30` red.
- Contrast ≥ 4.5:1 for text. Support dark mode via `prefers-color-scheme` with CSS variables.

## Components
- Buttons: height 50 mobile, radius 12, filled primary / tinted secondary / plain text tertiary. Disabled = 40% opacity + not clickable.
- Cards: radius 14, subtle shadow or 1px hairline, 16px padding.
- Lists: inset grouped style; row = thumbnail 48px + title + secondary line + status pill.
- Status pill: rounded-full, tinted background (15% of status color), colored text, icon dot.
- Deadline badge: "Срок: 3 дни" neutral; "Просрочен с 2 дни" red.
- Toasts: top, auto-hide 3s, one at a time.
- Icons: lucide-react, 20–24px, consistent stroke.

## Motion
- 150–250ms ease-out for sheets/toasts; no bouncing or decorative animation. Respect `prefers-reduced-motion`.

## Forms & input
- Camera input: `<input type="file" accept="image/*" capture="environment">` with a big tappable area showing a camera icon.
- Inline validation under the field, in plain words ("Добави снимка, за да продължиш").
- Keep data on back navigation; never lose a photo already taken.

## Copy (Bulgarian)
- Friendly "ти" form for citizens, neutral for staff.
- Success: say what happens next ("Общината ще отговори до 14 дек."). Errors: what happened + what to do ("Няма интернет. Опитай пак.").
- No jargon (no "ID", "статус код"). Dates like "14 дек", times "15:30".

## Review checklist (run before marking a UI task done)
- [ ] Works at 375px and 1280px; no horizontal scroll
- [ ] Primary action obvious in 2 seconds
- [ ] Loading/empty/error states present
- [ ] Tap targets ≥ 44px, contrast OK, dark mode readable
- [ ] All strings from lib/strings.bg.ts, Bulgarian, short
