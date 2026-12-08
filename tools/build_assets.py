"""Build the site's task catalog, clips and results data.

Inputs (not committed):
  --meta     dir with {libero,roboeval}_episodes.parquet from the public HF repos (meta/episodes)
  --frames   dir of per-task JPEG frames fetched by fetch_clips.py (one sub-dir per task slug)
  --results  results.json extracted from the core41_20261012 evaluation snapshot (4 seeds)
Outputs (committed):
  assets/data/tasks.json, assets/data/results.json, assets/clips/<id>.mp4, assets/posters/<id>.jpg

Run: python3 -I tools/build_assets.py --meta M --frames F --results R
"""
import argparse
import json
import re
import shutil
import statistics
import subprocess
from pathlib import Path

import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parent.parent
FPS = 20
SUITES = {
    "libero_10": ("LIBERO-10", "Long-horizon"),
    "libero_90": ("LIBERO-90", "Multi-scene"),
    "libero_spatial": ("LIBERO-Spatial", "Spatial layout"),
    "libero_object": ("LIBERO-Object", "Object variation"),
    "libero_goal": ("LIBERO-Goal", "Goal variation"),
    "roboeval": ("RoboEval", "Bimanual"),
}
REPOS = {"libero": "RoboTrainerXR/iamrobot-libero-vr", "roboeval": "RoboTrainerXR/iamrobot-roboeval-vr"}


def sentence(words):
    s = words.replace("_", " ").strip()
    return s[:1].upper() + s[1:]


def describe(dataset, task):
    if dataset == "roboeval":
        words = re.sub(r"(?<!^)(?=[A-Z])", " ", task).lower()
        return "roboeval", None, sentence(words)
    suite, rest = task.split("/", 1)
    m = re.match(r"^((?:KITCHEN|LIVING_ROOM|STUDY)_SCENE(\d+))_(.*)$", rest)
    if m:
        kind = m.group(1).rsplit("_SCENE", 1)[0].replace("_", " ").title()
        return suite, f"{kind} {m.group(2)}", sentence(m.group(3))
    return suite, None, sentence(rest)


def slug(task):
    return re.sub(r"[^a-z0-9]+", "-", task.lower()).strip("-")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", type=Path, required=True)
    ap.add_argument("--frames", type=Path, required=True)
    ap.add_argument("--results", type=Path, required=True)
    ap.add_argument("--skip-media", action="store_true")
    a = ap.parse_args()

    res = json.loads(a.results.read_text())
    by_name = {t["task"]: t for t in res["tasks"]}
    arm_keys = [x["key"] for x in res["arms"]]

    clips, posters = ROOT / "assets/clips", ROOT / "assets/posters"
    clips.mkdir(parents=True, exist_ok=True)
    posters.mkdir(parents=True, exist_ok=True)

    tasks = []
    for dataset in ("libero", "roboeval"):
        rows = pq.read_table(a.meta / f"{dataset}_episodes.parquet",
                             columns=["episode_index", "tasks", "length"]).to_pylist()
        grouped = {}
        for r in rows:
            grouped.setdefault(r["tasks"][0], []).append(r)
        for task, eps in sorted(grouped.items()):
            suite, scene, instruction = describe(dataset, task)
            lengths = [e["length"] for e in eps]
            med = statistics.median_low(lengths)
            clip_ep = next(e for e in sorted(eps, key=lambda e: e["episode_index"]) if e["length"] == med)
            tid = slug(task)
            item = {
                "id": tid, "task_id": task, "dataset": dataset, "repo": REPOS[dataset],
                "suite": suite, "suite_label": SUITES[suite][0], "suite_note": SUITES[suite][1],
                "scene": scene, "instruction": instruction,
                "episodes": len(eps), "frames": sum(lengths),
                "mean_seconds": round(sum(lengths) / len(lengths) / FPS, 1),
                "clip": {"episode_index": clip_ep["episode_index"], "seconds": round(clip_ep["length"] / FPS, 1),
                         # fetch_clips.py samples min(90, ceil(len/2)) frames; the site plays them at 10 fps
                         "speed": round((clip_ep["length"] / FPS) / (min(90, -(-clip_ep["length"] // 2)) / 10), 1)},
            }
            name = task.split("/", 1)[1] if "/" in task else task
            if suite == "libero_90" and name in by_name:
                r = by_name[name]
                item["results"] = {k: r[k] for k in arm_keys}
                item["covered"] = r["covered"]
            if not a.skip_media:
                src = a.frames / task.replace("/", "__")
                frames = sorted(src.glob("*.jpg"))
                if not frames:
                    print("MISSING frames", task)
                else:
                    vf = ("hflip,vflip," if dataset == "libero" else "") + "scale=256:256:flags=lanczos"
                    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", "10", "-i", str(src / "%04d.jpg"),
                                    "-vf", vf, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-preset", "slow",
                                    "-movflags", "+faststart", "-an", str(clips / f"{tid}.mp4")], check=True)
                    mid = frames[int(len(frames) * 0.55)]
                    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mid), "-vf", vf, "-q:v", "4",
                                    str(posters / f"{tid}.jpg")], check=True)
            tasks.append(item)

    # Results payload for the results page: arms + per-task matrix (LIBERO-90 only, all 90 tasks).
    out_res = {k: res[k] for k in ("source", "protocol", "arms")}
    slugs = {t["task_id"].split("/", 1)[1]: t["id"] for t in tasks if t["suite"] == "libero_90"}
    out_res["tasks"] = []
    for t in res["tasks"]:
        suite, scene, instruction = describe("libero", "libero_90/" + t["task"])
        out_res["tasks"].append({"name": t["task"], "id": slugs.get(t["task"]), "scene": scene,
                                 "instruction": instruction, "covered": t["covered"],
                                 **{k: t[k] for k in arm_keys}})
    data = ROOT / "assets/data"
    data.mkdir(parents=True, exist_ok=True)
    (data / "tasks.json").write_text(json.dumps({"tasks": tasks}, separators=(",", ":")))
    (data / "results.json").write_text(json.dumps(out_res, separators=(",", ":")))
    print(len(tasks), "tasks;", sum("results" in t for t in tasks), "with results;", len(out_res["tasks"]), "result rows")


if __name__ == "__main__":
    main()
