/* RoboTrainerXR: the headset operator, rebuilt from tracking data.
   Head and both Touch Plus controllers (Quest 3) are measured (player_inputs.jsonl);
   the standing body around them is an estimate.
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

/* rounded box via a bevelled extrusion */
function rbox(w, h, d, r) {
  const x = w / 2 - r, y = h / 2 - r, sh = new THREE.Shape();
  sh.moveTo(-x, -h / 2); sh.lineTo(x, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); sh.lineTo(w / 2, y);
  sh.quadraticCurveTo(w / 2, h / 2, x, h / 2); sh.lineTo(-x, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, y);
  sh.lineTo(-w / 2, -y); sh.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const bev = Math.min(r, d / 2 - 1e-3);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.6, bevelSegments: 4, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * bev) / 2);
  return g;
}

/* Meta Quest Touch Plus: ringless, light grey, trigger glows when pulled */
function controller(side) {
  const g = new THREE.Group();
  const body = mat('#eceef1', { roughness: 0.45, emissive: BRAND, emissiveIntensity: 0 });
  const black = mat('#15181d', { roughness: 0.3 });
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), body);
  top.scale.set(0.034, 0.02, 0.046); top.position.set(-side * 0.004, 0.014, -0.012); g.add(top);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.075, 6, 18), body);
  handle.rotation.x = -0.55; handle.position.set(0, -0.038, 0.022); g.add(handle);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.009, 18), black);
  stick.position.set(-side * 0.01, 0.034, -0.006); g.add(stick);
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 14), black), b2 = b1.clone();
  b1.position.set(side * 0.012, 0.031, -0.024); b2.position.set(side * 0.019, 0.029, -0.008); g.add(b1, b2);
  const trigMat = mat('#2b3038', { emissive: BRAND, emissiveIntensity: 0 });
  const trig = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.016, 4, 10), trigMat);
  trig.rotation.x = 0.5; trig.position.set(0, -0.004, -0.05); g.add(trig);
  const gripMat = mat('#c8ccd3', { roughness: 0.6 });
  const gripBtn = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.032, 0.02), gripMat);
  gripBtn.rotation.x = -0.55; gripBtn.position.set(-side * 0.019, -0.03, 0.012); g.add(gripBtn);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { bodyMat: body, trigMat, gripMat };
  return g;
}

/* Meta Quest 3: white front with three dark sensor pills, side arms, soft strap */
function quest3(white, dark) {
  const g = new THREE.Group();
  const front = new THREE.Mesh(rbox(0.184, 0.098, 0.062, 0.03), white); front.position.z = -0.066; g.add(front);
  const face = new THREE.Mesh(rbox(0.17, 0.088, 0.03, 0.022), mat('#3a3f46', { roughness: 0.8 })); face.position.z = -0.026; g.add(face);
  const pill = (w, h, x) => { const m = new THREE.Mesh(rbox(w, h, 0.008, w / 2 - 1e-3), dark); m.position.set(x, 0, -0.098); g.add(m); };
  pill(0.024, 0.056, -0.056); pill(0.024, 0.056, 0.056); pill(0.016, 0.034, 0);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(rbox(0.012, 0.03, 0.11, 0.006), white); arm.position.set(sx * 0.094, 0.004, 0.012); g.add(arm);
  }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.013, 8, 40, Math.PI), mat('#8d939c', { roughness: 0.9 }));
  strap.rotation.x = Math.PI / 2; strap.position.set(0, 0.0, 0.07); g.add(strap);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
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
  sun.position.set(1.2, 3.4, -1.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 2, bottom: -1, near: 0.5, far: 7 });
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.15, 96), new THREE.MeshBasicMaterial({ color: '#d2d8e0' }));
  rim.rotation.x = -Math.PI / 2; rim.position.y = 0.001; scene.add(rim);

  const skin = mat('#d6dbe2'), cloth = mat('#8e9aab'), pants = mat('#5d6878'), dark = mat('#101318', { roughness: 0.2 }), white = mat('#f4f5f3', { roughness: 0.35 });
  /* body (estimated around the measured head and hands); the player stands */
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.092, 32, 20), skin); head.castShadow = true; scene.add(head);
  const hmd = quest3(white, dark); scene.add(hmd);
  const neck = limb(0.04, skin), torso = limb(0.118, cloth), shoulders = limb(0.065, cloth), hips = limb(0.105, pants);
  const arms = { L: [limb(0.042, cloth), limb(0.035, skin)], R: [limb(0.042, cloth), limb(0.035, skin)] };
  const legs = { L: [limb(0.062, pants), limb(0.052, pants)], R: [limb(0.062, pants), limb(0.052, pants)] };
  const hands = { L: new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 12), skin), R: new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 12), skin) };
  const shoes = { L: new THREE.Mesh(rbox(0.09, 0.06, 0.26, 0.03), dark), R: new THREE.Mesh(rbox(0.09, 0.06, 0.26, 0.03), dark) };
  [neck, torso, shoulders, hips, ...arms.L, ...arms.R, ...legs.L, ...legs.R, hands.L, hands.R, shoes.L, shoes.R].forEach(m => { m.castShadow = true; scene.add(m); });
  const ctl = { L: controller(-1), R: controller(1) }; scene.add(ctl.L, ctl.R);
  /* faint path of the driving hand */
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: BRAND, transparent: true, opacity: 0.55 }));
  scene.add(trail);

  let rows = null, alive = true, yawView = 0.5, drag = null;
  const target = V(0, 0.98, -0.12);
  function aim() {
    const r = 3.6;
    cam.position.set(target.x + r * Math.sin(yawView), 1.62, target.z - r * Math.cos(yawView));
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

  const hq = new THREE.Quaternion();
  function pose(s) {
    const hp = V(s[1], s[2], s[3]); hq.set(s[4], s[5], s[6], s[7]);
    /* eyes → head centre: a little behind and below */
    const hc = hp.clone().add(V(0, -0.035, 0.075).applyQuaternion(hq));
    head.position.copy(hc); hmd.position.copy(hp); hmd.quaternion.copy(hq);
    /* torso follows head yaw only */
    const f = V(0, 0, -1).applyQuaternion(hq); f.y = 0; f.normalize();
    const side = V(-f.z, 0, f.x); /* to the player's right */
    const neckTop = hc.clone().add(V(0, -0.085, 0)), chest = neckTop.clone().add(V(0, -0.11, 0)).addScaledVector(f, 0.03);
    const pelvis = chest.clone().add(V(0, -0.5, 0)).addScaledVector(f, -0.02);
    place(neck, hc, chest); place(torso, chest.clone().add(V(0, -0.05, 0)), pelvis.clone().add(V(0, 0.12, 0)));
    place(hips, pelvis.clone().addScaledVector(side, -0.05), pelvis.clone().addScaledVector(side, 0.05));
    place(shoulders, chest.clone().addScaledVector(side, -0.15).add(V(0, 0.01, 0)), chest.clone().addScaledVector(side, 0.15).add(V(0, 0.01, 0)));
    for (const [k, sg, o, ti] of [['L', -1, 8, 22], ['R', 1, 15, 24]]) {
      const cp = V(s[o], s[o + 1], s[o + 2]); const cq = new THREE.Quaternion(s[o + 3], s[o + 4], s[o + 5], s[o + 6]);
      ctl[k].position.copy(cp); ctl[k].quaternion.copy(cq);
      const hand = cp.clone().add(V(0, -0.035, 0.03).applyQuaternion(cq)); hands[k].position.copy(hand);
      const sh = chest.clone().addScaledVector(side, sg * 0.19).add(V(0, 0.03, 0));
      const el = elbow(sh, hand, 0.29, 0.27, V(0, -1, 0).addScaledVector(side, sg * 0.5).addScaledVector(f, -0.35));
      place(arms[k][0], sh, el); place(arms[k][1], el, hand);
      /* straight, slightly apart legs down to the floor */
      const hip = pelvis.clone().addScaledVector(side, sg * 0.095).add(V(0, -0.03, 0));
      const ankle = V(hip.x, 0.075, hip.z).addScaledVector(side, sg * 0.04);
      const knee = hip.clone().lerp(ankle, 0.5).addScaledVector(f, 0.025);
      place(legs[k][0], hip, knee); place(legs[k][1], knee, ankle);
      shoes[k].position.copy(ankle).add(V(0, -0.045, 0)).addScaledVector(f, 0.06);
      shoes[k].quaternion.setFromUnitVectors(V(0, 0, 1), f.clone().negate());
      const trig = s[ti], grip = s[ti + 1], u = ctl[k].userData;
      u.trigMat.emissiveIntensity = 2.4 * trig; u.bodyMat.emissiveIntensity = 0.18 * trig;
      u.gripMat.color.set(grip > 0.5 ? '#15181d' : '#c8ccd3');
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
