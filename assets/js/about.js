/* About Us — FAQ accordion with the template's per-breakpoint states.
   Desktop: all closed, one open at a time (tap the open one to close).
   Tablet: every answer open; a tap switches that item to the compact open style (template "Variant 3"), nothing collapses.
   Phone: first item open, one open at a time, compact style throughout. */
(function () {
  'use strict';
  var d = document, w = window;
  function bp() { var x = w.innerWidth; return x >= 1200 ? 'd' : (x >= 810 ? 't' : 'p'); }
  function init() {
    var g = d.querySelector('[data-abacc]'); if (!g) return;
    var its = Array.prototype.slice.call(g.querySelectorAll('.ab-fq')), mode = bp();
    var setOpen = function (it, o) { it.classList.toggle('open', o); it.querySelector('.ab-fq-q').setAttribute('aria-expanded', o ? 'true' : 'false'); };
    var reset = function () {
      mode = bp(); g.classList.add('ab-noanim');
      its.forEach(function (it, i) { it.classList.remove('cmp'); setOpen(it, mode === 't' || (mode === 'p' && i === 0)); });
      requestAnimationFrame(function () { requestAnimationFrame(function () { g.classList.remove('ab-noanim'); }); });
    };
    reset();
    its.forEach(function (it) {
      it.querySelector('.ab-fq-q').addEventListener('click', function () {
        if (mode === 't') { its.forEach(function (o) { o.classList.toggle('cmp', o === it); }); return; }
        var open = !it.classList.contains('open');
        its.forEach(function (o) { if (o !== it) setOpen(o, false); });
        setOpen(it, open);
      });
    });
    var rt; w.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (bp() !== mode) reset(); }, 120); });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
