"""PinIt camera demo: watch city objects, never people.

1 frame every N seconds -> blur people & vehicles (YOLO) -> ask Claude if there is
an overflowing bin / garbage pile / broken light / fallen tree -> insert a camera signal.

Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY (+ optional MUNICIPALITY=dobrich)
Usage: python detect.py --video sample.mp4 --every 5 --camera cam-center-1 [--dry-run]
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Literal, Optional

import cv2
from anthropic import Anthropic
from pydantic import BaseModel
from ultralytics import YOLO

HERE = Path(__file__).resolve().parent
BLUR_CLASSES = {0, 1, 2, 3, 5, 7}  # COCO: person, bicycle, car, motorcycle, bus, truck
MIN_CONFIDENCE = 0.7


class Verdict(BaseModel):
    issue: Optional[Literal["bin", "dump", "light", "tree"]]
    confidence: float
    description_bg: str


def blur_people_and_vehicles(model: YOLO, frame):
    """Blur every detected person/vehicle box before the frame is stored or sent anywhere."""
    out = frame.copy()
    res = model(frame, verbose=False)[0]
    n = 0
    for box in res.boxes:
        if int(box.cls) not in BLUR_CLASSES:
            continue
        x1, y1, x2, y2 = (int(v) for v in box.xyxy[0])
        x1, y1 = max(0, x1), max(0, y1)
        roi = out[y1:y2, x1:x2]
        if roi.size:
            k = max(31, (min(roi.shape[:2]) // 2) | 1)
            out[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (k, k), 0)
            n += 1
    return out, n


def ask_claude(client: Anthropic, jpeg: bytes) -> Verdict | None:
    res = client.messages.parse(
        model="claude-haiku-5-5",
        max_tokens=1024,
        output_format=Verdict,
        system=(
            "You inspect street camera frames for a municipality. People and vehicles are already blurred. "
            "Report only clear infrastructure problems: overflowing waste bin (bin), illegal garbage pile (dump), "
            "street light broken or off at night (light), fallen tree or large branch (tree). "
            "If nothing is clearly wrong, issue is null. description_bg: one short sentence in Bulgarian."
        ),
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                             "data": base64.b64encode(jpeg).decode()}},
                {"type": "text", "text": "Is there a problem in this frame?"},
            ],
        }],
    )
    if res.stop_reason == "refusal":
        return None
    return res.parsed_output


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", default=str(HERE / "sample.mp4"))
    ap.add_argument("--every", type=float, default=5.0, help="seconds between sampled frames")
    ap.add_argument("--camera", default="cam-center-1")
    ap.add_argument("--dry-run", action="store_true", help="do not write to Supabase")
    args = ap.parse_args()

    cams = {c["id"]: c for c in json.loads((HERE / "cameras.json").read_text(encoding="utf-8"))}
    cam = cams.get(args.camera)
    if not cam:
        print(f"Unknown camera {args.camera}; options: {', '.join(cams)}")
        return 2
    muni = os.environ.get("MUNICIPALITY", "dobrich")

    sb = None
    if not args.dry_run:
        from supabase import create_client
        url = os.environ["SUPABASE_URL"].rstrip("/").removesuffix("/rest/v1")
        sb = create_client(url, os.environ["SUPABASE_SERVICE_ROLE_KEY"])

    claude = Anthropic()
    yolo = YOLO("yolov8n.pt")
    cap = cv2.VideoCapture(args.video)
    if not cap.isOpened():
        print(f"Cannot open {args.video}")
        return 2
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    step = max(1, int(fps * args.every))
    frames_dir = HERE / "frames"
    frames_dir.mkdir(exist_ok=True)

    idx = 0
    created = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if idx % step:
            idx += 1
            continue
        t = idx / fps
        idx += 1

        safe, blurred = blur_people_and_vehicles(yolo, frame)
        ok, buf = cv2.imencode(".jpg", safe, [cv2.IMWRITE_JPEG_QUALITY, 82])
        if not ok:
            continue
        jpeg = buf.tobytes()
        (frames_dir / f"{args.camera}_{int(t):04d}.jpg").write_bytes(jpeg)

        v = ask_claude(claude, jpeg)
        print(f"[{t:6.1f}s] blurred={blurred} -> {v.model_dump() if v else None}")
        if not v or not v.issue or v.confidence < MIN_CONFIDENCE:
            continue
        if args.dry_run or sb is None:
            continue

        dup = sb.rpc("nearby_signals", {"p_lat": cam["lat"], "p_lng": cam["lng"], "p_category": v.issue,
                                        "p_muni": muni, "p_radius": 50}).execute()
        if dup.data:
            print("  open signal already exists nearby, skipping")
            continue

        path = f"camera/{time.strftime('%Y-%m-%d')}/{uuid.uuid4()}.jpg"
        sb.storage.from_("photos").upload(path, jpeg, {"content-type": "image/jpeg"})
        photo_url = sb.storage.from_("photos").get_public_url(path)
        sb.table("signals").insert({
            "municipality_id": muni,
            "category_id": v.issue,
            "description": f"{v.description_bg} ({cam['name']})",
            "photo_url": photo_url,
            "lat": cam["lat"],
            "lng": cam["lng"],
            "source": "camera",
            "status": "new",
            "severity": 2,
        }).execute()
        created += 1
        print(f"  camera signal created: {v.issue}")

    cap.release()
    print(f"Done. {created} signal(s) created.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
