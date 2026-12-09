(function () {
  'use strict';
  var I = window.IAR;

  /* click-to-play YouTube (privacy-enhanced; nothing loads from YouTube until clicked) */
  document.querySelectorAll('.media-card[data-yt]').forEach(function (card) {
    var btn = card.querySelector('.play');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + card.dataset.yt + '?autoplay=1&rel=0&playsinline=1';
      f.title = card.dataset.title || 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.className = 'media-fill';
      card.innerHTML = '';
      card.appendChild(f);
      card.classList.add('playing');
      f.focus();
    });
  });

  /* feature tabs */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('#ftabs [role="tab"]'));
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = null;
      if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      else if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (k === 'Home') n = tabs[0];
      else if (k === 'End') n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); select(n, true); }
    });
  });

  /* hero loop: pause control; start paused under reduced motion */
  var hv = document.querySelector('#trailer video'), lt = document.querySelector('#trailer .loop-toggle');
  function setLoop(play) {
    if (!hv) return;
    if (play) { var p = hv.play(); if (p && p.catch) p.catch(function () {}); } else hv.pause();
    if (lt) { lt.setAttribute('aria-pressed', play ? 'false' : 'true'); lt.setAttribute('aria-label', play ? 'Pause gameplay video' : 'Play gameplay video'); lt.classList.toggle('paused', !play); }
  }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { if (hv) hv.removeAttribute('autoplay'); setLoop(false); }
  if (lt) lt.addEventListener('click', function () { setLoop(hv.paused); });

  Promise.all([I.load('tasks'), I.load('results')]).then(function (d) {
    var tasks = d[0].tasks, res = d[1];

    /* video wall in the "for teams" card: columns duplicated for a seamless vertical loop */
    var pick = tasks.filter(function (t, i) { return i % 3 === 0 || t.suite === 'roboeval'; });
    var n = 4;
    var cols = []; for (var c = 0; c < n; c++) cols.push([]);
    pick.forEach(function (t, i) { cols[i % n].push(t); });
    var mosaic = document.getElementById('mosaic');
    mosaic.innerHTML = cols.map(function (c) {
      var tiles = c.slice(0, 6).map(function (t) {
        return '<div class="tile"><img src="' + I.ROOT + 'assets/posters/' + t.id + '.jpg" alt="" loading="lazy" width="256" height="256"></div>';
      }).join('');
      return '<div class="mosaic-col">' + tiles + tiles + '</div>';
    }).join('');

    I.leaderboard(document.getElementById('board'), res);
  }).catch(function (e) {
    console.error(e);
    document.getElementById('board').innerHTML = '<p class="empty">The results chart could not be loaded. See the <a href="results/">results page</a> or the <a href="https://arxiv.org/abs/2611.33731">preprint</a>.</p>';
  });
})();
