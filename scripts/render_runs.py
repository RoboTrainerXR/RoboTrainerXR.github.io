"""Re-render recorded VR runs at high resolution from their saved MuJoCo states.
Usage: python render_runs.py PKGROOT clip_ids.json raw_index.json OUTDIR [name ...]
No simulation: each output frame sets qpos to the recording (interpolated in sim time) and calls mj_forward."""
import json, math, os, subprocess, sys, glob
import numpy as np, mujoco
from PIL import Image

root, ids_p, raw_p, out = sys.argv[1:5]
only = set(sys.argv[5:])
ids = json.load(open(ids_p)); raw = {r["episode_id"]: r for r in json.load(open(raw_p))}

def interp_qpos(m, q0, q1, a):
    q = (1 - a) * q0 + a * q1
    for j in range(m.njnt):
        t, adr = m.jnt_type[j], m.jnt_qposadr[j]
        if t == mujoco.mjtJoint.mjJNT_FREE: s = slice(adr + 3, adr + 7)
        elif t == mujoco.mjtJoint.mjJNT_BALL: s = slice(adr, adr + 4)
        else: continue
        a0, a1 = q0[s], q1[s].copy()
        if np.dot(a0, a1) < 0: a1 = -a1
        v = (1 - a) * a0 + a * a1; q[s] = v / np.linalg.norm(v)
    return q

def render(name, job):
    r = raw[job["uuid"]]; pkg = r["pkg"]
    xml = glob.glob(f"{root}/{pkg}/reproduction/resources/{r['task_number']}/*/model.xml")[0]
    frames = [json.loads(l) for l in open(f"{root}/{pkg}/data/{r['readable_path']}/frames.jsonl")]
    ts = np.array([f["sim_time_seconds"] for f in frames]); Q = np.array([f["qpos"] for f in frames])
    m = mujoco.MjModel.from_xml_path(xml)
    hero = name == "__hero__"
    m.vis.global_.offwidth = m.vis.global_.offheight = 1024
    bp0 = np.array(frames[0]["body_poses"]).reshape(-1, 7); assert bp0.shape == (m.nbody, 7), (bp0.shape, m.nbody)
    for b in range(1, m.nbody):   # fixtures are placed at reset; pin jointless world children to their recorded poses
        if m.body_jntnum[b] == 0 and m.body_parentid[b] == 0:
            m.body_pos[b] = bp0[b, :3]; m.body_quat[b] = bp0[b, 3:]
    d = mujoco.MjData(m)
    assert Q.shape[1] == m.nq, (Q.shape, m.nq)
    d.qpos[:] = Q[0]; mujoco.mj_forward(m, d)
    err = float(np.abs(d.xpos[1:] - bp0[1:, :3]).max())
    dur = float(ts[-1])
    if hero:
        times = np.arange(0, dur + 1e-6, 0.025); speed = 0.5
    else:
        n = int(math.floor(dur / 0.1)) + 1
        if n <= 90: times = np.arange(n) * 0.1; speed = 1.0
        else: times = np.linspace(0, dur, 90); speed = round(dur / 9.0, 1)
    opt = mujoco.MjvOption(); opt.geomgroup[0] = 0
    for g in range(6): opt.sitegroup[g] = 0
    cams = [("agent", "agentview", 1024 if hero else 512)] + ([("wrist", "robot0_eye_in_hand", 384)] if hero else [])
    od = f"{out}/{name}"
    for tag, cam, px in cams:
        os.makedirs(f"{od}/{tag}", exist_ok=True)
        rr = mujoco.Renderer(m, px, px)
        for k, t in enumerate(times):
            i = int(np.clip(np.searchsorted(ts, t, side="right") - 1, 0, len(ts) - 2))
            a = float(np.clip((t - ts[i]) / max(ts[i + 1] - ts[i], 1e-9), 0, 1))
            d.qpos[:] = interp_qpos(m, Q[i], Q[i + 1], a); mujoco.mj_forward(m, d)
            rr.update_scene(d, camera=cam, scene_option=opt)
            Image.fromarray(rr.render()).save(f"{od}/{tag}/{k:04d}.jpg", quality=93)
        rr.close()
        fps = 20 if hero else 10
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(fps), "-i", f"{od}/{tag}/%04d.jpg",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24" if hero else "27", "-preset", "slow",
                        "-movflags", "+faststart", "-an", f"{od}/{tag}.mp4"], check=True)
        mid = int(len(times) * (0.0 if hero else 0.55))
        Image.open(f"{od}/{tag}/{mid:04d}.jpg").save(f"{od}/{tag}-poster.jpg", quality=86)
    info = {"name": name, "uuid": job["uuid"], "raw_frames": len(frames), "raw_seconds": round(dur + 0.05, 2),
            "rendered_frames": len(times), "speed": speed, "pose_err_m": round(err, 5)}
    if hero:
        tcp = np.array([f["tcp_pose"][:3] for f in frames]); dp = np.diff(tcp, axis=0, prepend=tcp[:1])
        dp = dp / (np.abs(dp).max() / 0.9)
        info["hero"] = {"hz": 20 * speed, "action": np.round(dp, 3).tolist(),
                        "closed": [bool(f["action"][7] > 0.5) for f in frames]}
    json.dump(info, open(f"{od}/info.json", "w"))
    return info

for name, job in ids.items():
    if only and name not in only: continue
    if os.path.exists(f"{out}/{name}/info.json"): continue
    try: print(json.dumps(render(name, job)), flush=True)
    except Exception as e: print("FAIL", name, repr(e), flush=True)
