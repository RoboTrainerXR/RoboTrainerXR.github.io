/* RoboTrainerXR — interactive homepage modules (original code):
   1. hero split: the headset view next to the same kind of task as stored in the dataset, with its real recorded actions
   2. mission wheel: a ring of task thumbnails; point at one to play its VR demonstration
   3. demo field: one square per released demonstration, filterable by suite */
(function () {
  'use strict';
  var I = window.IAR;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SUITES = [
    { key: 'libero_90', label: 'LIBERO-90', note: 'Multi-scene', color: '#1b5fc1' },
    { key: 'libero_10', label: 'LIBERO-10', note: 'Long-horizon', color: '#d4441a' },
    { key: 'libero_spatial', label: 'LIBERO-Spatial', note: 'Layouts', color: '#7b4fd6' },
    { key: 'libero_object', label: 'LIBERO-Object', note: 'Objects', color: '#d99a12' },
    { key: 'libero_goal', label: 'LIBERO-Goal', note: 'Goals', color: '#0f9d7a' },
    { key: 'roboeval', label: 'RoboEval', note: 'Two arms', color: '#0f141a' }
  ];
  var SUITE = {}; SUITES.forEach(function (s, i) { s.i = i; SUITE[s.key] = s; });
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function onVisible(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (en) { en.forEach(function (e) { cb(e.isIntersecting); }); }, opts || { threshold: 0.05 }).observe(el);
  }

  /* ---------------- 1. hero "play → data" split ---------------- */
  (function heroSplit() {
    var card = document.getElementById('trailer');
    if (!card || !card.querySelector('video')) return;
    var R = I.ROOT;
    var layer = document.createElement('div'); layer.className = 'split-data';
    layer.innerHTML =
      '<video class="media-fill" muted loop playsinline preload="auto" poster="' + R + 'assets/product/hero-robot.webp" src="' + R + 'assets/product/hero-robot.mp4" aria-hidden="true"></video>' +
      '<div class="hud">' +
        '<div class="hud-head"><span class="rec">Recorded run</span><span class="hud-meta">frame <b class="hud-f">1</b>/39 · 0.5× speed</span></div>' +
        '<figure class="hud-wrist"><video muted loop playsinline preload="auto" src="' + R + 'assets/product/hero-wrist.mp4" aria-hidden="true"></video><figcaption>wrist cam</figcaption></figure>' +
        '<div class="hud-plot"><div class="hud-plot-head"><span>Gripper motion</span><span class="grip"><span>gripper</span> <b class="grip-v">open</b></span></div><canvas></canvas>' +
        '<div class="hud-keys" data-i18n-skip><i style="--c:#ff7a45">Δx</i><i style="--c:#5aa9ff">Δy</i><i style="--c:#6be3b0">Δz</i></div></div>' +
      '</div>';
    var tagL = document.createElement('span'); tagL.className = 'split-tag'; tagL.textContent = 'In your headset';
    var handle = document.createElement('div'); handle.className = 'split-handle'; handle.tabIndex = 0;
    handle.setAttribute('role', 'slider'); handle.setAttribute('aria-label', 'Compare the headset view with the recorded robot data');
    handle.setAttribute('aria-valuemin', '0'); handle.setAttribute('aria-valuemax', '100');
    handle.innerHTML = '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></span>';
    var first = card.querySelector('video');
    first.insertAdjacentElement('afterend', layer);
    layer.insertAdjacentElement('afterend', handle);
    card.appendChild(tagL);
    card.classList.add('split');

    var rv = layer.querySelector('.media-fill'), wv = layer.querySelector('.hud-wrist video');
    var fEl = layer.querySelector('.hud-f'), gripEl = layer.querySelector('.grip-v');
    var cv = layer.querySelector('canvas'), ctx = cv.getContext('2d'), ep = null;
    var pos = 50, target = 50, user = false, raf = 0;

    function setPos(p) {
      pos = Math.max(0, Math.min(100, p));
      card.style.setProperty('--split', pos.toFixed(2) + '%');
      handle.setAttribute('aria-valuenow', Math.round(pos));
      handle.setAttribute('aria-valuetext', Math.round(100 - pos) + '% recorded data shown');
    }
    function ease() {
      raf = 0;
      var d = target - pos;
      if (Math.abs(d) < 0.1) { setPos(target); return; }
      setPos(pos + d * 0.18); raf = requestAnimationFrame(ease);
    }
    function go(p, instant) { target = Math.max(0, Math.min(100, p)); if (instant || REDUCED) setPos(target); else if (!raf) raf = requestAnimationFrame(ease); }
    setPos(REDUCED ? 50 : 92);
    function pct(e) { var r = card.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; }
    /* mouse: the divider follows the pointer; touch/pen: drag */
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' && !e.target.closest('button')) { user = true; go(pct(e)); }
    });
    card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') go(50); });
    var dragging = false;
    handle.addEventListener('pointerdown', function (e) { dragging = true; user = true; handle.setPointerCapture(e.pointerId); e.preventDefault(); });
    handle.addEventListener('pointermove', function (e) { if (dragging) go(pct(e), true); });
    handle.addEventListener('pointerup', function () { dragging = false; });
    handle.addEventListener('keydown', function (e) {
      var k = e.key, s = e.shiftKey ? 20 : 5;
      if (k === 'ArrowLeft' || k === 'ArrowDown') go(pos - s); else if (k === 'ArrowRight' || k === 'ArrowUp') go(pos + s);
      else if (k === 'Home') go(0); else if (k === 'End') go(100); else return;
      e.preventDefault(); user = true;
    });

    /* intro sweep reveals the data side once the card is on screen */
    var intro = false;
    function startIntro() { if (intro || REDUCED) return; intro = true; setTimeout(function () { if (!user) go(50); }, 900); }

    /* playback: the robot camera, wrist camera and action plot share one clock */
    function playAll(on) {
      [rv, wv].forEach(function (v) { if (on && !REDUCED) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); });
    }
    /* follow the gameplay video: it autoplays, and the pause button controls it */
    var shown = false;
    first.addEventListener('play', function () { if (shown) playAll(true); });
    first.addEventListener('pause', function () { playAll(false); });
    function userPaused() { var b = card.querySelector('.loop-toggle'); return b && b.classList.contains('paused'); }
    function sizePlot() {
      var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    var lastF = -1;
    function plot() {
      if (!ep || !card.contains(cv)) return;
      var n = ep.action.length, f = Math.min(n - 1, Math.floor((rv.currentTime || 0) * ep.hz));
      if (wv.readyState >= 2 && Math.abs(wv.currentTime - rv.currentTime) > 0.12) wv.currentTime = rv.currentTime;
      if (f !== lastF) {
        lastF = f; fEl.textContent = f + 1;
        var closed = ep.closed ? ep.closed[f] : ep.gripper_width[f] < 0.05; gripEl.textContent = closed ? 'closed' : 'open'; gripEl.parentNode.classList.toggle('on', closed);
        var w = cv.clientWidth, h = cv.clientHeight; ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
        ['#ff7a45', '#5aa9ff', '#6be3b0'].forEach(function (c, k) {
          ctx.strokeStyle = c; ctx.lineWidth = 1.6; ctx.beginPath();
          for (var i = 0; i <= f; i++) { var x = i / (n - 1) * w, y = h / 2 - ep.action[i][k] * (h / 2 - 3); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
          ctx.stroke();
          var xe = f / (n - 1) * w, ye = h / 2 - ep.action[f][k] * (h / 2 - 3);
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(xe, ye, 2.6, 0, 6.2832); ctx.fill();
        });
      }
    }
    function tick() { plot(); if (card.contains(cv)) requestAnimationFrame(tick); }
    fetch(R + 'assets/data/hero-episode.json').then(function (r) { return r.json(); }).then(function (d) {
      ep = d; sizePlot(); lastF = -1; plot();
      if ('ResizeObserver' in window) new ResizeObserver(function () { sizePlot(); lastF = -1; plot(); }).observe(cv);
      requestAnimationFrame(tick);
    }).catch(function () { layer.querySelector('.hud-plot').hidden = true; });
    onVisible(card, function (on) { shown = on; if (on) { startIntro(); playAll(!userPaused()); } else playAll(false); });
    /* the trailer replaces the card's contents; stop our videos with it */
    new MutationObserver(function () { if (!card.contains(layer)) { playAll(false); card.classList.remove('split'); } }).observe(card, { childList: true });
  })();

  /* ---------------- data-driven modules ---------------- */
  I.load('tasks').then(function (d) {
    var tasks = d.tasks.slice().sort(function (a, b) { return SUITE[a.suite].i - SUITE[b.suite].i; });
    wheel(tasks);
    field(tasks);
    replay3d(tasks);
  }).catch(function (e) { console.error(e); });

  /* ---------------- 2. mission wheel ---------------- */
  function wheel(tasks) {
    var host = document.getElementById('wheel');
    if (!host) return;
    var per = { libero_90: 8, libero_10: 3, libero_spatial: 3, libero_object: 3, libero_goal: 3, roboeval: 4 };
    var pick = [];
    SUITES.forEach(function (s) {
      var list = tasks.filter(function (t) { return t.suite === s.key; });
      var n = per[s.key], step = list.length / n;
      for (var i = 0; i < n; i++) pick.push(list[Math.floor(i * step + step / 2)]);
    });
    var N = pick.length, C = 500, RO = 455, RI = 300, RA = 478, GAP = 0.012, SGAP = 0.045;
    var groups = SUITES.length, total = Math.PI * 2 - SGAP * groups, slot = total / N;
    var s0 = svg('svg', { viewBox: '0 0 1000 1000', class: 'wheel-svg', role: 'group', 'aria-label': 'Sample missions' });
    var defs = svg('defs', {}); s0.appendChild(defs);
    function pt(r, a) { return [C + r * Math.sin(a), C - r * Math.cos(a)]; }
    function sector(a0, a1, ri, ro) {
      var p1 = pt(ro, a0), p2 = pt(ro, a1), p3 = pt(ri, a1), p4 = pt(ri, a0), lg = a1 - a0 > Math.PI ? 1 : 0;
      return 'M' + p1 + 'A' + ro + ',' + ro + ' 0 ' + lg + ' 1 ' + p2 + 'L' + p3 + 'A' + ri + ',' + ri + ' 0 ' + lg + ' 0 ' + p4 + 'Z';
    }
    var a = -(slot * per.libero_90) / 2; /* LIBERO-90 centred at the top */
    var wedges = [], arcs = [], idx = 0;
    SUITES.forEach(function (s) {
      var n = per[s.key], g0 = a;
      for (var i = 0; i < n; i++, idx++) {
        var t = pick[idx], a0 = a + GAP / 2, a1 = a + slot - GAP / 2, mid = (a0 + a1) / 2;
        var cp = svg('clipPath', { id: 'wc' + idx }); cp.appendChild(svg('path', { d: sector(a0, a1, RI, RO) })); defs.appendChild(cp);
        var xs = [pt(RI, a0), pt(RI, a1), pt(RO, a0), pt(RO, a1), pt(RO, mid)];
        var x0 = Math.min.apply(null, xs.map(function (p) { return p[0]; })), x1 = Math.max.apply(null, xs.map(function (p) { return p[0]; }));
        var y0 = Math.min.apply(null, xs.map(function (p) { return p[1]; })), y1 = Math.max.apply(null, xs.map(function (p) { return p[1]; }));
        var g = svg('g', { class: 'wedge', tabindex: '0', role: 'button', 'aria-label': t.instruction + ' (' + s.label + ', ' + t.episodes + ' VR demos)' });
        g.style.setProperty('--dx', (Math.sin(mid) * 14).toFixed(1) + 'px');
        g.style.setProperty('--dy', (-Math.cos(mid) * 14).toFixed(1) + 'px');
        var im = svg('image', { href: I.posterUrl(t), x: x0, y: y0, width: x1 - x0, height: y1 - y0, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#wc' + idx + ')' });
        g.appendChild(im);
        g.appendChild(svg('path', { d: sector(a0, a1, RI, RO), class: 'wedge-edge', style: '--c:' + s.color }));
        s0.appendChild(g); wedges.push({ g: g, t: t, s: s });
        a += slot;
      }
      var g1 = a;
      var arcG = svg('g', { class: 'suite-arc', 'data-suite': s.key });
      var p0 = pt(RA, g0 + GAP), p1 = pt(RA, g1 - GAP);
      arcG.appendChild(svg('path', { d: 'M' + p0 + 'A' + RA + ',' + RA + ' 0 0 1 ' + p1, stroke: s.color }));
      /* label on a path that reads left-to-right at both top and bottom of the ring */
      var midA = (g0 + g1) / 2, bottom = Math.cos(midA) < -0.2, LR = RA + (bottom ? 26 : 14), id = 'lp' + s.key;
      var q0 = pt(LR, bottom ? g1 + 0.3 : g0 - 0.3), q1 = pt(LR, bottom ? g0 - 0.3 : g1 + 0.3);
      defs.appendChild(svg('path', { id: id, d: 'M' + q0 + 'A' + LR + ',' + LR + ' 0 0 ' + (bottom ? 0 : 1) + ' ' + q1 }));
      var tx = svg('text', { class: 'arc-label', fill: s.color });
      var tp = svg('textPath', { href: '#' + id, startOffset: '50%', 'text-anchor': 'middle' });
      var count = tasks.filter(function (t) { return t.suite === s.key; }).length;
      tp.textContent = s.label + ' · ' + count;
      tx.appendChild(tp); arcG.appendChild(tx); s0.appendChild(arcG);
      arcs.push(arcG);
      a += SGAP;
    });
    host.appendChild(s0);

    var center = document.createElement('div'); center.className = 'wheel-center';
    center.innerHTML = '<video muted loop playsinline preload="none" aria-hidden="true"></video>' +
      '<div class="wc-idle"><b>113</b><span>robot tasks</span><em>Point at a mission</em></div>' +
      '<div class="wc-cap"><span class="wc-suite"></span><span class="wc-title"></span><span class="wc-meta"></span></div>' +
      '<span class="wc-speed" aria-hidden="true">Hold to fast-forward</span>';
    host.appendChild(center);
    var vid = center.querySelector('video'), cap = center.querySelector('.wc-cap');
    var cur = -1, hovering = false, autoT = 0, inView = false;

    function select(i, fromUser) {
      if (i === cur) return;
      cur = i;
      wedges.forEach(function (w, j) { w.g.classList.toggle('on', j === i); });
      host.classList.add('active');
      var w = wedges[i];
      arcs.forEach(function (ag) { ag.classList.toggle('on', ag.dataset.suite === w.s.key); });
      cap.querySelector('.wc-suite').textContent = w.s.label + (w.t.scene ? ' · ' + w.t.scene : '');
      cap.querySelector('.wc-suite').style.color = w.s.color === '#0f141a' ? '#fff' : w.s.color;
      cap.querySelector('.wc-title').textContent = w.t.instruction;
      cap.querySelector('.wc-meta').textContent = w.t.episodes + ' VR demos · ' + w.t.mean_seconds + ' s each';
      vid.poster = I.posterUrl(w.t);
      if (REDUCED) { vid.removeAttribute('src'); }
      else { vid.src = I.clipUrl(w.t); vid.playbackRate = 1; var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
      if (fromUser) stopAuto();
    }
    function startAuto() {
      if (REDUCED || autoT || hovering || !inView) return;
      autoT = setInterval(function () { select((cur + 1) % N); }, 4200);
    }
    function stopAuto() { clearInterval(autoT); autoT = 0; }
    wedges.forEach(function (w, i) {
      w.g.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i, true); });
      w.g.addEventListener('focus', function () { select(i, true); });
      w.g.addEventListener('click', function () {
        if (cur !== i) { select(i, true); return; }
        I.openTask(w.t, null, null);
      });
      w.g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); I.openTask(w.t, null, null); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); wedges[(i + 1) % N].g.focus(); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); wedges[(i - 1 + N) % N].g.focus(); }
      });
    });
    host.addEventListener('pointerenter', function () { hovering = true; stopAuto(); });
    host.addEventListener('pointerleave', function () { hovering = false; setSpeed(1); startAuto(); });
    function setSpeed(r) { vid.playbackRate = r; host.classList.toggle('fast', r > 1); }
    host.addEventListener('pointerdown', function () { setSpeed(3); });
    window.addEventListener('pointerup', function () { setSpeed(1); });
    onVisible(host, function (on) {
      inView = on;
      if (on) { if (cur < 0) select(0); startAuto(); if (vid.src && vid.paused && !REDUCED) vid.play().catch(function () {}); }
      else { stopAuto(); vid.pause(); }
    }, { threshold: 0.3 });
  }

  /* ---------------- 3. demo field ---------------- */
  function field(tasks) {
    var host = document.getElementById('field');
    if (!host) return;
    var legend = document.getElementById('field-legend'), countEl = document.getElementById('field-count'), tip = document.createElement('div');
    tip.className = 'field-tip'; tip.setAttribute('aria-hidden', 'true'); host.appendChild(tip);
    var cv = document.createElement('canvas'); cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'One square per released VR demonstration: 2,795 demonstrations across 113 tasks, grouped by benchmark suite.');
    host.insertBefore(cv, tip);
    var ctx = cv.getContext('2d');
    var cells = [];
    tasks.forEach(function (t, ti) { for (var e = 0; e < t.episodes; e++) cells.push({ t: t, ti: ti, e: e, s: SUITE[t.suite] }); });
    var TOTAL = cells.length;
    var sz = 8, gap = 2, colsN = 0, W = 0, H = 0, dpr = 1;
    var filter = null, hoverTi = -1, start = -1, alpha = new Float32Array(tasks.length).fill(1), raf = 0;

    legend.innerHTML = '<button type="button" aria-pressed="true" data-k="">All <b class="cnt">' + I.fmt(TOTAL) + '</b></button>' + SUITES.map(function (s) {
      var n = cells.filter(function (c) { return c.s === s; }).length;
      return '<button type="button" aria-pressed="false" data-k="' + s.key + '"><i class="sw" style="background:' + s.color + '"></i>' + s.label + ' <b class="cnt">' + I.fmt(n) + '</b></button>';
    }).join('');
    legend.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      filter = b.dataset.k || null;
      legend.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var n = filter ? cells.filter(function (c) { return c.s.key === filter; }).length : TOTAL;
      countUp(n); kick();
    });

    function layout() {
      W = host.clientWidth; if (!W) return;
      sz = W < 520 ? 5 : W < 900 ? 7 : 8; gap = W < 520 ? 1.5 : 2;
      colsN = Math.floor((W + gap) / (sz + gap));
      var rowsN = Math.ceil(TOTAL / colsN);
      H = rowsN * (sz + gap) - gap;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
      kick();
    }
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(host); else window.addEventListener('resize', layout);
    layout();

    function draw(t) {
      if (start < 0) return false;
      var el = REDUCED ? 1e9 : t - start, moving = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (var ti = 0; ti < tasks.length; ti++) {
        var tgt = (filter && tasks[ti].suite !== filter) ? 0.1 : (hoverTi >= 0 && hoverTi !== ti) ? 0.32 : 1;
        var nv = alpha[ti] + (tgt - alpha[ti]) * 0.2;
        if (Math.abs(nv - tgt) < 0.01) nv = tgt; else moving = true;
        alpha[ti] = nv;
      }
      for (var i = 0; i < TOTAL; i++) {
        var c = cells[i], col = i % colsN, row = (i / colsN) | 0;
        var appear = Math.min(1, Math.max(0, (el - i * 0.55) / 380));
        if (appear < 1) moving = true;
        if (appear <= 0) continue;
        var e = appear * (2 - appear), s = sz * (0.4 + 0.6 * e);
        ctx.globalAlpha = alpha[c.ti] * e;
        ctx.fillStyle = c.s.color;
        var x = col * (sz + gap) + (sz - s) / 2, y = row * (sz + gap) + (sz - s) / 2;
        ctx.fillRect(x, y, s, s);
        if (c.ti === hoverTi) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); }
      }
      ctx.globalAlpha = 1;
      return moving;
    }
    function frame(t) { raf = 0; if (draw(t)) raf = requestAnimationFrame(frame); }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    var counted = 0;
    function countUp(to) {
      var from = counted, t0 = performance.now();
      if (REDUCED) { counted = to; countEl.textContent = I.fmt(to); return; }
      (function step(t) {
        var k = Math.min(1, (t - t0) / 900); k = 1 - Math.pow(1 - k, 3);
        counted = Math.round(from + (to - from) * k); countEl.textContent = I.fmt(counted);
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    }
    onVisible(host, function (on) { if (on && start < 0) { start = performance.now(); countUp(TOTAL); kick(); } }, { threshold: 0.25 });

    function at(e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      var col = Math.floor(x / (sz + gap)), row = Math.floor(y / (sz + gap));
      if (col < 0 || col >= colsN || row < 0) return null;
      var i = row * colsN + col;
      return i < TOTAL ? { c: cells[i], x: x, y: y } : null;
    }
    cv.addEventListener('pointermove', function (e) {
      var h = at(e);
      var ti = h && (!filter || h.c.t.suite === filter) ? h.c.ti : -1;
      if (ti !== hoverTi) { hoverTi = ti; kick(); }
      if (ti < 0) { tip.classList.remove('on'); cv.style.cursor = ''; return; }
      cv.style.cursor = 'pointer';
      tip.innerHTML = '<span class="tip-s" style="color:' + (h.c.s.color === '#0f141a' ? '#9aa3af' : h.c.s.color) + '">' + I.esc(h.c.s.label) + (h.c.t.scene ? ' · ' + I.esc(h.c.t.scene) : '') + '</span><b class="tip-t">' + I.esc(h.c.t.instruction) + '</b><em class="tip-m">Demo ' + (h.c.e + 1) + ' of ' + h.c.t.episodes + ' · click to watch</em>';
      var left = Math.min(Math.max(h.x, 120), W - 120);
      tip.style.transform = 'translate(' + left + 'px,' + h.y + 'px) translate(-50%, calc(-100% - 14px))';
      tip.classList.add('on');
    });
    cv.addEventListener('pointerleave', function () { hoverTi = -1; tip.classList.remove('on'); kick(); });
    cv.addEventListener('click', function (e) {
      var h = at(e); if (h && (!filter || h.c.t.suite === filter)) I.openTask(h.c.t, null, null);
    });
  }
  /* ---------------- 4. 3D replays of VR demonstrations ---------------- */
  function replay3d(tasks) {
    var stage = document.getElementById('r3-stage'), list = document.getElementById('r3-list');
    if (!stage || !list) return;
    var R = I.ROOT, poster = document.getElementById('r3-poster'), go = document.getElementById('r3-go');
    var byId = {}; tasks.forEach(function (t) { byId[t.task_id] = t; });
    I.load('replays').then(function (d) {
      var reps = d.replays.filter(function (r) { return byId[r.task_id]; });
      if (!reps.length) return;
      var cur = -1, frame = null, wide = window.matchMedia('(min-width: 901px)');
      var btns = reps.map(function (r, i) {
        var t = byId[r.task_id], s = SUITE[t.suite];
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', t.instruction);
        b.title = t.instruction;
        b.innerHTML = '<img alt="" loading="lazy" src="' + R + r.poster + '"><i style="background:' + s.color + '"></i>';
        b.addEventListener('click', function () { show(i, true); });
        list.appendChild(b);
        return b;
      });
      function url(r) {
        return R + 'assets/viser-client/index.html?playbackPath=' + encodeURIComponent('../3d/' + r.file) + r.camera;
      }
      /* the replay's own clock: the player's timeline slider (same origin) */
      function clock() {
        try {
          var sl = frame && frame.contentDocument && frame.contentDocument.querySelector('[role=slider]');
          var v = sl && parseFloat(sl.getAttribute('aria-valuenow'));
          if (v === v && v != null) return v;
        } catch (e) { /* not ready */ }
        return 0;
      }
      /* the operator in the headset, rebuilt from head + controller tracking */
      var op = null, opBox = null, opHud = null;
      function operator() {
        var r = reps[cur];
        if (!r.operator) return;
        if (op) { op.then(function (o) { o && o.load(R + r.operator); }); return; }
        opBox = document.createElement('div'); opBox.className = 'r3-op';
        opBox.innerHTML = '<p class="r3-op-tag"><i></i><span>Player in the headset</span></p><div class="r3-op-view"></div>' +
          '<div class="r3-op-hud"><span class="r3-op-k" data-h="L"><b>L</b><em class="tg"><i></i></em><em class="gp"><i></i></em></span>' +
          '<span class="r3-op-k" data-h="R"><b>R</b><em class="tg"><i></i></em><em class="gp"><i></i></em></span>' +
          '<span class="r3-op-key"><em class="tg"><i></i></em>Trigger <em class="gp"><i></i></em>Grip</span></div>' +
          '<p class="r3-op-note">Rebuilt from headset and controller tracking; body pose estimated</p>' +
          '<button class="r3-op-x" type="button" aria-label="Hide player view">×</button>';
        stage.appendChild(opBox);
        opBox.querySelector('.r3-op-x').addEventListener('click', function () { stage.classList.toggle('op-off'); });
        var bars = [].slice.call(opBox.querySelectorAll('.r3-op-k em i'));
        op = import(new URL(R + 'assets/js/operator.js', location.href).href).then(function (m) {
          var o = m.mount(opBox.querySelector('.r3-op-view'), R + reps[cur].operator, clock);
          o.onSample(function (s) {
            /* bars: L trigger, L grip, R trigger, R grip */
            [22, 23, 24, 25].forEach(function (k, i) { bars[i].style.transform = 'scaleX(' + Math.max(0, Math.min(1, s[k])).toFixed(3) + ')'; });
          });
          return o;
        }).catch(function (e) { console.error(e); opBox.remove(); return null; });
      }
      function live() {
        if (!frame) {
          frame = document.createElement('iframe');
          frame.title = '3D replay'; frame.setAttribute('allow', 'fullscreen');
          stage.insertBefore(frame, stage.firstChild);
          stage.classList.add('live');
          setTimeout(function () { stage.classList.add('touched'); }, 7000);
        }
        frame.src = url(reps[cur]);
        operator();
      }
      function show(i, load) {
        cur = i;
        var r = reps[i], t = byId[r.task_id], s = SUITE[t.suite];
        btns.forEach(function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
        document.getElementById('r3-suite').textContent = s.label;
        document.getElementById('r3-suite').style.color = s.color;
        document.getElementById('r3-title').textContent = t.instruction;
        document.getElementById('r3-meta').textContent = 'Played in VR · ' + r.seconds.toFixed(1) + ' s at real speed';
        poster.src = R + r.poster;
        if (load || frame) live();
      }
      go.addEventListener('click', live);
      show(0, false);
      /* on wide screens the replay starts by itself once the section is in view */
      var started = false;
      onVisible(stage, function (on) { if (on && !started && wide.matches) { started = true; live(); } }, { threshold: 0.35 });
    }).catch(function (e) { console.error(e); });
  }
})();
