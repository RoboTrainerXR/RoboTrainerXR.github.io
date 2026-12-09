#!/usr/bin/env python3
"""Export the headset operator's tracked motion for one VR demonstration.

    python export_operator.py EPISODE_DIR OUT.json

Reads `player_inputs.jsonl` (Quest head + both Touch controllers, every
input update) and `frames.jsonl` (20 Hz robot frames, each tagged with the
input sample it used). Output times are on the robot/simulation clock, so
they line up with the .viser replay's timeline (frame k = k / 20 s).

Poses are converted from Unity's tracking space (left-handed, y up) to a
right-handed y-up frame, turned so the player faces -z, and centred on the
player's starting head position (eye height set to a standing 1.6 m). Only head and hands
are measured; any body drawn around them is an estimate.
"""
import json
import sys
from pathlib import Path

import numpy as np

STANDING_EYE = 1.6  # metres (players stand); only the vertical placement is normalised, head-hand geometry is kept


def quat_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ])


def to_rh(p, q):
    """Unity (left-handed) -> right-handed y-up: flip z."""
    return np.array([p["x"], p["y"], -p["z"]]), np.array([-q["x"], -q["y"], q["z"], q["w"]])


def main():
    ep, out = Path(sys.argv[1]), Path(sys.argv[2])
    inputs = [json.loads(l) for l in (ep / "player_inputs.jsonl").open() if l.strip()]
    frames = [json.loads(l) for l in (ep / "frames.jsonl").open() if l.strip()]
    by_seq = {r["input_sequence"]: r for r in inputs}

    # clock: anchor each robot frame's input sample time to its sim time, interpolate between
    anchors = [(by_seq[f["input_sequence"]]["time_seconds"], f["sim_time_seconds"]) for f in frames if f["input_sequence"] in by_seq]
    ta, ts = np.array(anchors).T
    t0, t1 = ta[0], ta[-1]
    rows = [r for r in inputs if t0 - 1e-6 <= r["time_seconds"] <= t1 + 1e-6]

    def pose(r, key):
        d = r[key] if key == "head" else r[key]["device"]
        return to_rh(d["position"], d["rotation"])

    # face -z: yaw from the mean head forward (head looks along -z in right-handed y-up)
    fwd = []
    for r in rows:
        _, q = pose(r, "head")
        x, y, z, w = q
        f = -np.array([2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)])
        fwd.append(f)
    f = np.mean(fwd, axis=0)
    yaw = np.arctan2(-f[0], -f[2])  # rotation that brings f onto -z is -yaw about y
    c, s = np.cos(-yaw), np.sin(-yaw)
    Ry = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    qy = np.array([0, np.sin(-yaw / 2), 0, np.cos(-yaw / 2)])
    h0, _ = pose(rows[0], "head")
    origin = Ry @ h0
    # the Quest floor level differs between sessions; stand every player at the same eye height
    origin[1] = float(np.median([pose(r, "head")[0][1] for r in rows])) - STANDING_EYE

    def P(p):
        return Ry @ p - origin

    def Q(q):
        return quat_mul(qy, q)

    out_rows = []
    for r in rows:
        t = float(np.interp(r["time_seconds"], ta, ts))
        rec = [round(t, 3)]
        for key in ("head", "left", "right"):
            p, q = pose(r, key)
            rec += [round(float(v), 4) for v in P(p)] + [round(float(v), 4) for v in Q(q)]
        for hand in ("left", "right"):
            rec += [round(float(r[hand]["trigger"]["value"]), 3), round(float(r[hand]["grip"]["value"]), 3)]
        out_rows.append(rec)

    meta = json.loads((ep / "player_manifest.json").read_text()) if (ep / "player_manifest.json").exists() else {}
    doc = {
        "fields": "t, head xyz+xyzw, left xyz+xyzw, right xyz+xyzw, left trigger, left grip, right trigger, right grip",
        "frame": "right-handed, y up, metres; player faces -z; eye height normalised to 1.6 m (standing)",
        "source": "player_inputs.jsonl (Quest head + Touch controllers), timed on the simulation clock",
        "end_reason": meta.get("end_reason"),
        "rows": out_rows,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, separators=(",", ":")))
    hy = [r[2] for r in out_rows]
    print(json.dumps({"out": str(out), "rows": len(out_rows), "seconds": out_rows[-1][0], "head_y": [round(min(hy), 2), round(max(hy), 2)]}))


if __name__ == "__main__":
    main()
