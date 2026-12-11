# Camera demo

Goal: show that city cameras can create signals about **objects**, never people.

Pipeline (Python 3.10+, run locally, not on Vercel):
1. `detect.py --video sample.mp4 --every 5` — OpenCV reads the video, takes 1 frame every N seconds.
2. Blur people and vehicles with YOLO (ultralytics, COCO classes person/car/bus/truck/motorcycle) BEFORE anything else.
3. Send the blurred frame to the Anthropic vision API: answer JSON `{issue: "bin"|"dump"|"light"|"tree"|null, confidence}`.
4. If issue and confidence ≥ 0.7 → insert into Supabase `signals` with `source='camera'`, `status='new'`, fixed camera lat/lng from `cameras.json`, upload the blurred frame to bucket `photos`. Skip if `nearby_signals` already has an open one.
5. Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` (read from environment, never hardcode).

Files to create: `detect.py`, `requirements.txt` (opencv-python, ultralytics, anthropic, supabase), `cameras.json` (1–2 demo cameras with id, name, lat, lng).
For the demo: record a 20–40 s phone video of a full bin (no faces in focus) and save as `sample.mp4` (git-ignored).

## Run
```bash
cd camera
python -m venv .venv && .venv/Scripts/activate   # Windows; on macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python detect.py --video sample.mp4 --every 5 --camera cam-center-1 --dry-run   # look only
python detect.py --video sample.mp4 --every 5 --camera cam-center-1             # create signals
```
Blurred frames are saved to `frames/` (git-ignored). Camera signals show as "Камера, непотвърден" until a citizen taps +1.
