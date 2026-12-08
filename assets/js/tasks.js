(function () {
  'use strict';
  var I = window.IAR;
  var SUITES = ['all', 'libero_10', 'libero_90', 'libero_spatial', 'libero_object', 'libero_goal', 'roboeval'];
  var ORDER = { libero_10: 0, libero_90: 1, libero_spatial: 2, libero_object: 3, libero_goal: 4, roboeval: 5 };

  Promise.all([I.load('tasks'), I.load('results')]).then(function (d) {
    var tasks = d[0].tasks, res = d[1];
    var state = { suite: 'all', q: '', sort: 'suite' };
    var chips = document.getElementById('chips'), grid = document.getElementById('grid'), count = document.getElementById('count');
    var labels = { all: 'All suites' };
    tasks.forEach(function (t) { labels[t.suite] = t.suite_label; });
    chips.innerHTML = SUITES.map(function (s) {
      var n = s === 'all' ? tasks.length : tasks.filter(function (t) { return t.suite === s; }).length;
      return '<button class="chip" data-s="' + s + '" aria-pressed="' + (s === 'all') + '">' + labels[s] + ' <span class="n">' + n + '</span></button>';
    }).join('');

    function vrScore(t) { return t.results ? I.mean(t.results.vr.heldout) : -1; }
    function render() {
      var q = state.q.trim().toLowerCase();
      var list = tasks.filter(function (t) {
        if (state.suite !== 'all' && t.suite !== state.suite) return false;
        if (!q) return true;
        return (t.instruction + ' ' + (t.scene || '') + ' ' + t.suite_label + ' ' + t.task_id).toLowerCase().indexOf(q) >= 0;
      });
      list.sort(function (a, b) {
        if (state.sort === 'demos') return b.episodes - a.episodes;
        if (state.sort === 'vr') return vrScore(b) - vrScore(a);
        return ORDER[a.suite] - ORDER[b.suite] || a.instruction.localeCompare(b.instruction);
      });
      grid.innerHTML = '';
      if (!list.length) { grid.innerHTML = '<p class="empty" style="grid-column:1/-1">No tasks match.</p>'; }
      list.forEach(function (t) { grid.appendChild(I.taskCard(t, res)); });
      var demos = I.sum(list.map(function (t) { return t.episodes; }));
      count.textContent = list.length + ' tasks · ' + I.fmt(demos) + ' demos';
    }
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      state.suite = b.dataset.s;
      chips.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      render();
    });
    var seg = document.getElementById('sort');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      state.sort = b.dataset.v; render();
    });
    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; render(); });
    render();

    var m = location.hash.match(/^#task=(.+)$/);
    if (m) {
      var t = tasks.filter(function (x) { return x.id === decodeURIComponent(m[1]); })[0];
      if (t) I.openTask(t, null, res);
    }
  }).catch(function (e) {
    console.error(e);
    document.getElementById('grid').innerHTML = '<p class="empty">Task data could not be loaded. Serve the site over HTTP (e.g. <code>python3 -m http.server</code>).</p>';
  });
})();
