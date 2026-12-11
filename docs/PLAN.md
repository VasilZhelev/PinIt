# PinIt — product spec

## Problem
People report city problems, get no answer, stop reporting. Municipalities get duplicates and can't see what affects most people.

## Users
1. Resident — phone, on the street, no login.
2. Municipal staff — desktop, dashboard.

## Citizen flow (max 3 steps to send)
1. Open link / QR. Home = map of signals (colored by status) + big button "Подай сигнал".
2. Step 1: take/upload photo. In background call `/api/classify` → suggested category + severity.
3. Step 2: location from GPS, draggable pin on map (inside city bounds).
4. Step 3: confirm category (prefilled), optional short note → "Изпрати".
5. Before insert: `nearby_signals` within 50 m, same category, still open → sheet "Това ли е същият проблем?" with photo of existing one → "+1 Потвърждавам" or "Не, нов е".
6. Success screen: deadline ("Срок: до 14 дек"), link to track.
7. Signal page: photo, status timeline, countdown/overdue badge, +1 count, staff replies. When `fixed`: before/after photos + buttons "Оправено е" / "Не е оправено" (reporter only, by reporter_token).
8. In-app realtime toast when own signal changes status (web push optional; iOS push needs installed PWA, so don't rely on it in the demo).

## Staff flow
1. `/admin` → "Влез като служител" (demo, no password).
2. List sorted by priority (overdue first) + map. Filters: department, neighborhood, category, status.
3. Detail drawer: photo, +1 count, location, history. Buttons by status: Приеми → В работа → Поправено (requires after-photo upload) . Reply text visible to citizen.
4. Outages tab: add/edit planned outage (type, neighborhoods, from–to). Shows clusters of "Нямам ток/вода" reports.
5. Stats strip: open, overdue, avg response time by department.

## Outages (power / water)
- Planned outages: try to read official pages of the power distributor and ВиК Добрич (find their "планирани прекъсвания" pages; verify URLs before coding). Fallback = staff enters them manually in admin. For demo, seed rows.
- Citizen page `/outages`: current + upcoming for chosen neighborhood, with "ще се възстанови до …".
- Button "Нямам ток" / "Нямам вода": if ≥5 reports from the same neighborhood within 15 min and no planned outage → create an auto alert (shown in admin, red).

## AI classify (`/api/classify`)
- Input: image (resize client-side to ≤1024 px, JPEG). Output JSON: `{category, severity 1-3, confidence, has_people_or_plates}`.
- Categories list comes from municipality config.
- No API key or error → return `null`, UI falls back to manual choice. Never block sending.
- If `has_people_or_plates` → gentle hint "Опитай да снимаш без хора и номера".

## Camera demo (`camera/`)
- Python: OpenCV reads a recorded video, samples 1 frame / N sec.
- Blur people and vehicles (YOLO COCO classes person/car/bus/truck) before anything is stored.
- Send blurred frame to vision model: "overflowing bin? garbage pile? streetlight off? fallen tree?" → if yes, insert signal with `source='camera'` via Supabase REST (service key from env).
- Pitch line: "Камерите гледат града, не хората."

## Priority
`(1 + confirmations) × severity × place_factor × (1 + days_open/7)`; place_factor 1.5 near school/kindergarten/hospital/bus stop (manual flag or seeded POIs).

## Categories (Dobrich defaults — confirm with municipality)
| id | Bulgarian | Department | SLA days |
|---|---|---|---|
| bin | Препълнен контейнер | Чистота | 2 |
| tree | Паднало дърво/клон | Озеленяване | 2 |
| water_leak | ВиК авария | ВиК Добрич (external) | 1 |
| light | Счупена лампа | Улично осветление | 5 |
| dump | Нерегламентирано сметище | Екология | 7 |
| bench | Счупена пейка/площадка | Благоустройство | 10 |
| pothole | Дупка на пътя | Пътища | 14 |
| other | Друго | Деловодство | 10 |

## Demo script (jury)
1. Jury scans QR → reports "препълнен контейнер" near the hall.
2. App asks "Това ли е същият проблем?" → shows duplicates/+1.
3. Signal appears instantly in admin, top by priority.
4. Staff routes it, sets "Поправено" with after-photo.
5. Jury phone gets "Оправено!" with before/after → confirms.

## Out of scope (after hackathon)
Gamification (profile, neighborhood leaderboard, badges), real municipal SSO, native apps.

## Submission (by 12 Dec 14:00)
Short description (what + why useful), GitHub link, Loom demo video, logo.
