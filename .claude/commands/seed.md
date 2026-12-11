---
description: Generate realistic demo data for Dobrich (supabase/demo.sql)
---
Create `supabase/demo.sql` for municipality `dobrich`:
- ~45 signals spread over neighborhoods from config/municipalities/dobrich.json, coordinates inside its bounds, on plausible streets (not in fields).
- Category mix weighted to bins, lights, potholes. Statuses: 40% new, 15% accepted, 15% in_progress, 10% fixed, 15% confirmed, 5% reopened. 6–8 overdue. 5 with 8–25 confirmations.
- Short realistic Bulgarian descriptions (no real people's names). created_at spread over the last 30 days.
- photo_url: `/demo/<category>.jpg` (list which images we must add to public/demo/).
- 2 planned outages (one power, one water) in the next 48h for real neighborhoods.
- Mark every demo row with reporter_token = 'demo' and start the script by deleting rows where reporter_token = 'demo', so it can be re-run safely.
Reply with the file path and the image list only.
