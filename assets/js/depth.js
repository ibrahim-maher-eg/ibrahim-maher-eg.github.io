/* Depth layer: CSS-3D only, no WebGL, no libraries.
   Everything here is an enhancement: with reduced motion, a touch screen,
   data saver or no JS at all the page is complete and static. */
(function () {
  var root = document.documentElement;
  var reduce = false, coarse = false, saveData = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  try { coarse = window.matchMedia('(hover: none)').matches || window.matchMedia('(pointer: coarse)').matches; } catch (e) { }
  try {
    var c = navigator.connection;
    saveData = !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
  } catch (e) { }

  if (reduce) { root.classList.add('depth-off'); return; }
  var lite = coarse || saveData;
  root.classList.add(lite ? 'depth-lite' : 'depth-on');

  var hero = document.querySelector('.hero3');
  var depth = document.querySelector('.hero3-depth');
  var px = 0, py = 0, tx = 0, ty = 0, sy = 0, raf = 0, heroVisible = true;

  function paint() {
    raf = 0;
    if (depth) {
      depth.style.setProperty('--rx', (tx * 5).toFixed(2) + 'deg');
      depth.style.setProperty('--ry', (ty * -5).toFixed(2) + 'deg');
      depth.style.setProperty('--px', tx.toFixed(3));
      depth.style.setProperty('--py', ty.toFixed(3));
      depth.style.setProperty('--sz', (sy * -0.06).toFixed(2) + 'px');
    }
  }
  function queue() { if (!raf) raf = requestAnimationFrame(paint); }

  if (hero && depth && window.IntersectionObserver) {
    new IntersectionObserver(function (en) {
      heroVisible = en[0].isIntersecting;
      depth.style.willChange = heroVisible ? 'transform' : 'auto';
    }, { rootMargin: '120px' }).observe(hero);
  }

  if (!lite) window.addEventListener('pointermove', function (e) {
    if (!heroVisible || e.pointerType === 'touch') return;
    var w = window.innerWidth || 1, h = window.innerHeight || 1;
    tx = (e.clientX / w) - 0.5;
    ty = (e.clientY / h) - 0.5;
    queue();
  }, { passive: true });

  window.addEventListener('scroll', function () {
    if (!heroVisible) return;
    sy = window.scrollY || 0;
    queue();
  }, { passive: true });

  /* card tilt: pointer only, small angles, resets on leave */
  var tiltables = lite ? [] : document.querySelectorAll('.svc-card, .chan-card, .proof-tiles a, .fig');
  Array.prototype.forEach.call(tiltables, function (el) {
    var frame = 0;
    el.classList.add('tilt');
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      if (!frame) frame = requestAnimationFrame(function () {
        frame = 0;
        el.style.transform = 'perspective(760px) rotateX(' + (-dy * 5).toFixed(2) + 'deg) rotateY(' + (dx * 6).toFixed(2) + 'deg) translateZ(10px)';
      });
    }, { passive: true });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  });

  /* sections assemble as they arrive */
  var staged = document.querySelectorAll('.reveal');
  Array.prototype.forEach.call(staged, function (el, i) {
    el.style.setProperty('--d', (Math.min(i % 4, 3) * 70) + 'ms');
  });
})();
