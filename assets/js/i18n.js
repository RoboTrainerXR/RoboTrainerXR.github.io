/* RoboTrainerXR — one-click English / 中文 switch.
   Pages are written in English. When Chinese is on, text is swapped in place from the
   dictionary in i18n-zh.js (window.I18N_ZH), including text that scripts add later.
   The English originals are kept, so switching back restores the page exactly. */
(function () {
  'use strict';
  var KEY = 'rtxr-lang';
  var INLINE = /^(B|STRONG|I|EM|A|CODE|SPAN|BR|SUP|SUB|SMALL|ABBR|KBD|MARK|U|S)$/;
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|PRE|TEXTAREA|CANVAS|VIDEO|IFRAME|TEMPLATE)$/;
  var ATTRS = ['aria-label', 'title', 'alt', 'placeholder', 'aria-valuetext'];
  var lang = 'en', busy = false, missing = /[?&]i18n-collect/.test(location.search) ? new Set() : null;
  var origHTML = new Map(), origText = new Map(), origAttr = new Map(), origTitle = null;

  function dict() { return window.I18N_ZH || { strings: {}, patterns: [] }; }
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lookup(s) {
    var d = dict(), k = norm(s);
    if (!k || !/[A-Za-z]/.test(k)) return null;
    if (/^[\w.\-\/:]+$/.test(k) && /[_\/.\-]/.test(k) && !/ /.test(k)) return null; /* ids, paths, file names */
    if (Object.prototype.hasOwnProperty.call(d.strings, k)) return d.strings[k];
    if (d.templates) {
      var nums = [], tk = k.replace(/\d+(?:[.,]\d+)*/g, function (m) { nums.push(m); return '{n}'; });
      if (nums.length && Object.prototype.hasOwnProperty.call(d.templates, tk)) {
        return d.templates[tk].replace(/\{(\d+)\}/g, function (_, i) { return nums[i - 1]; });
      }
    }
    var p = d.patterns || [];
    for (var i = 0; i < p.length; i++) {
      var m = k.match(p[i][0]);
      if (m) return typeof p[i][1] === 'function' ? p[i][1].apply(null, m) : k.replace(p[i][0], p[i][1]);
    }
    if (missing) missing.add(k);
    return null;
  }
  function t(s) { return lang === 'zh' ? (lookup(s) || s) : s; }

  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP.test(e.nodeName.toUpperCase()) || (e.hasAttribute && e.hasAttribute('data-i18n-skip'))) return true;
    }
    return false;
  }
  /* an element whose content is only text and inline tags is translated as one unit */
  var CONTAINER = /^(NAV|UL|OL|DL|TABLE|THEAD|TBODY|TR|SELECT|MAIN|SECTION|HEADER|FOOTER|ARTICLE|ASIDE|FORM|BODY)$/;
  function leafish(el) {
    if (!el.childNodes.length || CONTAINER.test(el.nodeName.toUpperCase())) return false;
    /* several inline elements with no text of their own (e.g. a row of links) are handled one by one */
    var own = false, kids = 0;
    for (var j = 0; j < el.childNodes.length; j++) {
      var n = el.childNodes[j];
      if (n.nodeType === 3 && /\S/.test(n.nodeValue)) own = true; else if (n.nodeType === 1) kids++;
    }
    if (!own && kids > 1) return false;
    for (var i = 0; i < el.childNodes.length; i++) {
      var c = el.childNodes[i];
      if (c.nodeType === 1 && (!INLINE.test(c.nodeName.toUpperCase()) || hooked(c) || !leafish2(c))) return false;
    }
    return /[A-Za-z]/.test(el.textContent);
  }
  /* inline children that scripts may hold on to (id, or a class on a non-link) keep the parent from being swapped whole */
  function hooked(c) { return c.id || (c.nodeName.toUpperCase() !== 'A' && c.className && typeof c.className === 'string' && !/^(k|s|muted|n|num|mono|hl)$/.test(c.className)); }
  function leafish2(el) {
    for (var i = 0; i < el.childNodes.length; i++) {
      var c = el.childNodes[i];
      if (c.nodeType === 1 && (!INLINE.test(c.nodeName.toUpperCase()) || hooked(c) || !leafish2(c))) return false;
    }
    return true;
  }

  function translateEl(el) {
    if (origHTML.has(el)) {
      /* a script may have rewritten it since: only keep the record if it still shows our text */
      if (el.innerHTML === origHTML.get(el).zh) return true;
      origHTML.delete(el);
    }
    var zh = lookup(el.innerHTML);
    if (zh == null) return false;
    origHTML.set(el, { en: el.innerHTML, zh: null });
    el.innerHTML = zh;
    origHTML.get(el).zh = el.innerHTML;
    return true;
  }
  function translateText(n) {
    var rec = origText.get(n);
    if (rec && n.nodeValue === rec.zh) return;
    var v = n.nodeValue, zh = lookup(v);
    if (zh == null) return;
    var lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
    origText.set(n, { en: v, zh: lead + zh + trail });
    n.nodeValue = lead + zh + trail;
  }
  function translateAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var v = el.getAttribute(a), m = origAttr.get(el) || {};
      if (m[a] && v === m[a].zh) continue;
      var zh = lookup(v);
      if (zh == null) continue;
      m[a] = { en: v, zh: zh }; origAttr.set(el, m);
      el.setAttribute(a, zh);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { if (root.parentNode && !skipped(root.parentNode)) translateText(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    (function visit(el) {
      if (SKIP.test(el.nodeName.toUpperCase()) || el.hasAttribute('data-i18n-skip')) return;
      translateAttrs(el);
      if (leafish(el)) { translateEl(el); return; }
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 1) visit(c);
        else if (c.nodeType === 3 && /[A-Za-z]/.test(c.nodeValue)) translateText(c);
      }
    })(root);
  }
  function restore() {
    origHTML.forEach(function (r, el) { if (el.innerHTML === r.zh) el.innerHTML = r.en; });
    origText.forEach(function (r, n) { if (n.nodeValue === r.zh) n.nodeValue = r.en; });
    origAttr.forEach(function (m, el) { for (var a in m) if (el.getAttribute(a) === m[a].zh) el.setAttribute(a, m[a].en); });
    origHTML.clear(); origText.clear(); origAttr.clear();
    if (origTitle != null) document.title = origTitle;
  }

  var mo = new MutationObserver(function (list) {
    if (lang !== 'zh' || busy) return;
    busy = true;
    list.forEach(function (m) {
      if (m.type === 'characterData') { if (m.target.parentNode && !skipped(m.target.parentNode)) walkUp(m.target.parentNode); }
      else if (m.type === 'attributes') { if (ATTRS.indexOf(m.attributeName) >= 0) translateAttrs(m.target); }
      else { if (m.target.nodeType === 1 && !skipped(m.target)) walkUp(m.target); }
    });
    busy = false;
  });
  /* translate the smallest translatable unit that contains a changed node */
  function walkUp(el) {
    var e = el;
    while (e.parentNode && e.parentNode.nodeType === 1 && leafish(e.parentNode) && e.parentNode !== document.body) e = e.parentNode;
    walk(e);
  }

  function apply(next, save) {
    lang = next === 'zh' ? 'zh' : 'en';
    if (save) { try { localStorage.setItem(KEY, lang); } catch (e) {} }
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.classList.toggle('lang-zh', lang === 'zh');
    busy = true;
    if (lang === 'zh') {
      if (origTitle == null) origTitle = document.title;
      var tt = lookup(origTitle); if (tt) document.title = tt;
      walk(document.body);
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    } else {
      mo.disconnect();
      restore();
    }
    busy = false;
    document.querySelectorAll('.lang-toggle').forEach(sync);
    document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  function sync(b) {
    b.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到中文');
    b.innerHTML = '<span class="' + (lang === 'en' ? 'on' : '') + '">EN</span><span class="' + (lang === 'zh' ? 'on' : '') + '">中</span>';
  }
  function button() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lang-toggle'; b.setAttribute('data-i18n-skip', '');
    b.addEventListener('click', function () { apply(lang === 'zh' ? 'en' : 'zh', true); });
    sync(b);
    return b;
  }

  function initial() {
    var q = (location.search.match(/[?&]lang=(zh|en)/) || [])[1];
    if (q) { try { localStorage.setItem(KEY, q); } catch (e) {} return q; }
    try { var s = localStorage.getItem(KEY); if (s) return s; } catch (e) {}
    return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
  }
  var start = initial();
  window.I18N = { t: t, lang: function () { return lang; }, set: function (l) { apply(l, true); }, button: button, lookup: lookup, missing: function () { return missing ? Array.from(missing) : []; } };
  /* run after the page's own scripts have built the header and content */
  function boot() { apply(start, false); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
