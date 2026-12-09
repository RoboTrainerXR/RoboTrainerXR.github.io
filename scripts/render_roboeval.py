"""Re-render recorded RoboEval VR runs from their saved per-frame qpos (no physics stepping).
usage: python render_roboeval.py SRC_JSON OUTDIR ID:TASK:NFRAMES [...]  (env: RES, CAM)"""
import os, sys, json, subprocess
from pathlib import Path
R = Path("/mnt/robotics-data/ben/exports/roboeval-challenge-alignment-20261026")
sys.path[:0] = [str(R / "official"), str(R / "batch-b")]
import numpy as np, mujoco
from PIL import Image
import pr_reset_candidate as h
from roboeval.envs import lift_pot, lift_tray, pack_objects, stack_books
from roboeval.action_modes import JointPositionActionMode
from roboeval.utils.observation_config import CameraConfig, ObservationConfig
_RInit = mujoco.Renderer.__init__
def _rinit(self, model, height=240, width=320, *a, **k):
    model.vis.global_.offheight = max(model.vis.global_.offheight, height)
    model.vis.global_.offwidth = max(model.vis.global_.offwidth, width)
    _RInit(self, model, height, width, *a, **k)
mujoco.Renderer.__init__ = _rinit
RES = int(os.environ.get("RES", "512")); CAM = os.environ.get("CAM", "external")
src = json.load(open(sys.argv[1])); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
info = {}
for spec in sys.argv[3:]:
    eid, task, nframes = spec.split(":"); nframes = int(nframes)
    root = Path(src[eid]); cfg = json.load(open(root / "configuration.json"))
    cap = next(v for v in cfg.values() if isinstance(v, dict) and "initial_state_json" in v)
    ini = cap["initial_state_json"]; ini = json.loads(ini) if isinstance(ini, str) else ini
    mod = next(m for m in (lift_pot, lift_tray, pack_objects, stack_books) if hasattr(m, task))
    np.random.seed(0)
    env = getattr(mod, task)(action_mode=JointPositionActionMode(absolute=False, floating_base=True, floating_dofs=[], ee=True),
        observation_config=ObservationConfig(cameras=[CameraConfig(name=CAM, resolution=(RES, RES))], proprioception=True),
        control_frequency=20, start_seed=0)
    ph = env.mojo.physics; m, d = ph.model.ptr, ph.data.ptr
    sig_ok = h.digest(h.model_signature(m)) == ini["model_signature"][0]
    h.reset(env, ini["seed"]); h.load_state(ph, ini["simulation"])
    frames = [json.load(open(root / "initial-frame.json"))]
    with open(root / "states.jsonl") as fh:
        for line in fh:
            frames.append(json.loads(json.loads(line)["native_frame_json"]))
    frames = frames[: nframes + 1]
    fdir = out / eid; fdir.mkdir(exist_ok=True); err = 0.0
    for i, f in enumerate(frames):
        f = f.get("frame", f) if "qpos" not in f else f
        d.qpos[:] = np.asarray(f["qpos"]); d.qvel[:] = 0; mujoco.mj_forward(m, d)
        if "body_positions" in f:
            err = max(err, float(np.max(np.abs(d.xpos.ravel() - np.asarray(f["body_positions"])))))
        img = env.get_observation()["rgb_" + CAM].transpose(1, 2, 0)
        Image.fromarray(img).save(fdir / f"{i:04d}.png")
    env.close()
    info[eid] = dict(task=task, frames=len(frames), signature_match=sig_ok, max_body_pos_err_m=err, res=RES, cam=CAM)
    print(eid, info[eid], flush=True)
json.dump(info, open(out / "info.json", "w"), indent=1)
