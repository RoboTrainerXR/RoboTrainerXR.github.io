/* RoboTrainerXR — home "Anyone, anywhere" network map.
   An illustration, not live data: headsets around the world light up, send demonstrations
   up to the platform, and the platform passes them on to robot companies and labs.
   Map projection matches scripts/make_world_dots.py: x = (lon+180)/360*1000, y = (78-lat)/360*1000. */
(function () {
  'use strict';
  var root = document.getElementById('net');
  if (!root) return;
  var svg = root.querySelector('.net-svg');
  var NS = 'http://www.w3.org/2000/svg';
  var HUB = { x: 500, y: -92 };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* [lon, lat] — spread across regions where people own standalone headsets */
  var PLAYERS = [
    [-122.4, 37.8], [-118.2, 34.1], [-122.3, 47.6], [-123.1, 49.3], [-105, 39.7], [-96.8, 32.8], [-87.6, 41.9],
    [-79.4, 43.7], [-74, 40.7], [-80.2, 25.8], [-99.1, 19.4], [-74.1, 4.7], [-77, -12], [-46.6, -23.5],
    [-58.4, -34.6], [-70.7, -33.4], [-149.9, 61.2], [-21.9, 64.1], [-0.1, 51.5], [-6.3, 53.3], [2.35, 48.9],
    [-3.7, 40.4], [13.4, 52.5], [18.1, 59.3], [21, 52.2], [12.5, 41.9], [25, 60.2], [29, 41], [31.2, 30],
    [3.4, 6.5], [36.8, -1.3], [28, -26.2], [55.3, 25.2], [46.7, 24.7], [72.9, 19.1], [77.6, 13], [77.2, 28.6],
    [100.5, 13.8], [103.8, 1.35], [106.8, -6.2], [121, 14.6], [114.2, 22.3], [121.5, 25], [121.5, 31.2],
    [116.4, 39.9], [104.1, 30.7], [127, 37.6], [139.7, 35.7], [135.5, 34.7], [151.2, -33.9], [145, -37.8],
    [174.8, -36.8], [115.9, -32], [37.6, 55.8], [-43.2, -22.9], [-84.4, 33.7], [-112.1, 33.4]
  ];
  var LABS = [
    [-121.9, 37.2], [-71.1, 42.4], [-80, 40.4], [-97.7, 30.3], [8.5, 47.4], [11.6, 48.1], [-1.3, 51.8],
    [114.1, 22.6], [116.3, 40.1], [139.9, 35.5], [127.3, 37.4], [34.8, 32.1], [2.2, 48.7], [120.2, 30.3]
  ];

  function xy(p) { return { x: (p[0] + 180) / 360 * 1000, y: (78 - p[1]) / 360 * 1000 }; }
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function arcD(p) {
    var c1x = p.x, c1y = p.y - (p.y - HUB.y) * 0.62;
    var c2x = HUB.x + (p.x - HUB.x) * 0.38, c2y = HUB.y + 4;
    return 'M' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' +
      c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + HUB.x + ' ' + HUB.y;
  }

  /* gradients for the arcs: faint near the ground, brighter toward the hub */
  var defs = svg.querySelector('defs');
  [['net-arc-in', '#5ee7ff'], ['net-arc-out', '#ff7a45']].forEach(function (g) {
    var lg = el('linearGradient', { id: g[0], x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    el('stop', { offset: 0, 'stop-color': g[1], 'stop-opacity': '.06' }, lg);
    el('stop', { offset: 1, 'stop-color': g[1], 'stop-opacity': '.38' }, lg);
  });

  var gArcs = svg.querySelector('.net-arcs'), gPins = svg.querySelector('.net-pins');
  var gAmb = svg.querySelector('.net-ambient'), gPk = svg.querySelector('.net-packets');
  var hub = svg.querySelector('.net-hub');

  function makeNodes(list, kind) {
    return list.map(function (ll) {
      var p = xy(ll);
      var arc = el('path', { d: arcD(p), class: 'net-arc ' + (kind === 'lab' ? 'net-arc-out' : 'net-arc-in') }, gArcs);
      var len = arc.getTotalLength();
      if (!reduce) { arc.style.strokeDasharray = len; arc.style.strokeDashoffset = len; }
      var g = el('g', { class: 'net-pin ' + kind, transform: 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')' }, gPins);
      var r = kind === 'lab' ? 3.6 : 2.6;
      el('circle', { r: r, class: 'halo', style: '--dl:' + (Math.random() * 3).toFixed(2) + 's' }, g);
      if (kind === 'lab') el('rect', { x: -5.5, y: -5.5, width: 11, height: 11, rx: 2, class: 'sq', transform: 'rotate(45)' }, g);
      el('circle', { r: r, class: 'core' }, g);
      return { p: p, arc: arc, len: len, g: g };
    });
  }
  var players = makeNodes(PLAYERS, 'player');
  var labs = makeNodes(LABS, 'lab');

  /* ambient "more people joining": random land dots that twinkle */
  function ambient(pts) {
    for (var i = 0; i < 170; i++) {
      var q = pts[(Math.random() * pts.length) | 0];
      el('circle', { cx: q[0], cy: q[1], r: 1.5, class: 'net-amb',
        style: '--d:' + (3 + Math.random() * 5).toFixed(2) + 's;--dl:' + (-Math.random() * 8).toFixed(2) + 's' }, gAmb);
    }
  }
  var mapSrc = svg.querySelector('.net-map').getAttribute('href');
  if (window.fetch) {
    fetch(mapSrc).then(function (r) { return r.text(); }).then(function (t) {
      var pts = [], re = /M([\d.]+) ([\d.]+)h0/g, m;
      while ((m = re.exec(t))) pts.push([+m[1], +m[2]]);
      if (pts.length) ambient(pts);
    }).catch(function () {});
  }

  /* reveal: pins switch on one by one, arcs draw toward the hub */
  var revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    var all = players.concat(labs).sort(function () { return Math.random() - 0.5; });
    all.forEach(function (n, i) {
      var t = reduce ? 0 : 120 + i * 45;
      setTimeout(function () {
        n.g.classList.add('on');
        if (!reduce) {
          n.arc.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.3,.7,.2,1)';
          n.arc.style.strokeDashoffset = 0;
        }
      }, t);
    });
  }

  /* packets: player -> hub (cyan), then hub -> lab (orange) */
  var packets = [], running = false, last = 0, spawnAcc = 0, arrivals = 0;
  function packet(node, out) {
    var col = out ? '#ff9a6b' : '#7ff0ff';
    var g = el('g', { class: 'net-packet' }, gPk);
    var tail = [];
    for (var i = 0; i < 4; i++) tail.push(el('circle', { r: 2.6 - i * 0.5, fill: col, opacity: (1 - i * 0.22).toFixed(2) }, g));
    var head = el('circle', { r: 2.2, fill: '#fff' }, gPk);
    packets.push({ node: node, out: out, t: 0, dur: 1500 + Math.random() * 900, g: g, tail: tail, head: head });
  }
  function flash(target) {
    target.classList.remove('hit', 'flash');
    void target.getBBox();
    target.classList.add(target === hub ? 'flash' : 'hit');
    setTimeout(function () { target.classList.remove('hit', 'flash'); }, 350);
  }
  function ease(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
  function frame(now) {
    if (!running) return;
    var dt = last ? Math.min(now - last, 60) : 16;
    last = now;
    spawnAcc += dt;
    if (spawnAcc > 210 && packets.length < 30) {
      spawnAcc = 0;
      packet(players[(Math.random() * players.length) | 0], false);
    }
    for (var i = packets.length - 1; i >= 0; i--) {
      var k = packets[i];
      k.t += dt;
      var u = Math.min(k.t / k.dur, 1);
      for (var j = 0; j < k.tail.length; j++) {
        var v = ease(Math.max(u - j * 0.025, 0));
        /* arcs run pin -> hub; outgoing packets travel them backwards */
        var pt = k.node.arc.getPointAtLength(k.node.len * (k.out ? 1 - v : v));
        k.tail[j].setAttribute('cx', pt.x); k.tail[j].setAttribute('cy', pt.y);
        if (j === 0) { k.head.setAttribute('cx', pt.x); k.head.setAttribute('cy', pt.y); }
      }
      if (u >= 1) {
        k.g.remove(); k.head.remove(); packets.splice(i, 1);
        if (!k.out) {
          flash(hub);
          if (++arrivals % 2 === 0) packet(labs[(Math.random() * labs.length) | 0], true);
        } else flash(k.node.g);
      }
    }
    requestAnimationFrame(frame);
  }
  function start() { if (running || reduce) return; running = true; last = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }

  var inView = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        inView = e.isIntersecting;
        if (inView) { reveal(); setTimeout(function () { if (inView && !document.hidden) start(); }, 600); } else stop();
      });
    }, { threshold: 0.15 }).observe(root);
  } else { inView = true; reveal(); start(); }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else if (inView) start();
  });
})();
