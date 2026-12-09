(function () {
  'use strict';
  var I = window.IAR;

  Promise.all([I.load('tasks'), I.load('results')]).then(function (d) {
    var catalog = {}; d[0].tasks.forEach(function (t) { catalog[t.id] = t; });
    var res = d[1];
    I.leaderboard(document.getElementById('board'), res);

    var state = { scope: 'covered', ev: 'heldout', sort: null, dir: 'desc' };
    var table = document.getElementById('heat');
    var per = function () { return state.ev === 'heldout' ? res.protocol.heldout_cases_per_task : res.protocol.official_cases_per_task; };
    function val(row, key) { return I.mean(row[key][state.ev]) / per(); }
    function cellStyle(v) {
      var p = Math.round(4 + v * 96);
      return 'background:color-mix(in oklab, var(--heat) ' + p + '%, var(--surface));color:' + (v > 0.55 ? '#fff' : 'var(--ink)');
    }
    function render() {
      var rows = res.tasks.filter(function (t) {
        return state.scope === 'all' || (state.scope === 'covered' ? t.covered : !t.covered);
      });
      if (state.sort) {
        rows = rows.slice().sort(function (a, b) {
          var x = state.sort === 'task' ? a.instruction.localeCompare(b.instruction) : val(a, state.sort) - val(b, state.sort);
          return state.dir === 'desc' ? -x : x;
        });
      }
      var head = '<thead><tr><th class="task-col"><button data-k="task"' + (state.sort === 'task' ? ' data-sort="' + state.dir + '"' : '') + '>Task (' + rows.length + ')</button></th>' +
        res.arms.map(function (a) {
          return '<th><button data-k="' + a.key + '"' + (state.sort === a.key ? ' data-sort="' + state.dir + '"' : '') + ' title="Sort by ' + I.esc(a.label) + '">' + I.esc(a.label.replace(', matched updates', ' · 210k')) + '</button></th>';
        }).join('') + '</tr></thead>';
      var avg = '<tr class="avg"><td class="task"><b>Average</b></td>' + res.arms.map(function (a) {
        var v = I.mean(rows.map(function (r) { return val(r, a.key); }));
        return '<td style="' + cellStyle(v) + ';font-weight:700">' + Math.round(v * 100) + '</td>';
      }).join('') + '</tr>';
      var body = rows.map(function (r) {
        return '<tr data-name="' + I.esc(r.name) + '" tabindex="0" aria-label="Open details for ' + I.esc(r.instruction) + '"><td class="task" title="' + I.esc(r.instruction) + '"><small>' + I.esc(r.scene || '') + '</small>' + I.esc(r.instruction) + (r.covered ? '' : '<span class="nov">no VR</span>') + '</td>' +
          res.arms.map(function (a) {
            var v = val(r, a.key);
            return '<td style="' + cellStyle(v) + '" title="' + I.esc(a.label) + ': ' + r[a.key][state.ev].join(' / ') + ' of ' + per() + ' per seed">' + Math.round(v * 100) + '</td>';
          }).join('') + '</tr>';
      }).join('');
      table.innerHTML = head + '<tbody>' + avg + body + '</tbody>';
    }
    table.addEventListener('click', function (e) {
      var b = e.target.closest('th button');
      if (b) {
        var k = b.dataset.k;
        if (state.sort === k) state.dir = state.dir === 'desc' ? 'asc' : 'desc';
        else { state.sort = k; state.dir = k === 'task' ? 'asc' : 'desc'; }
        render();
        var nb = table.querySelector('th button[data-k="' + k + '"]'); if (nb) nb.focus();
        return;
      }
      var tr = e.target.closest('tbody tr[data-name]');
      if (tr) openRow(tr);
    });
    function openRow(tr) {
      var row = res.tasks.filter(function (t) { return t.name === tr.dataset.name; })[0];
      I.openTask(row.id ? catalog[row.id] : null, row, res);
    }
    table.addEventListener('keydown', function (e) {
      var tr = e.target.closest && e.target.closest('tbody tr[data-name]');
      if (tr && e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRow(tr); }
    });
    ['h-scope', 'h-ev'].forEach(function (id) {
      var seg = document.getElementById(id);
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        state[id === 'h-scope' ? 'scope' : 'ev'] = b.dataset.v; render();
      });
    });
    render();
  }).catch(function (e) {
    console.error(e);
    document.getElementById('board').innerHTML = '<p class="empty">Results could not be loaded. Serve the site over HTTP (e.g. <code>python3 -m http.server</code>).</p>';
  });
})();
