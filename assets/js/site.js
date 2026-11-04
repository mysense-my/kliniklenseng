/* Klinik Len Seng — motion + interaction engine.
   Motion and interaction for the site:
   appear-in-view, on-load rise, scroll-target transforms (+ spring smoothing), header hide/skin,
   tickers, per-character fade, counters, tabs/accordions, location cards, slideshow, menus. */
(function () {
  'use strict';
  var d = document, w = window, root = d.documentElement;
  var BP = function () { var x = w.innerWidth; return x >= 1200 ? 'd' : (x >= 810 ? 't' : 'p'); };
  var reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- springs (port of the template's duration/bounce solver) ---------- */
  function solveSpring(duration, bounce) {
    var EL = 0.001, z = Math.min(Math.max(1 - bounce, 0.05), 1), e = Math.min(Math.max(duration, 0.01), 10), f, df;
    if (z < 1) {
      var ct = function (t, zz) { return t * Math.sqrt(1 - zz * zz); };
      f = function (t) { var r = t * z, i = r * e, a = r; return EL - a / ct(t, z) * Math.exp(-i); };
      df = function (t) { var r = t * z * e, a = 0, s = z * z * t * t * e, c = Math.exp(-r), l = ct(t * t, z); var sign = (-f(t) + EL > 0) ? -1 : 1; return sign * ((a - s) * c) / l; };
    } else {
      f = function (t) { return -EL + Math.exp(-t * e) * (t * e + 1); };
      df = function (t) { return Math.exp(-t * e) * (-t * e * e); };
    }
    var g = 5 / e; for (var k = 1; k < 12; k++) g -= f(g) / df(g);
    var stiffness = g * g; return { k: stiffness, c: z * 2 * Math.sqrt(stiffness) };
  }
  function springCurve(k, c) { // position 0->1 for t seconds
    var z = c / (2 * Math.sqrt(k)), w0 = Math.sqrt(k);
    if (z < 1) { var x = w0 * Math.sqrt(1 - z * z); return function (t) { return 1 - Math.exp(-z * w0 * t) * ((z * w0) / x * Math.sin(x * t) + Math.cos(x * t)); }; }
    return function (t) { return 1 - Math.exp(-w0 * t) * (1 + w0 * t); };
  }
  var SPRINGS = {};
  function spring(dur, bounce) { var key = dur + '|' + bounce; return SPRINGS[key] || (SPRINGS[key] = solveSpring(dur, bounce)); }

  /* ---------- 1. appear effects ---------- */
  var EASE = { r: 'cubic-bezier(.12,.23,.5,1)', s: 'cubic-bezier(.44,0,.56,1)', l: 'linear' };
  function parseFrom(s) { var o = { o: 1, x: 0, y: 0, s: 1, r: 0 }; (s || '').split(';').forEach(function (p) { var kv = p.split(':'); if (kv.length === 2) o[kv[0].trim()] = parseFloat(kv[1]); }); return o; }
  function tf(v) { return 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.s + ') rotate(' + v.r + 'deg)'; }
  function bpOk(el, attr) { var b = el.getAttribute(attr); return !b || b.indexOf(BP()) > -1; }
  function setStart(el) {
    var f = parseFrom(el.getAttribute('data-from'));
    el.style.transition = 'none'; el.style.opacity = f.o; el.style.transform = tf(f);
  }
  function play(el, show) {
    var f = parseFrom(el.getAttribute('data-from'));
    var dur = parseFloat(el.getAttribute('data-dur') || '.8'), dl = show ? parseFloat(el.getAttribute('data-delay') || '0') : 0;
    var ez = EASE[el.getAttribute('data-ease') || 'r'] || el.getAttribute('data-ease');
    el.style.transition = 'opacity ' + dur + 's ' + ez + ' ' + dl + 's, transform ' + dur + 's ' + ez + ' ' + dl + 's';
    if (show) { el.style.opacity = 1; el.style.transform = 'none'; } else { el.style.opacity = f.o; el.style.transform = tf(f); }
  }
  function visRatio(entry) { var b = entry.boundingClientRect; if (b.height === 0) return entry.isIntersecting ? 1 : 0; return entry.isIntersecting ? entry.intersectionRect.height / Math.min(b.height, w.innerHeight) : 0; }
  var TH = []; for (var i = 0; i <= 20; i++) TH.push(i / 20);
  var apIO = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      var el = en.target, thr = parseFloat(el.getAttribute('data-thr') || '.5'), once = el.getAttribute('data-once') !== '0';
      var inV = visRatio(en) >= Math.max(thr, 0.0001) - 1e-6 && en.isIntersecting;
      if (inV && !el._in) { el._in = true; if (once && el._done) return; el._done = true; play(el, true); fire(el); }
      else if (!inV && el._in) { el._in = false; if (!once) play(el, false); }
    });
  }, { threshold: TH });
  function fire(el) { el.querySelectorAll('[data-count]').forEach(count); if (el.hasAttribute('data-count')) count(el); }
  function initAppear() {
    d.querySelectorAll('[data-ap]').forEach(function (el) {
      if (!bpOk(el, 'data-ap-bp') || reduce) { el.style.opacity = ''; el.style.transform = ''; el.removeAttribute('data-ap'); return; }
      setStart(el); apIO.observe(el);
    });
    var loads = d.querySelectorAll('[data-load]');
    var go = function () { loads.forEach(function (el) { if (!bpOk(el, 'data-ap-bp') || reduce) { el.style.opacity = ''; el.style.transform = ''; return; } requestAnimationFrame(function () { play(el, true); fire(el); }); }); };
    loads.forEach(function (el) { if (bpOk(el, 'data-ap-bp') && !reduce) setStart(el); });
    (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(function () { setTimeout(go, 60); });
  }

  /* ---------- 2. counters ---------- */
  function count(el) {
    if (el._counting && el.getAttribute('data-replay') !== '1') return;
    var to = parseFloat(el.getAttribute('data-count')), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
    var sep = el.getAttribute('data-sep') === '1', fmt = function (v) { var s = v.toFixed(dec); return sep ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : s; }, dec = (String(to).split('.')[1] || '').length, delay = parseFloat(el.getAttribute('data-cdelay') || '0') * 1000;
    var sp = spring(parseFloat(el.getAttribute('data-cdur') || '1'), 0), curve = springCurve(sp.k, sp.c), dur = parseFloat(el.getAttribute('data-cdur') || '1');
    el._counting = true; el.textContent = pre + fmt(0) + suf;
    if (reduce) { el.textContent = pre + fmt(to) + suf; return; }
    setTimeout(function () {
      var t0 = performance.now();
      (function step(now) { var t = Math.min((now - t0) / 1000, dur), v = t >= dur ? to : to * curve(t); el.textContent = pre + fmt(v) + suf; if (t < dur) requestAnimationFrame(step); })(t0);
    }, delay);
  }
  function initCounters() {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { var el = en.target; if (en.isIntersecting) { if (!el._seen || el.getAttribute('data-replay') === '1') { el._seen = true; el._counting = false; count(el); } } }); }, { threshold: 0 });
    d.querySelectorAll('[data-count]').forEach(function (el) { if (!el.closest('[data-ap],[data-load]')) io.observe(el); else if (el.getAttribute('data-replay') === '1') io.observe(el); });
  }

  /* ---------- 3. per-character fade (opacity .3 -> 1, .02s stagger) ---------- */
  function initChars() {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (!en.isIntersecting) return; var el = en.target; io.unobserve(el);
        el.querySelectorAll('.ch').forEach(function (c, i) { c.style.transitionDelay = (i * 0.02) + 's'; c.style.opacity = 1; }); });
    }, { threshold: 0 });
    d.querySelectorAll('[data-chars]').forEach(function (el) {
      if (reduce) return;
      var walk = function (n) {
        Array.prototype.slice.call(n.childNodes).forEach(function (c) {
          if (c.nodeType === 3) {
            var frag = d.createDocumentFragment();
            // CJK has no spaces: every CJK character becomes its own breakable "word"
            c.textContent.split(/(\s+|[\u2e80-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef])/).forEach(function (word) {
              if (!word) return;
              if (/^\s+$/.test(word)) { frag.appendChild(d.createTextNode(word)); return; }
              // CJK closing punctuation stays glued to the character before it (no lone "。" at a line start)
              if (/^[，。、；：！？）」』”’》〉]$/.test(word) && frag.lastChild && frag.lastChild.className === 'wd') {
                var p = d.createElement('span'); p.className = 'ch'; p.textContent = word; frag.lastChild.appendChild(p); return;
              }
              var wspan = d.createElement('span'); wspan.className = 'wd';
              Array.from(word).forEach(function (ch) { var s = d.createElement('span'); s.className = 'ch'; s.textContent = ch; wspan.appendChild(s); });
              frag.appendChild(wspan);
            });
            n.replaceChild(frag, c);
          } else if (c.nodeType === 1 && !c.classList.contains('ch')) walk(c);
        });
      };
      walk(el); io.observe(el);
    });
  }

  /* ---------- 4. scroll-target transforms (template maths) + spring smoothing ---------- */
  var ST = [], vh = w.innerHeight;
  function docTop(el) { var n = 0; while (el && el !== d.body && el instanceof HTMLElement) { n += el.offsetTop; el = el.offsetParent; } return n; }
  function initST() {
    d.querySelectorAll('[data-st]').forEach(function (el) {
      var cfg; try { cfg = JSON.parse(el.getAttribute('data-st')); } catch (e) { return; }
      var item = { el: el, cfg: cfg, cur: null, vel: {}, on: false };
      ST.push(item);
    });
    measureST();
  }
  var KEYS = ['o', 'x', 'y', 's', 'r'], DEF = { o: 1, x: 0, y: 0, s: 1, r: 0 };
  function measureST() {
    vh = w.innerHeight;
    ST.forEach(function (it) {
      var cfg = it.cfg; it.on = !cfg.bp || cfg.bp.indexOf(BP()) > -1;
      if (!it.on) { it.el.style.transform = ''; it.el.style.opacity = ''; it.cur = null; return; }
      var T = (cfg.thr || 0) * vh, t = cfg.t, inR = [], out = {}; KEYS.forEach(function (k) { out[k] = []; });
      var c = [], prev;
      for (var a = t.length - 1; a >= 0; a--) {
        var ref = t[a].ref ? d.querySelector(t[a].ref) : null; if (!ref) continue;
        var ci = docTop(ref) - 1 - T, li = ref.clientHeight, di = Math.max(ci + li, 0);
        inR.unshift(Math.max(ci, 0), prev === undefined ? di : Math.min(di, Math.max(prev - 1, 0)));
        prev = ci;
        KEYS.forEach(function (k) { var A = t[a - 1] ? (t[a - 1][k] !== undefined ? t[a - 1][k] : DEF[k]) : DEF[k], B = t[a][k] !== undefined ? t[a][k] : DEF[k]; out[k].unshift(A, B); });
      }
      it.inR = inR; it.out = out;
    });
  }
  function interp(x, xs, ys) {
    if (!xs.length) return ys[0]; if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    for (var i = 1; i < xs.length; i++) if (x <= xs[i]) { var a = xs[i - 1], b = xs[i]; return b === a ? ys[i] : ys[i - 1] + (ys[i] - ys[i - 1]) * (x - a) / (b - a); }
    return ys[ys.length - 1];
  }
  var lastT = 0, running = false;
  function stFrame(now) {
    var dt = Math.min((now - (lastT || now)) / 1000, 1 / 30); lastT = now; var y = w.scrollY, moving = false;
    for (var i = 0; i < ST.length; i++) {
      var it = ST[i]; if (!it.on || !it.inR) continue;
      var tgt = {}; KEYS.forEach(function (k) { tgt[k] = interp(y, it.inR, it.out[k]); });
      if (!it.cur) { it.cur = {}; KEYS.forEach(function (k) { it.cur[k] = tgt[k]; it.vel[k] = 0; }); }
      if (it.cfg.sp && !reduce) {
        var sp = it.cfg.sp.k ? it.cfg.sp : spring(it.cfg.sp.d, it.cfg.sp.b);
        KEYS.forEach(function (k) {
          var steps = 4, h = dt / steps;
          for (var s = 0; s < steps; s++) { var acc = -sp.k * (it.cur[k] - tgt[k]) - sp.c * it.vel[k]; it.vel[k] += acc * h; it.cur[k] += it.vel[k] * h; }
          var tol = k === 's' || k === 'o' ? 0.0005 : 0.05;
          if (Math.abs(it.cur[k] - tgt[k]) < tol && Math.abs(it.vel[k]) < tol * 10) { it.cur[k] = tgt[k]; it.vel[k] = 0; } else moving = true;
        });
      } else KEYS.forEach(function (k) { it.cur[k] = tgt[k]; });
      var c = it.cur, str = 'translate(' + c.x.toFixed(2) + 'px,' + c.y.toFixed(2) + 'px)' + (c.s !== 1 ? ' scale(' + c.s.toFixed(4) + ')' : '') + (c.r ? ' rotate(' + c.r.toFixed(2) + 'deg)' : '');
      if (str !== it._tf) { it.el.style.transform = str; it._tf = str; }
      var op = c.o.toFixed(3); if (op !== it._op) { it.el.style.opacity = op; it._op = op; }
    }
    if (moving) requestAnimationFrame(stFrame); else { running = false; lastT = 0; }
  }
  function kick() { if (!running && ST.length) { running = true; requestAnimationFrame(stFrame); } }

  /* ---------- 5. header: hide on scroll down, skin swap ---------- */
  function initHeader() {
    var h = d.querySelector('.hdr'); if (!h) return;
    var last = w.scrollY, dirStart = last, dir = null, hidden = false;
    var onScroll = function () {
      var y = w.scrollY, nd = y < last ? 'up' : 'down';
      if (nd !== dir) { dir = nd; dirStart = y; }
      else if (Math.abs(y - dirStart) >= 4) {
        var hide = dir === 'down' && y > 0 && BP() !== 'p';
        if (hide !== hidden) { hidden = hide; h.classList.toggle('is-hidden', hide); }
        if (dir === 'down' && y > 0) h.classList.add('is-solid');
      }
      last = y;
    };
    w.addEventListener('scroll', onScroll, { passive: true });
    // desktop "Pages" dropdown
    d.querySelectorAll('.nav-drop').forEach(function (nd) {
      var t; var open = function () { clearTimeout(t); nd.classList.add('open'); }, close = function () { t = setTimeout(function () { nd.classList.remove('open'); }, 120); };
      nd.addEventListener('mouseenter', open); nd.addEventListener('mouseleave', close);
      nd.addEventListener('focusin', open); nd.addEventListener('focusout', close);
    });
    // language dropdown (click, hover on desktop, closes on outside click / Escape)
    d.querySelectorAll('.lang').forEach(function (lg) {
      var b = lg.querySelector('.lang-b'); if (!b) return; var t;
      var set = function (o) { lg.classList.toggle('open', o); b.setAttribute('aria-expanded', o); };
      b.addEventListener('click', function (e) { e.stopPropagation(); set(!lg.classList.contains('open')); });
      lg.addEventListener('mouseenter', function () { clearTimeout(t); if (w.matchMedia('(hover:hover)').matches) set(true); });
      lg.addEventListener('mouseleave', function () { t = setTimeout(function () { set(false); }, 150); });
      d.addEventListener('click', function (e) { if (!lg.contains(e.target)) set(false); });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    });
    // phone menu
    var hb = h.querySelector('.hamb'), pm = h.querySelector('.m-pages');
    if (hb) hb.addEventListener('click', function () { var o = h.classList.toggle('menu-open'); hb.setAttribute('aria-expanded', o); if (!o) h.classList.remove('pages-open'); });
    if (pm) pm.addEventListener('click', function () { h.classList.toggle('pages-open'); });
  }

  /* ---------- 6. tickers (px/s) ---------- */
  function initTickers() {
    d.querySelectorAll('[data-ticker]').forEach(function (tk) {
      var track = tk.querySelector('.tk-track'); if (!track) return;
      var set = track.querySelector('.tk-set'), speed = parseFloat(tk.getAttribute('data-ticker')) || 110;
      var fill = function () {
        track.querySelectorAll('.tk-set.clone').forEach(function (c) { c.remove(); });
        var sw = set.getBoundingClientRect().width; if (!sw) return;
        var n = Math.max(2, Math.ceil(tk.clientWidth / sw) + 1);
        for (var i = 1; i < n; i++) { var c = set.cloneNode(true); c.classList.add('clone'); c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('a,button').forEach(function (a) { a.tabIndex = -1; }); track.appendChild(c); }
        track.style.setProperty('--tk-w', sw + 'px'); track.style.animationDuration = (sw / speed) + 's';
      };
      fill(); w.addEventListener('resize', fill); if (d.fonts) d.fonts.ready.then(fill);
      w.addEventListener('load', fill);
    });
  }

  /* ---------- 7. tabs / accordions / hover tabs ---------- */
  function initTabs() {
    d.querySelectorAll('[data-tabs]').forEach(function (g) {
      var mode = g.getAttribute('data-tabs'); // click | hover
      var tabs = g.querySelectorAll('[data-tab]'), panes = g.querySelectorAll('[data-pane]');
      var set = function (i) {
        tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-tab') === i); t.setAttribute('aria-selected', t.getAttribute('data-tab') === i); });
        panes.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-pane') === i); });
      };
      tabs.forEach(function (t) {
        t.addEventListener('click', function () { set(t.getAttribute('data-tab')); });
        if (mode === 'hover') t.addEventListener('mouseenter', function () { if (BP() !== 'p') set(t.getAttribute('data-tab')); });
      });
      if (mode === 'hover') g.addEventListener('mouseleave', function () { if (BP() !== 'p') set(tabs[0].getAttribute('data-tab')); });
    });
    d.querySelectorAll('[data-acc]').forEach(function (g) {
      var single = g.getAttribute('data-acc') === 'single';
      g.querySelectorAll('.acc-q').forEach(function (q) {
        q.addEventListener('click', function () {
          var it = q.closest('.acc-it'), open = !it.classList.contains('open');
          if (single) g.querySelectorAll('.acc-it.open').forEach(function (o) { if (o !== it) { o.classList.remove('open'); o.querySelector('.acc-q').setAttribute('aria-expanded', 'false'); } });
          it.classList.toggle('open', open); q.setAttribute('aria-expanded', open);
        });
      });
    });
    // location-style expanding cards: hovered card expands and stays
    d.querySelectorAll('[data-expand]').forEach(function (g) {
      var cards = g.querySelectorAll('.xc');
      cards.forEach(function (c) { c.addEventListener('mouseenter', function () { if (BP() === 'p') return; cards.forEach(function (o) { o.classList.toggle('on', o === c); }); }); });
    });
  }

  /* ---------- 8. 3D slideshow (autoplay 3s, drag) ---------- */
  function initSlides() {
    d.querySelectorAll('[data-slides]').forEach(function (s) {
      var items = Array.prototype.slice.call(s.querySelectorAll('.sl')), n = items.length, cur = 0, timer;
      var lay = function () {
        items.forEach(function (it, i) {
          var off = ((i - cur) % n + n) % n; if (off > n / 2) off -= n;
          it.style.setProperty('--off', off); it.classList.toggle('on', off === 0);
          it.style.zIndex = 10 - Math.abs(off); it.style.visibility = Math.abs(off) > 2 ? 'hidden' : 'visible';
        });
      };
      var next = function (k) { cur = (cur + (k || 1) + n) % n; lay(); };
      var start = function () { clearInterval(timer); timer = setInterval(next, 3000); };
      lay(); start();
      var x0 = null;
      s.addEventListener('pointerdown', function (e) { x0 = e.clientX; s.setPointerCapture(e.pointerId); });
      s.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { next(dx < 0 ? 1 : -1); start(); } });
      items.forEach(function (it, i) { it.addEventListener('click', function () { if (i !== cur) { cur = i; lay(); start(); } }); });
    });
  }

  /* ---------- 9. load more ---------- */
  function initMore() {
    d.querySelectorAll('[data-more]').forEach(function (b) {
      var list = d.querySelector(b.getAttribute('data-more')), step = parseInt(b.getAttribute('data-step') || '3', 10);
      var hidden = function () { return list.querySelectorAll('.is-more'); };
      if (!hidden().length) { b.remove(); return; }
      b.addEventListener('click', function () {
        b.classList.add('loading');
        setTimeout(function () {
          Array.prototype.slice.call(hidden(), 0, step).forEach(function (el) { el.classList.remove('is-more'); el.querySelectorAll('[data-ap]').forEach(function (a) { setStart(a); apIO.observe(a); }); });
          b.classList.remove('loading'); if (!hidden().length) b.remove();
        }, 450);
      });
    });
  }

  /* ---------- 10. forms (static: hand off to WhatsApp) ---------- */
  function initForms() {
    d.querySelectorAll('form[data-wa]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault(); if (!f.reportValidity()) return;
        var btn = f.querySelector('.f-submit'); btn.classList.add('loading');
        var lines = []; f.querySelectorAll('input,textarea,select').forEach(function (i) { if (i.name && i.value && i.type !== 'hidden') lines.push((i.getAttribute('data-label') || i.name) + ': ' + i.value); });
        var url = 'https://wa.me/' + f.getAttribute('data-wa') + '?text=' + encodeURIComponent((f.getAttribute('data-intro') || '') + '\n' + lines.join('\n'));
        // open inside the submit gesture so popup blockers allow it; the button then plays the template's Loading -> Success states
        var win = w.open(url, '_blank', 'noopener'); if (!win) w.location.href = url;
        setTimeout(function () { btn.classList.remove('loading'); btn.classList.add('done'); }, 600);
      });
    });
  }

  /* ---------- 11. fit-to-width text (footer wordmark) ---------- */
  function initFit() {
    var els = d.querySelectorAll('[data-fit]');
    var fit = function () { els.forEach(function (box) { var t = box.firstElementChild; t.style.fontSize = '100px'; var w0 = t.scrollWidth; if (w0) t.style.fontSize = (100 * box.clientWidth / w0) + 'px'; }); };
    fit(); w.addEventListener('resize', fit); if (d.fonts) d.fonts.ready.then(fit);
  }

  /* ---------- 12. floating contact button ---------- */
  function initFab() {
    var f = d.querySelector('.fab'); if (!f) return;
    var b = f.querySelector('.fab-b'), t, hover = w.matchMedia('(hover:hover)');
    var set = function (o) { f.classList.toggle('open', o); b.setAttribute('aria-expanded', o); };
    f.addEventListener('mouseenter', function () { if (hover.matches) { clearTimeout(t); set(true); } });
    f.addEventListener('mouseleave', function () { if (hover.matches) t = setTimeout(function () { set(false); }, 250); });
    b.addEventListener('click', function (e) { e.stopPropagation(); set(!f.classList.contains('open')); });
    d.addEventListener('click', function (e) { if (!f.contains(e.target)) set(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    var h = d.querySelector('.hdr');   // hide while the phone menu is open
    if (h) new MutationObserver(function () { f.style.display = h.classList.contains('menu-open') ? 'none' : ''; }).observe(h, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- boot ---------- */
  function boot() {
    root.classList.add('js');
    initFit(); initFab(); initHeader(); initChars(); initAppear(); initCounters(); initTickers(); initTabs(); initSlides(); initMore(); initForms(); initST();
    w.addEventListener('scroll', kick, { passive: true });
    var rt; w.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { measureST(); kick(); }, 120); });
    w.addEventListener('load', function () { measureST(); kick(); });
    if (d.fonts) d.fonts.ready.then(function () { measureST(); kick(); });
    kick();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})();
