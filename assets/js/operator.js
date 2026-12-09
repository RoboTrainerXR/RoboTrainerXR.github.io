/* RoboTrainerXR: the headset operator, rebuilt from tracking data.
   Head and both Touch controllers are measured (player_inputs.jsonl);
   the torso, arms and seated legs around them are an estimate.
   mount(host, url, clock) draws into host and follows clock() (seconds on the
   replay timeline), so it stays in step with the 3D replay beside it. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const BRAND = new THREE.Color('#ff7a45');
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat(color, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, extra || {})); }

/* a rounded limb between two points: a cylinder plus a ball at each end */
function limb(r, m) {
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16), m);
  const b0 = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), m), b1 = b0.clone();
  [cyl, b0, b1].forEach(o => { o.castShadow = true; g.add(o); });
  g.userData = { cyl, b0, b1 };
  return g;
}
const UP = V(0, 1, 0);
function place(l, a, b) {
  const { cyl, b0, b1 } = l.userData, d = new THREE.Vector3().subVectors(b, a), len = Math.max(d.length(), 1e-4);
  cyl.position.copy(a).addScaledVector(d, 0.5);
  cyl.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
  cyl.scale.y = len; b0.position.copy(a); b1.position.copy(b);
}

/* two-bone IK: elbow from shoulder S to hand H, bending toward pole */
function elbow(S, H, l1, l2, pole) {
  const d = new THREE.Vector3().subVectors(H, S); let L = d.length();
  L = Math.min(L, l1 + l2 - 1e-3); const dir = d.clone().normalize();
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  return S.clone().addScaledVector(dir, a).addScaledVector(p, h);
}

function controller(side) {
  const g = new THREE.Group();
  const shell = mat('#2a3038', { roughness: 0.4 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.11, 18), shell);
  handle.rotation.x = -0.45; handle.position.set(0, -0.035, 0.03); g.add(handle);
  const ringMat = mat('#323944', { emissive: BRAND, emissiveIntensity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.007, 10, 36), ringMat);
  ring.rotation.x = 0.35; ring.position.set(side * 0.012, 0.03, -0.015); g.add(ring);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 24), shell);
  face.position.set(0, 0.012, 0.01); g.add(face);
  const trig = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.012), mat('#11151b', { emissive: BRAND, emissiveIntensity: 0 }));
  trig.position.set(0, -0.01, -0.03); g.add(trig);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { ringMat, trigMat: trig.material, handleMat: handle.material };
  return g;
}

export function mount(host, url, clock) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 20);

  scene.add(new THREE.HemisphereLight('#ffffff', '#c9ced6', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(1.2, 3, -1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 6 });
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.15, 96), new THREE.MeshBasicMaterial({ color: '#d2d8e0' }));
  rim.rotation.x = -Math.PI / 2; rim.position.y = 0.001; scene.add(rim);

  const skin = mat('#e4e7ec'), cloth = mat('#c9cfd8'), dark = mat('#11151b', { roughness: 0.25 }), white = mat('#f7f8fa', { roughness: 0.35 });
  /* body (estimated) */
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.092, 32, 20), skin); head.castShadow = true; scene.add(head);
  const hmd = new THREE.Group(); scene.add(hmd);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.105, 0.085), white); shell.position.z = -0.065; hmd.add(shell);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.085, 0.01), dark); visor.position.z = -0.109; hmd.add(visor);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 40), dark); strap.rotation.x = Math.PI / 2; strap.position.set(0, 0.0, 0.04); hmd.add(strap);
  hmd.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const neck = limb(0.04, skin), torso = limb(0.13, cloth), hips = limb(0.12, cloth);
  const arms = { L: [limb(0.042, cloth), limb(0.036, skin)], R: [limb(0.042, cloth), limb(0.036, skin)] };
  const legs = { L: [limb(0.06, cloth), limb(0.05, cloth)], R: [limb(0.06, cloth), limb(0.05, cloth)] };
  const hands = { L: new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 12), skin), R: new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 12), skin) };
  [neck, torso, hips, ...arms.L, ...arms.R, ...legs.L, ...legs.R, hands.L, hands.R].forEach(m => { m.castShadow = true; scene.add(m); });
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), mat('#aeb6c1')); stool.castShadow = stool.receiveShadow = true; scene.add(stool);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 12), mat('#aeb6c1')); scene.add(post);
  const ctl = { L: controller(-1), R: controller(1) }; scene.add(ctl.L, ctl.R);
  /* faint path of the driving hand */
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: BRAND, transparent: true, opacity: 0.55 }));
  scene.add(trail);

  let rows = null, alive = true, yawView = 0.62, drag = null;
  const target = V(0, 0.78, -0.12);
  function aim() {
    const r = 2.45;
    cam.position.set(target.x + r * Math.sin(yawView), 1.32, target.z - r * Math.cos(yawView));
    cam.lookAt(target);
  }
  host.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: yawView }; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => { if (drag) { yawView = drag.y - (e.clientX - drag.x) * 0.01; aim(); } });
  host.addEventListener('pointerup', () => { drag = null; });

  function resize() { const w = W(), h = H(); renderer.setSize(w, h, false); cam.aspect = w / Math.max(h, 1); cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host); resize(); aim();

  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function sample(t) {
    let lo = 0, hi = rows.length - 1;
    if (t <= rows[0][0]) return rows[0];
    if (t >= rows[hi][0]) return rows[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m][0] <= t) lo = m; else hi = m; }
    const a = rows[lo], b = rows[hi], k = (t - a[0]) / (b[0] - a[0]);
    const out = a.map((v, i) => v + (b[i] - v) * k);
    for (const o of [4, 11, 18]) { /* slerp quaternions */
      qa.set(a[o], a[o + 1], a[o + 2], a[o + 3]); qb.set(b[o], b[o + 1], b[o + 2], b[o + 3]); qa.slerp(qb, k);
      out[o] = qa.x; out[o + 1] = qa.y; out[o + 2] = qa.z; out[o + 3] = qa.w;
    }
    return out;
  }

  const hq = new THREE.Quaternion(), tmp = V(0, 0, 0);
  function pose(s) {
    const hp = V(s[1], s[2], s[3]); hq.set(s[4], s[5], s[6], s[7]);
    /* eyes → head centre: a little behind and below */
    const hc = hp.clone().add(V(0, -0.035, 0.075).applyQuaternion(hq));
    head.position.copy(hc); hmd.position.copy(hp); hmd.quaternion.copy(hq);
    /* torso follows head yaw only */
    const f = V(0, 0, -1).applyQuaternion(hq); f.y = 0; f.normalize();
    const side = V(-f.z, 0, f.x); /* to the player's right */
    const neckTop = hc.clone().add(V(0, -0.08, 0)), chest = neckTop.clone().add(V(0, -0.1, 0)).addScaledVector(f, -0.04);
    const pelvis = V(chest.x, Math.min(chest.y - 0.46, 0.62), chest.z).addScaledVector(f, -0.03);
    place(neck, hc, chest); place(torso, chest.clone().add(V(0, -0.04, 0)), pelvis.clone().add(V(0, 0.1, 0)));
    place(hips, pelvis.clone().addScaledVector(side, -0.08), pelvis.clone().addScaledVector(side, 0.08));
    stool.position.set(pelvis.x, pelvis.y - 0.15, pelvis.z); post.position.set(pelvis.x, (pelvis.y - 0.15) / 2, pelvis.z); post.scale.y = Math.max(pelvis.y - 0.17, 0.05);
    for (const [k, sg, o, ti] of [['L', -1, 8, 22], ['R', 1, 15, 24]]) {
      const cp = V(s[o], s[o + 1], s[o + 2]); const cq = new THREE.Quaternion(s[o + 3], s[o + 4], s[o + 5], s[o + 6]);
      ctl[k].position.copy(cp); ctl[k].quaternion.copy(cq);
      const hand = cp.clone().add(V(0, -0.03, 0.035).applyQuaternion(cq)); hands[k].position.copy(hand);
      const sh = chest.clone().addScaledVector(side, sg * 0.19).add(V(0, 0.02, 0));
      const el = elbow(sh, hand, 0.29, 0.27, V(0, -1, 0).addScaledVector(side, sg * 0.6).addScaledVector(f, -0.3));
      place(arms[k][0], sh, el); place(arms[k][1], el, hand);
      const hip = pelvis.clone().addScaledVector(side, sg * 0.1), knee = hip.clone().addScaledVector(f, 0.42).add(V(0, 0.02, 0)), foot = V(knee.x, 0.05, knee.z).addScaledVector(f, 0.06);
      place(legs[k][0], hip, knee); place(legs[k][1], knee, foot);
      const trig = s[ti], grip = s[ti + 1], u = ctl[k].userData;
      u.ringMat.emissiveIntensity = 1.6 * trig; u.trigMat.emissiveIntensity = 2.2 * trig;
      u.handleMat.color.set(grip > 0.5 ? '#3b4350' : '#2a3038');
    }
    return s;
  }

  let lastT = -1, hudCb = null;
  function use(d) {
    rows = d.rows;
    /* the driving hand is the one that moves most; draw its path */
    const span = o => { let m = 0; for (const r of rows) m = Math.max(m, Math.hypot(r[o] - rows[0][o], r[o + 1] - rows[0][o + 1], r[o + 2] - rows[0][o + 2])); return m; };
    const o = span(15) >= span(8) ? 15 : 8;
    trail.geometry.dispose(); trail.geometry = new THREE.BufferGeometry().setFromPoints(rows.map(r => V(r[o], r[o + 1], r[o + 2])));
    lastT = -1;
  }
  function frame() {
    if (!alive) return;
    requestAnimationFrame(frame);
    if (!rows || !host.isConnected) return;
    const t = clock();
    if (t !== lastT || drag) { lastT = t; const s = pose(sample(t)); if (hudCb) hudCb(s); renderer.render(scene, cam); }
  }

  const ready = fetch(url).then(r => r.json()).then(d => {
    use(d); pose(rows[0]); renderer.render(scene, cam);
    return d;
  });
  requestAnimationFrame(frame);
  return {
    ready,
    onSample(cb) { hudCb = cb; },
    load(u) { rows = null; return fetch(u).then(r => r.json()).then(d => { use(d); return d; }); },
    destroy() { alive = false; renderer.dispose(); renderer.domElement.remove(); }
  };
}
