(function () {
  'use strict';
  var I = window.IAR;

  /* click-to-play: our own copy of each video (YouTube is blocked in mainland China).
     Subtitles follow the page language; a YouTube link stays as an alternative. */
  document.querySelectorAll('.media-card[data-video]').forEach(function (card) {
    var btn = card.querySelector('.play');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var v = document.createElement('video');
      v.className = 'media-fill'; v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
      v.src = I.ROOT + card.dataset.video;
      if (card.dataset.poster) v.poster = I.ROOT + card.dataset.poster;
      v.setAttribute('aria-label', card.dataset.title || 'Video');
      if (card.dataset.captions) {
        [['en', 'English'], ['zh', '中文']].forEach(function (l) {
          var t = document.createElement('track');
          t.kind = 'subtitles'; t.srclang = l[0]; t.label = l[1]; t.src = I.ROOT + card.dataset.captions + '.' + l[0] + '.vtt';
          v.appendChild(t);
        });
        var pick = function () {
          var lang = window.I18N ? window.I18N.lang() : 'en';
          for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = v.textTracks[i].language === lang ? 'showing' : 'hidden';
        };
        v.addEventListener('loadedmetadata', pick);
        document.addEventListener('langchange', pick);
      }
      card.innerHTML = '';
      card.appendChild(v);
      if (card.dataset.yt) {
        var yt = document.createElement('a');
        yt.className = 'yt-alt'; yt.href = 'https://www.youtube.com/watch?v=' + card.dataset.yt; yt.target = '_blank'; yt.rel = 'noopener';
        yt.textContent = 'YouTube ↗';
        card.appendChild(yt);
      }
      card.classList.add('playing');
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      v.focus();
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
    if (mosaic) mosaic.innerHTML = cols.map(function (c) {
      var tiles = c.slice(0, 6).map(function (t) {
        return '<div class="tile"><img src="' + I.ROOT + 'assets/posters/' + t.id + '.jpg" alt="" loading="lazy" width="256" height="256"></div>';
      }).join('');
      return '<div class="mosaic-col">' + tiles + tiles + '</div>';
    }).join('');

    if (document.getElementById('board')) I.leaderboard(document.getElementById('board'), res);
  }).catch(function (e) {
    console.error(e);
    var b = document.getElementById('board'); if (b) b.innerHTML = '<p class="empty">The results chart could not be loaded. See the <a href="' + I.ROOT + 'results/">results page</a> or the <a href="https://arxiv.org/abs/2611.33731">preprint</a>.</p>';
  });
})();
