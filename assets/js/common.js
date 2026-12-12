/* RoboTrainerXR — shared page chrome, data helpers and components. */
(function () {
  'use strict';
  var ROOT = document.documentElement.getAttribute('data-root') || '';
  var PAGE = document.documentElement.getAttribute('data-page') || '';
  var HF = 'https://huggingface.co/RoboTrainerXR';

  var ICON = {
    mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01"/></svg>',
    hf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.4 2.1 2 3.5 2s2.5-.6 3.5-2"/><path d="M9 10h.01M15 10h.01"/></svg>',
    paper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h7M9 17h7"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    db: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function pct(x, d) { return (x * 100).toFixed(d == null ? 1 : d) + '%'; }
  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  function mean(a) { return a.length ? sum(a) / a.length : 0; }

  /* ---------- header & footer ---------- */
  var STORE = 'https://www.meta.com/s/296noXm9v6';            /* Meta Quest test channel */
  var DEMO = 'https://github.com/FacedancerM/RoboTrainerXR-Downloads/releases/tag/v0.8.111-code151';
  var MAIL = 'hi@cosmicflow.world';
  var PILOT = 'https://iamrobot.world/#apply';
  function logo(home, cls) {
    return '<a class="logo' + (cls || '') + '" href="' + home + '" aria-label="RoboTrainerXR home"><img class="logo-icon" src="' + ROOT + 'assets/brand/icon-64.png" alt="" width="28" height="28"><img class="logo-word" src="' + ROOT + 'assets/brand/wordmark-ink.png" alt="RoboTrainerXR" width="719" height="56"></a>';
  }
  var YT = 'https://www.youtube.com/@BenMaMR';
  function header() {
    var el = document.getElementById('site-header');
    if (!el) return;
    var home = ROOT + './';
    var links = [
      ['how', 'How it works', home + '#how'], ['labs', 'For teams', home + '#labs'],
      ['tasks', 'Tasks', ROOT + 'tasks/'], ['data', 'Data', ROOT + 'data/'], ['research', 'Research', ROOT + 'research/']
    ];
    el.className = 'site-header';
    el.innerHTML =
      '<div class="wrap nav">' +
      logo(home) +
      '<nav class="nav-links" id="nav-links" aria-label="Main">' + links.map(function (l) {
        return '<a href="' + l[2] + '"' + (PAGE === l[0] ? ' aria-current="page"' : '') + '>' + l[1] + '</a>';
      }).join('') + '<a class="nav-contact" href="' + home + '#contact">Contact us</a></nav>' +
      '<div class="nav-right">' +
      '<a class="icon-link hide-sm" href="' + HF + '" target="_blank" rel="noopener" title="Datasets on Hugging Face" aria-label="Datasets on Hugging Face">' + ICON.db + '</a>' +
      '<a class="btn btn-primary btn-sm" href="' + home + '#contact">Contact us</a>' +
      '<button class="nav-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav-links">' + ICON.menu + '</button>' +
      '</div></div>';
    if (window.I18N) { var nr = el.querySelector('.nav-right'); nr.insertBefore(window.I18N.button(), nr.querySelector('.btn')); }
    var t = el.querySelector('.nav-toggle');
    t.addEventListener('click', function () {
      var open = el.classList.toggle('nav-open');
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    function closeMenu() { el.classList.remove('nav-open'); t.setAttribute('aria-expanded', 'false'); }
    el.querySelectorAll('.nav-links a').forEach(function (a) { a.addEventListener('click', closeMenu); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.classList.contains('nav-open')) { closeMenu(); t.focus(); } });
  }
  function footer() {
    var el = document.getElementById('site-footer');
    if (!el) return;
    el.className = 'site-footer';
    el.innerHTML =
      '<div class="wrap footer-grid">' +
      '<div>' + logo(ROOT + './') +
      '<p>The VR robot-training platform: players teach robots, robot teams get the data. Made by CosmicFlow Technology.</p></div>' +
      '<div><h4>Play</h4><a href="' + DEMO + '" target="_blank" rel="noopener">Download the Quest demo</a><a href="' + STORE + '" target="_blank" rel="noopener">Meta Quest test channel</a><a href="' + ROOT + './#how">How it works</a><a href="' + ROOT + './#faq">FAQ</a><a href="' + YT + '" target="_blank" rel="noopener">YouTube</a><a href="https://devpost.com/software/robotrainerxr" target="_blank" rel="noopener">Devpost</a></div>' +
      '<div><h4>For teams</h4><a href="' + ROOT + 'tasks/">Tasks</a><a href="' + ROOT + 'data/">Data</a><a href="' + HF + '" target="_blank" rel="noopener">Hugging Face</a></div>' +
      '<div><h4>Research</h4><a href="' + ROOT + 'research/">Research overview</a><a href="' + ROOT + 'results/">Per-task results</a><a href="' + ROOT + 'research/robojackvr/">RoboJackVR paper</a><a href="' + ROOT + 'research/robojackvr/#bibtex">Citation</a><a href="' + ROOT + 'v1/">Previous homepage</a></div>' +
      '<div><h4>Contact</h4><a href="mailto:' + MAIL + '">' + MAIL + '</a><a href="' + PILOT + '" target="_blank" rel="noopener">Discuss a data collection pilot</a><a href="mailto:' + MAIL + '?subject=RoboTrainerXR%20investor%20inquiry">Investor inquiries</a></div>' +
      '</div>' +
      '<div class="wrap" style="margin-top:28px;font-size:12.5px">Datasets released under CC BY-NC 4.0. Task definitions come from the <a href="https://libero-project.github.io/" target="_blank" rel="noopener">LIBERO</a> and RoboEval benchmarks; scene names and instructions follow their task identifiers. Meta Quest is a trademark of Meta Platforms, Inc.</div>';
  }

  /* ---------- data ---------- */
  var cache = {};
  function load(name) {
    if (!cache[name]) {
      cache[name] = fetch(ROOT + 'assets/data/' + name + '.json').then(function (r) {
        if (!r.ok) throw new Error(name + ' ' + r.status);
        return r.json();
      });
    }
    return cache[name];
  }
  function clipUrl(t) { return ROOT + 'assets/clips/' + t.id + '.mp4'; }
  function posterUrl(t) { return ROOT + 'assets/posters/' + t.id + '.jpg'; }

  /* Arm summary: per-seed success rate for a scope ('covered66' | 'all90') and eval ('heldout' | 'official'). */
  function armRates(res, arm, scope, ev) {
    var nTasks = scope === 'covered66' ? res.tasks.filter(function (t) { return t.covered; }).length : res.tasks.length;
    var per = ev === 'heldout' ? res.protocol.heldout_cases_per_task : res.protocol.official_cases_per_task;
    return arm.totals[ev][scope].map(function (s) { return s / (nTasks * per); });
  }

  /* ---------- video helper: lazy autoplay muted clips ---------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else if (!v.paused) { v.pause(); }
    });
  }, { rootMargin: '120px' }) : null;
  function lazyVideo(v) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (io) io.observe(v); else { v.src = v.dataset.src; }
  }
  function videoTag(t, cls) {
    return '<video class="' + (cls || '') + '" muted loop playsinline preload="none" poster="' + posterUrl(t) + '" data-src="' + clipUrl(t) + '" aria-label="VR demonstration: ' + esc(t.instruction) + '"></video>';
  }

  /* ---------- leaderboard ---------- */
  function leaderboard(el, res, opts) {
    opts = opts || {};
    var state = { scope: 'covered66', ev: 'heldout' };
    el.innerHTML =
      '<div class="board-head">' +
      '<div class="controls">' +
      '<span class="seg-label">Tasks</span><div class="seg" data-k="scope"><button data-v="covered66" aria-pressed="true">66 with VR data</button><button data-v="all90" aria-pressed="false">All 90</button></div>' +
      '<span class="seg-label">Test</span><div class="seg" data-k="ev"><button data-v="heldout" aria-pressed="true">Held-out states</button><button data-v="official" aria-pressed="false">Official states</button></div>' +
      '</div>' +
      '<div class="legend"><span><i class="sw sw-std"></i>Standard data only</span><span><i class="sw sw-vr"></i>Uses VR data</span><span><i class="sw-dot"></i>One seed</span></div>' +
      '</div>' +
      '<div class="axis" aria-hidden="true"><span></span><span></span><span class="ticks"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></span><span></span></div>' +
      '<ol class="board"></ol>' +
      '<div class="board-foot">LIBERO-90, same ACT policy trained from scratch on each data recipe; mean of four training seeds (dots). ' +
      'Held-out: 10 unseen initial states per task; official: 5 LIBERO initial states per task. Rows below the dashed line are update-matched controls trained for 210k updates, as many as the VR + standard 25% arm.</div>';
    var ol = el.querySelector('.board');
    function render() {
      var main = res.arms.slice(0, 4).map(function (a) { return { a: a, r: armRates(res, a, state.scope, state.ev) }; });
      var ctl = res.arms.slice(4).map(function (a) { return { a: a, r: armRates(res, a, state.scope, state.ev) }; });
      main.sort(function (x, y) { return mean(y.r) - mean(x.r); });
      function row(x, i, sep) {
        var m = mean(x.r);
        var dots = x.r.map(function (v, j) {
          return '<span class="seed" style="left:' + (v * 100).toFixed(2) + '%" title="Seed ' + res.protocol.seeds[j] + ': ' + pct(v) + '"></span>';
        }).join('');
        return '<li class="' + (sep ? 'sep' : '') + '"><span class="rank">' + (i < 0 ? '–' : i + 1) + '</span>' +
          '<span class="name">' + esc(x.a.label) + '<small>' + (x.a.demos_per_task === 30 ? '~20 VR + 10 standard' : (x.a.kind === 'vr' ? '~' + x.a.demos_per_task + ' VR' : x.a.demos_per_task + ' standard')) + ' demos / task · ' + x.a.updates + ' updates</small></span>' +
          '<span class="bar" role="img" aria-label="' + esc(x.a.label) + ' ' + pct(m) + '"><span class="fill ' + x.a.kind + '" style="width:' + (m * 100).toFixed(2) + '%"></span>' + dots + '</span>' +
          '<span class="val">' + pct(m) + '</span></li>';
      }
      ol.innerHTML = main.map(function (x, i) { return row(x, i, false); }).join('') +
        ctl.map(function (x, i) { return row(x, -1, i === 0); }).join('');
      if (opts.onChange) opts.onChange(state);
    }
    el.querySelectorAll('.seg').forEach(function (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        state[seg.dataset.k] = b.dataset.v; render();
      });
    });
    render();
    return state;
  }

  /* ---------- task drawer ---------- */
  var drawerEl;
  function ensureDrawer() {
    if (drawerEl) return drawerEl;
    var bd = document.createElement('div'); bd.className = 'drawer-backdrop';
    drawerEl = document.createElement('aside'); drawerEl.className = 'drawer'; drawerEl.setAttribute('role', 'dialog'); drawerEl.setAttribute('aria-modal', 'true'); drawerEl.setAttribute('aria-label', 'Task details');
    document.body.appendChild(bd); document.body.appendChild(drawerEl);
    bd.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('drawer-open')) return;
      if (e.key === 'Escape') { closeDrawer(); return; }
      if (e.key === 'Tab') {
        var f = drawerEl.querySelectorAll('a[href], button, video[controls], [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!drawerEl.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    });
    return drawerEl;
  }
  var lastFocus = null;
  function closeDrawer() {
    if (!document.body.classList.contains('drawer-open')) return;
    document.body.classList.remove('drawer-open');
    if (drawerEl) drawerEl.setAttribute('aria-hidden', 'true');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    if (drawerEl) { var v = drawerEl.querySelector('video'); if (v) v.pause(); }
    if (location.hash.indexOf('#task=') === 0) history.replaceState(null, '', location.pathname + location.search);
  }
  var SHORT = { std100: 'Standard 100%', vr: 'VR only', mix: 'VR + std 25%', std25: 'Standard 25%', vr_210k: 'VR only · 210k', std25_210k: 'Std 25% · 210k' };
  function pips(arr, per, kind) {
    return arr.map(function (s) {
      return '<span class="pip ' + (s ? 'on ' + kind : '') + '" title="' + s + '/' + per + '" style="' + (s ? 'opacity:' + (0.35 + 0.65 * s / per).toFixed(2) : '') + '">' + s + '</span>';
    }).join('');
  }
  /* task: catalog entry (may be null); row: results row (may be null); res: results.json */
  function openTask(task, row, res) {
    var d = ensureDrawer();
    if (!document.body.classList.contains('drawer-open')) lastFocus = document.activeElement;
    var title = (task && task.instruction) || (row && row.instruction) || '';
    var html = '<div class="drawer-head"><span class="tag">' + esc(task ? task.suite_label : 'LIBERO-90') + (task && task.scene ? ' · ' + esc(task.scene) : (row && row.scene ? ' · ' + esc(row.scene) : '')) + '</span>' +
      '<button class="drawer-close" type="button" aria-label="Close">' + ICON.close + '</button></div><div class="drawer-body">';
    if (task) {
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      html += '<video ' + (still ? 'controls ' : 'autoplay ') + 'muted loop playsinline poster="' + posterUrl(task) + '" src="' + clipUrl(task) + '"></video>';
    } else {
      html += '<div class="noclip">No VR demonstrations were collected for this task.<br>It is evaluated to show how far each recipe generalises.</div>';
    }
    html += '<h3>' + esc(title) + '</h3>';
    if (task) {
      html += '<div class="kv"><div><b>' + fmt(task.episodes) + '</b><span>VR demonstrations</span></div>' +
        '<div><b>' + fmt(task.frames) + '</b><span>frames at 20 Hz</span></div>' +
        '<div><b>' + task.mean_seconds + ' s</b><span>mean length</span></div></div>' +
        '<p class="note" style="margin-top:0">' + (task.clip.source === 'vr-rerender' ? 'Clip: the original VR run behind public episode ' + task.clip.episode_index + ' (' + task.clip.seconds + ' s), re-rendered from its recorded states, ' + (task.dataset === 'libero' ? 'agent-view' : 'external') + ' camera, ' : 'Clip: one successful public demonstration (episode ' + task.clip.episode_index + ', ' + task.clip.seconds + ' s), ' + (task.dataset === 'libero' ? 'agent-view' : 'external') + ' camera, ') + (task.clip.speed > 1.05 ? 'played at ' + task.clip.speed + '× speed' : 'played in real time') + '. ' +
        '<a href="https://huggingface.co/datasets/' + task.repo + '" target="_blank" rel="noopener">Open dataset ↗</a></p>' +
        '<p class="mono" style="font-size:11.5px;color:var(--ink-3);word-break:break-all;margin:6px 0 0">' + esc(task.task_id) + '</p>';
    }
    var r = row || (task && task.results ? task : null);
    if (r && res) {
      var src = row || task.results;
      html += '<h3 style="font-size:17px;margin-top:26px">Policy success on this task</h3>' +
        '<table class="seedtable"><thead><tr><th>Training data</th><th>Held-out</th><th class="n">Mean</th><th>Official</th><th class="n">Mean</th></tr></thead><tbody>' +
        res.arms.map(function (a) {
          var h = src[a.key].heldout, o = src[a.key].official;
          return '<tr><td>' + esc(SHORT[a.key] || a.label) + '</td><td><span class="pips">' + pips(h, 10, a.kind) + '</span></td><td class="n">' + pct(mean(h) / 10, 0) + '</td>' +
            '<td><span class="pips">' + pips(o, 5, a.kind) + '</span></td><td class="n">' + pct(mean(o) / 5, 0) + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="note">Each square is one training seed (' + res.protocol.seeds.join(', ') + '); the number is successes out of 10 held-out or 5 official initial states.</p>';
    }
    html += '</div>';
    d.innerHTML = html;
    d.querySelector('.drawer-close').addEventListener('click', closeDrawer);
    document.body.classList.add('drawer-open');
    d.removeAttribute('aria-hidden');
    d.setAttribute('aria-label', 'Task details: ' + title);
    d.scrollTop = 0;
    var id = (task && task.id) || (row && row.name);
    if (id) history.replaceState(null, '', '#task=' + id);
    d.querySelector('.drawer-close').focus({ preventScroll: true });
  }

  /* ---------- task card ---------- */
  function taskCard(t, res) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'task-card'; b.dataset.id = t.id;
    var right = '';
    if (t.results && res) {
      var vr = t.results.vr.heldout;
      right = '<span class="ok" title="VR-only policy, held-out success (mean of 4 seeds)">VR-only ' + pct(mean(vr) / 10, 0) + '</span>';
    } else {
      right = '<span>' + t.mean_seconds + ' s avg</span>';
    }
    b.innerHTML = '<div class="media">' + videoTag(t) + '<span class="badge">' + esc(t.suite_label) + '</span></div>' +
      '<div class="body">' + (t.scene ? '<span class="scene">' + esc(t.scene) + '</span>' : '') + '<span class="title">' + esc(t.instruction) + '</span>' +
      '<span class="meta"><span>' + t.episodes + ' demos</span>' + right + '</span></div>';
    b.addEventListener('click', function () { openTask(t, null, res); });
    lazyVideo(b.querySelector('video'));
    return b;
  }

  function copyButtons(scope) {
    (scope || document).querySelectorAll('.copy[data-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = document.getElementById(btn.dataset.target).innerText.replace(/^(>>>|\$) /gm, '');
        function flash(msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = 'Copy'; }, 1600); }
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { flash('Copied'); }, function () { flash('Select & copy'); });
        else flash('Select & copy');
      });
    });
  }

  header(); footer(); copyButtons();
  window.IAR = { ROOT: ROOT, ICON: ICON, esc: esc, fmt: fmt, pct: pct, mean: mean, sum: sum, load: load,
    clipUrl: clipUrl, posterUrl: posterUrl, videoTag: videoTag, lazyVideo: lazyVideo,
    leaderboard: leaderboard, openTask: openTask, armRates: armRates, taskCard: taskCard };
})();
