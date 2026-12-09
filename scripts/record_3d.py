#!/usr/bin/env python3
"""Turn one RoboTrainerXR VR demonstration into a .viser 3D replay.

Each recorded frame already stores the world pose of every MuJoCo body
(`body_poses`, xyz + wxyz in model body order), so no simulation is run:
the scene's visual geometry is built once from the task's `model.xml`
and the recorded poses are played back. The output plays in viser's
static client (free camera, no server).

    python record_3d.py RESOURCE_DIR EPISODE_DIR OUT.viser [options]

    RESOURCE_DIR  task scene folder with model.xml (reproduction/resources/NNN/<hash>)
    EPISODE_DIR   readable episode folder with frames.jsonl + producer_contract.json

Size control: only visual geoms (group 1) are drawn, untextured meshes
above --max-tris triangles are decimated, and textures are capped at
--tex px. A glowing trail shows the gripper path as the player drove it.
"""
from __future__ import annotations

import argparse
import io
import json
import sys
from pathlib import Path

import mujoco
import numpy as np
import trimesh
import viser
from PIL import Image

import mjviser.conversions as conv

VISUAL_GROUP = 1


def shrink_texture(mesh: trimesh.Trimesh, cap: int) -> None:
    vis = mesh.visual
    if not isinstance(vis, trimesh.visual.TextureVisuals):
        return
    mat = vis.material
    img = getattr(mat, "baseColorTexture", None) or getattr(mat, "image", None)
    if img is None:
        return
    img = img.copy()
    img.thumbnail((cap, cap))
    if img.mode in ("RGBA", "LA") and np.asarray(img)[..., -1].min() == 255:
        img = img.convert("RGB")
    if img.mode == "RGB":  # re-encode as JPEG so the GLB embeds a small image
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=82)
        buf.seek(0)
        img = Image.open(buf)
        img.load()
        img.format = "JPEG"
    if hasattr(mat, "baseColorTexture"):
        mat.baseColorTexture = img
    else:
        mat.image = img


def decimate(mesh: trimesh.Trimesh, max_tris: int, detail: float) -> trimesh.Trimesh:
    if len(mesh.faces) <= max_tris or isinstance(mesh.visual, trimesh.visual.TextureVisuals):
        return mesh
    import fast_simplification

    color = None
    if isinstance(mesh.visual, trimesh.visual.ColorVisuals):
        vc = mesh.visual.vertex_colors
        if vc is not None and len(vc):
            color = vc[0]
    mesh = mesh.copy()
    mesh.merge_vertices()  # split vertices make the simplifier tear the surface apart
    v, f = fast_simplification.simplify(
        np.asarray(mesh.vertices, np.float32), np.asarray(mesh.faces), target_reduction=1 - detail
    )
    out = trimesh.Trimesh(v, f, process=False)
    if color is not None:
        out.visual.vertex_colors = np.tile(color, (len(v), 1))
    return out


def body_meshes(m: mujoco.MjModel, body: int, args) -> list[trimesh.Trimesh]:
    geoms = [
        g for g in range(m.ngeom)
        if m.geom_bodyid[g] == body and m.geom_group[g] == VISUAL_GROUP and m.geom_rgba[g][3] > 0
        and "wall" not in (m.geom(g).name or "")  # open room: walls only block the orbit camera
    ]
    if not geoms:
        return []
    out = []
    for group in conv.group_geoms_by_visual_compat(m, geoms):
        mesh = conv.merge_geoms(m, group)
        shrink_texture(mesh, args.tex)
        out.append(decimate(mesh, args.max_tris, args.detail))
    return out


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("resource", type=Path)
    p.add_argument("episode", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--every", type=int, default=1, help="keep one recorded frame in N (frames are 20 Hz)")
    p.add_argument("--tex", type=int, default=512)
    p.add_argument("--max-tris", type=int, default=3000)
    p.add_argument("--detail", type=float, default=0.25)
    p.add_argument("--hold", type=float, default=1.2, help="seconds to hold the final frame")
    p.add_argument("--azimuth", type=float, default=35.0, help="camera angle from the front (deg)")
    p.add_argument("--distance", type=float, default=0.95, help="camera distance (m)")
    p.add_argument("--elevation", type=float, default=33.0, help="camera elevation (deg)")
    a = p.parse_args()

    m = mujoco.MjModel.from_xml_path(str(a.resource / "model.xml"))
    contract = json.loads((a.episode / "producer_contract.json").read_text())
    names = contract["body_names"]
    if len(names) != m.nbody or any(names[i] != m.body(i).name for i in range(m.nbody)):
        sys.exit("body order in the recording does not match model.xml")

    frames = [json.loads(l) for l in (a.episode / "frames.jsonl").open() if l.strip()]
    poses = np.array([f["body_poses"] for f in frames], np.float64).reshape(len(frames), m.nbody, 7)
    tcp = np.array([f["tcp_pose"][:3] for f in frames])
    hz = float(contract.get("timing", {}).get("frame_hz", 20)) or 20.0

    server = viser.ViserServer(host="127.0.0.1", port=0, verbose=False)
    scene = server.scene
    scene.set_up_direction("+z")
    scene.configure_default_lights()

    moving = np.ptp(poses[:, :, :3], axis=0).max(axis=1) > 1e-6
    moving |= np.ptp(poses[:, :, 3:], axis=0).max(axis=1) > 1e-6
    handles: dict[int, viser.FrameHandle] = {}
    ntri = 0
    for b in range(m.nbody):
        meshes = body_meshes(m, b, a)
        if not meshes:
            continue
        name = f"/b{b}"
        frame = scene.add_frame(
            name, show_axes=False, position=poses[0, b, :3], wxyz=poses[0, b, 3:]
        )
        for k, mesh in enumerate(meshes):
            ntri += len(mesh.faces)
            scene.add_mesh_trimesh(f"{name}/m{k}", mesh)
        if moving[b]:
            handles[b] = frame

    # Gripper path: a faint full trail plus a bright marker that follows it.
    scene.add_spline_catmull_rom(
        "/trail", tcp[:: max(1, a.every)], color=(255, 122, 69), line_width=3.0
    )
    marker = scene.add_icosphere("/tip", radius=0.012, color=(255, 122, 69), position=tcp[0])

    ser = server.get_scene_serializer()
    idx = list(range(0, len(frames), a.every))
    if idx[-1] != len(frames) - 1:
        idx.append(len(frames) - 1)
    dt = a.every / hz
    for i in idx:
        for b, h in handles.items():
            h.position = poses[i, b, :3]
            h.wxyz = poses[i, b, 3:]
        marker.position = tcp[i]
        ser.insert_sleep(dt)
    ser.insert_sleep(a.hold)
    data = ser.serialize()
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_bytes(data)
    server.stop()

    # Default view: oblique from the front-right, aimed at the middle of the gripper path.
    look = (tcp.min(0) + tcp.max(0)) / 2
    look[2] = min(look[2], tcp[:, 2].min() + 0.08)
    az, el = np.radians(a.azimuth), np.radians(a.elevation)
    cam = look + a.distance * np.array([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)])
    fmt = lambda v: ",".join(f"{x:.3f}" for x in v)
    print(json.dumps({
        "camera": f"&initialCameraPosition={fmt(cam)}&initialCameraLookAt={fmt(look)}",
        "out": str(a.out), "bytes": len(data), "frames": len(idx), "seconds": round(len(idx) * dt, 2),
        "moving_bodies": len(handles), "triangles": ntri,
    }))


if __name__ == "__main__":
    main()
