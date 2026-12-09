#!/usr/bin/env python3
"""Build the home page's 3D replays: one .viser file per picked VR demo,
plus assets/data/replays.json (posters are taken afterwards in a browser).

    python build_3d_replays.py DATA_ROOT [--only NNN ...]

DATA_ROOT holds the raw package folders `readable/NNN/<episode>` and
`resources/NNN/<hash>` (from the BEN134 VR recordings). Picks are the
episode a third of the way up each task's successful runs sorted by
length: fluent, not the single fastest.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
PICKS = [  # task number, LIBERO task id, episode id (one per suite / room type)
    ("010", "libero_goal/open_the_top_drawer_and_put_the_bowl_inside", "5ab9c69e-1ac8-412f-88bf-21c1416e5592"),
    ("129", "libero_10/KITCHEN_SCENE6_put_the_yellow_and_white_mug_in_the_microwave_and_close_it", "56180a5a-7ae0-4495-8057-6c48e699af66"),
    ("122", "libero_10/LIVING_ROOM_SCENE1_put_both_the_alphabet_soup_and_the_cream_cheese_box_in_the_basket", "81a7d46d-7bc7-4c11-90bb-234a1c712424"),
    ("101", "libero_90/STUDY_SCENE3_pick_up_the_book_and_place_it_in_the_front_compartment_of_the_caddy", "3504dcbf-77b5-4ea3-89ed-26a941bc9c3d"),
    ("118", "libero_90/LIVING_ROOM_SCENE4_stack_the_left_bowl_on_the_right_bowl_and_place_them_in_the_tray", "2d7d9d92-146b-4a2f-9ef8-d661c0430d1f"),
    ("011", "libero_object/pick_up_the_cream_cheese_and_place_it_in_the_basket", "dd5e033c-e735-4862-8aa7-82974bee4b57"),
    ("021", "libero_spatial/pick_up_the_black_bowl_from_table_center_and_place_it_on_the_plate", "633ecadf-0de9-48c2-9fe0-bdad07eeeced"),
    ("007", "libero_goal/put_the_wine_bottle_on_the_rack", "0c519a9d-f1ec-4dff-ab2d-b79b18a5b68a"),
]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("data", type=Path)
    p.add_argument("--only", nargs="*")
    a = p.parse_args()
    tasks = {t["task_id"]: t for t in json.loads((SITE / "assets/data/tasks.json").read_text())["tasks"]}
    out_json = SITE / "assets/data/replays.json"
    old = {r["task_id"]: r for r in json.loads(out_json.read_text())["replays"]} if out_json.exists() else {}
    reps = []
    for num, task_id, ep in PICKS:
        slug = tasks[task_id]["id"]
        if a.only == ["operator"]:  # refresh operator tracks only, keep the replays
            r0 = dict(old[task_id])
            subprocess.run([sys.executable, "-I", str(SITE / "scripts/export_operator.py"), str(a.data / "readable" / num / ep), str(SITE / "assets/3d" / f"{slug}.operator.json")], check=True)
            r0["operator"] = f"assets/3d/{slug}.operator.json"
            reps.append(r0)
            continue
        if a.only and num not in a.only:
            if task_id in old:
                reps.append(old[task_id])
            continue
        res = next((a.data / "resources" / num).iterdir())
        out = SITE / "assets/3d" / f"{slug}.viser"
        r = subprocess.run(
            [sys.executable, "-I", str(SITE / "scripts/record_3d.py"), str(res), str(a.data / "readable" / num / ep), str(out)],
            capture_output=True, text=True,
        )
        if r.returncode:
            sys.exit(r.stderr)
        info = json.loads(r.stdout.strip().splitlines()[-1])
        op = subprocess.run(
            [sys.executable, "-I", str(SITE / "scripts/export_operator.py"), str(a.data / "readable" / num / ep), str(SITE / "assets/3d" / f"{slug}.operator.json")],
            capture_output=True, text=True,
        )
        if op.returncode:
            sys.exit(op.stderr)
        print(num, slug, info["bytes"] // 1000, "kB", info["seconds"], "s")
        reps.append({
            "task_id": task_id, "episode": ep, "file": f"{slug}.viser", "camera": info["camera"],
            "seconds": info["seconds"], "poster": f"assets/3d/{slug}.webp",
            "operator": f"assets/3d/{slug}.operator.json",
        })
    out_json.write_text(json.dumps({"source": "BEN134 VR recordings (body poses per 20 Hz frame)", "replays": reps}, indent=1) + "\n")


if __name__ == "__main__":
    main()
