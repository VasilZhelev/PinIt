# PinIt — design notes

## References (what we take)
1. **Apple Maps (iOS 17+, Apple Design Award lineage)** — the map *is* the app. Floating, translucent controls; detail in a draggable bottom sheet with a grab handle; no page reloads for previews.
2. **Citymapper (multiple design awards)** — one confident accent, status always readable as color + word, big touch targets for people walking on the street.
3. **Linear (Awwwards / Godly staples)** — staff dashboard density: quiet grey surfaces, hairline dividers, one-line rows, keyboard-calm detail drawer, priority as a number not a decoration.

## Token system
| Token | Light | Dark | Role |
|---|---|---|---|
| bg | #F2F2F7 | #000000 | app background |
| card | #FFFFFF | #1C1C1E | sheets, rows |
| ink | #1C1C1E | #F5F5F7 | primary text |
| ink-2 | #6E6E73 | #98989F | secondary text |
| hair | rgba(60,60,67,.14) | rgba(84,84,88,.5) | dividers |
| accent | #0A84FF | #0A84FF | primary action only |

Status: new #8E8E93 · accepted #0A84FF · in_progress #FF9F0A · fixed #30D158 · confirmed #248A3D · reopened/overdue #FF3B30 — always with a label.

Type: system stack (SF Pro on Apple, Segoe on Windows, Roboto on Android — all Cyrillic-complete). Large title 30/700, title 20/600, body 17/400, secondary 15, caption 13. Two weights per screen.

## The one bold thing
The **pin**. Map basemap is a muted grey (CARTO Positron / Dark Matter) so the status-colored teardrop pins are the only color on screen. The report button repeats the pin shape in the accent blue — the brand is "put a pin on it".
Everything else stays quiet: no gradients, no decorative cards, no eyebrow labels.

## Layout
```
Citizen (375)                 Staff (≥1024)
┌─────────────────┐           ┌──────────┬───────────────┐
│ [PinIt] [Моите] │ floating  │ filters  │               │
│                 │           │ row      │     map       │
│      map        │           │ row      │               │
│   ● ●   ●       │           │ row      │      [drawer] │
│ ┌─────────────┐ │           └──────────┴───────────────┘
│ │ ⬤ Подай...  │ │ pinned bottom, safe-area aware
└─────────────────┘
```
Left-aligned text everywhere; centered only on the success screen.

## Motion
Sheets slide up 220ms ease-out; toasts drop 180ms. One orchestrated moment: the success screen pin drops in once. Reduced motion → no transforms.

## /story — scroll explainer ("Един ден в Добрич")
References (Awwwards, Dec 2026): **Continuance** (SOTD + Developer award — storytelling through a 3D scene you move through), **Zeitler Design** (sideways-scroll section, square that turns to fill the screen, color-shifting scenes), **Pre-Stealth** (a page built as a scrolling walk).
Taken: six pinned 100svh scenes, one per moment of Maria's day, with a live clock; dawn fly-through over the skyline → problem cards flying in from depth → phone with swapping screens and pop-out cards → horizontal status flow → before/after wipe + confirm → blue square turns and fills the screen with the promise + CTA.
Tech: one rAF loop writes eased progress to `--p` per scene; all motion is CSS `calc()` on it (no animation library, no re-renders).
