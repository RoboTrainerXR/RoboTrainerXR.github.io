"""Build one short animated clip per task from the public I Am Robot datasets.

For each task, picks the median-length episode, downloads every STEP-th camera
frame through the Hugging Face dataset-viewer rows API, and writes
  <out>/frames/<slug>/NNNN.jpg   (raw frames, untrusted downloads)
  <out>/tasks.json               (per-task stats + chosen episode)
Usage: python3 -I fetch_clips.py <meta_dir> <out_dir> [--only N]
"""
import json
import statistics
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow.parquet as pq

DATASETS = {
    "libero": ("RoboTrainerXR/iamrobot-libero-vr", "observation.images.agentview"),
    "roboeval": ("RoboTrainerXR/iamrobot-roboeval-vr", "observation.images.cam_external"),
}
STEP = 2          # 20 fps -> 10 fps
MAX_FRAMES = 90   # cap clip at ~9 s
API = "https://datasets-server.huggingface.co/rows"


def backoff(e, i):
    wait = 3 + 4 * i
    if isinstance(e, urllib.error.HTTPError) and e.code == 429:
        wait = max(int(e.headers.get("Retry-After") or 0), 30 + 15 * i)
    time.sleep(min(wait, 300))


def get_json(url, tries=12):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            err = e
            backoff(e, i)
    raise err


def fetch(url, path, tries=10):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                data = r.read()
            path.write_bytes(data)
            return
        except Exception as e:  # noqa: BLE001
            backoff(e, i)
    raise RuntimeError(f"failed {url[:80]}")


def slug(task):
    return task.replace("/", "__")


def main():
    meta, out = Path(sys.argv[1]), Path(sys.argv[2])
    only = int(sys.argv[sys.argv.index("--only") + 1]) if "--only" in sys.argv else None
    (out / "frames").mkdir(parents=True, exist_ok=True)
    manifest = []
    for name, (repo, cam) in DATASETS.items():
        t = pq.read_table(meta / f"{name}_episodes.parquet",
                          columns=["episode_index", "tasks", "length", "dataset_from_index", "dataset_to_index"]).to_pylist()
        by_task = {}
        for e in t:
            by_task.setdefault(e["tasks"][0], []).append(e)
        for task, eps in sorted(by_task.items()):
            lengths = [e["length"] for e in eps]
            med = statistics.median_low(lengths)
            ep = next(e for e in sorted(eps, key=lambda e: e["episode_index"]) if e["length"] == med)
            manifest.append({
                "dataset": name, "repo": repo, "task": task, "episodes": len(eps),
                "frames": sum(lengths), "mean_len": round(sum(lengths) / len(lengths), 1),
                "clip_episode": ep["episode_index"], "clip_len": ep["length"],
                "clip_from": ep["dataset_from_index"], "camera": cam,
            })
    if only:
        manifest = manifest[:only]

    def do_task(m):
        try:
            return _do_task(m)
        except Exception as e:  # noqa: BLE001
            return m["task"], f"FAILED {type(e).__name__}: {e}"

    def _do_task(m):
        d = out / "frames" / slug(m["task"])
        d.mkdir(exist_ok=True)
        n = min(MAX_FRAMES, (m["clip_len"] + STEP - 1) // STEP)
        want = sorted({m["clip_from"] + round(i * (m["clip_len"] - 1) / max(n - 1, 1)) for i in range(n)})
        m["clip_frames"] = len(want)
        m["clip_speed"] = round((m["clip_len"] / len(want)) / STEP, 2)  # playback speed vs 10 fps real time
        if len(list(d.glob("*.jpg"))) == len(want):
            return m["task"], "cached"
        srcs = {}
        lo = want[0]
        while lo <= want[-1]:
            q = urllib.parse.urlencode({"dataset": m["repo"], "config": "default", "split": "train",
                                        "offset": lo, "length": 100})
            rows = get_json(f"{API}?{q}")["rows"]
            for r in rows:
                idx = r["row_idx"]
                if idx in want:
                    srcs[idx] = r["row"][m["camera"]]["src"]
            lo += 100
        for n, idx in enumerate(want):
            fetch(srcs[idx], d / f"{n:04d}.jpg")
        return m["task"], len(want)

    with ThreadPoolExecutor(2) as ex:
        for task, res in ex.map(do_task, manifest):
            print(res, task, flush=True)
    (out / "tasks.json").write_text(json.dumps(manifest, indent=1))


if __name__ == "__main__":
    main()
