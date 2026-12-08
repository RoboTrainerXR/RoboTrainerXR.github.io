(function () {
  'use strict';
  var I = window.IAR;
  var SUITES = ['all', 'libero_10', 'libero_90', 'libero_spatial', 'libero_object', 'libero_goal', 'roboeval'];

  Promise.all([I.load('tasks'), I.load('results')]).then(function (d) {
    var tasks = d[0].tasks, res = d[1];

    /* hero mosaic: 4 columns, each duplicated for a seamless vertical loop */
    var pick = tasks.filter(function (t, i) { return i % 3 === 0 || t.suite === 'roboeval'; });
    var cols = [[], [], [], []];
    pick.forEach(function (t, i) { cols[i % 4].push(t); });
    var mosaic = document.getElementById('mosaic');
    mosaic.innerHTML = cols.map(function (c) {
      var tiles = c.slice(0, 7).map(function (t) {
        return '<div class="tile">' + I.videoTag(t) + '<span class="tile-label"><b>' + I.esc(t.suite_label) + '</b>' + I.esc(t.instruction) + '</span></div>';
      }).join('');
      return '<div class="mosaic-col">' + tiles + tiles + '</div>';
    }).join('');
    mosaic.querySelectorAll('video').forEach(I.lazyVideo);
    if (window.innerWidth > 1000) {
      var last = mosaic.querySelector('.mosaic-col:nth-child(4)');
      if (last) last.remove();
    }

    /* leaderboard */
    I.leaderboard(document.getElementById('board'), res);

    /* task preview with suite chips */
    var chips = document.getElementById('suite-chips');
    var grid = document.getElementById('task-preview');
    var labels = { all: 'All' };
    tasks.forEach(function (t) { labels[t.suite] = t.suite_label; });
    var cur = 'all';
    chips.innerHTML = SUITES.map(function (s) {
      var n = s === 'all' ? tasks.length : tasks.filter(function (t) { return t.suite === s; }).length;
      return '<button class="chip" data-s="' + s + '" aria-pressed="' + (s === cur) + '">' + labels[s] + ' <span class="n">' + n + '</span></button>';
    }).join('');
    function render() {
      var list = tasks.filter(function (t) { return cur === 'all' || t.suite === cur; });
      if (cur === 'all') {
        var seen = {}; list = list.filter(function (t) { if (seen[t.suite] >= 2) return false; seen[t.suite] = (seen[t.suite] || 0) + 1; return true; });
      }
      grid.innerHTML = '';
      list.slice(0, 12).forEach(function (t) { grid.appendChild(I.taskCard(t, res)); });
    }
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      cur = b.dataset.s;
      chips.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      render();
    });
    render();
  }).catch(function (e) {
    console.error(e);
    document.getElementById('board').innerHTML = '<p class="empty">Results could not be loaded. Serve the site over HTTP (e.g. <code>python3 -m http.server</code>).</p>';
  });
})();
