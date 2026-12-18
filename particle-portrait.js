/* Hero portrait: a duotone photograph at rest, particles when it is touched.
   At rest the visitor sees the real photo, sharp, mapped to black and warm white
   with a fine halftone texture (CSS). On a pointer or a finger the surface breaks
   into dots that lift, drift and sharpen around the touch, then settle back into
   the photograph when the pointer leaves.
   Reduced motion or a slow device keeps the photograph only. */
(function () {
  var fig = document.getElementById("hero-portrait");
  var img = document.getElementById("avatar");
  if (!fig || !img || !window.requestAnimationFrame) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce && reduce.matches) return;
  /* Phones and tablets never get the particle layer: on touch it corrupted the
     image while scrolling. There the portrait is the clean duotone photograph. */
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!finePointer) return;

  var GRID = 100;
  var dots = [];
  var canvas = document.createElement("canvas");
  canvas.className = "portrait-dots";
  canvas.setAttribute("aria-hidden", "true");
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  function sample() {
    var off = document.createElement("canvas");
    off.width = GRID; off.height = GRID;
    var o = off.getContext("2d");
    if (!o) return false;
    o.drawImage(img, 0, 0, GRID, GRID);
    var data;
    try { data = o.getImageData(0, 0, GRID, GRID).data; } catch (e) { return false; }
    for (var y = 0; y < GRID; y++) {
      for (var x = 0; x < GRID; x++) {
        var i = (y * GRID + x) * 4;
        if (data[i + 3] < 24) continue;
        var lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        if (lum < 0.19) continue;
        dots.push({
          x: (x + 0.5) / GRID,
          y: (y + 0.5) / GRID,
          l: Math.pow((lum - 0.19) / 0.76, 0.72),
          ph: Math.random() * 6.283,
          sp: 0.5 + Math.random() * 0.9
        });
      }
    }
    return dots.length > 400;
  }

  var W = 0, H = 0, base = 4, R = 60, last = 0, t = 0;
  var px = -9999, py = -9999, active = false, running = false, raf = 0;
  var BUCKETS = 7, buckets = [];
  for (var b = 0; b < BUCKETS; b++) buckets.push([]);
  var frames = 0, slowTotal = 0, stopped = false;

  function resize() {
    var r = fig.getBoundingClientRect();
    if (!r.width) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = Math.round(r.width * dpr);
    H = Math.round(r.height * dpr);
    canvas.width = W; canvas.height = H;
    base = Math.min(W, H) / GRID;
    R = Math.min(W, H) * 0.4;
  }

  function frame(now) {
    if (stopped) return;
    if (!last) last = now;
    var dt = Math.min(64, now - last);
    last = now;
    t += dt * 0.001;

    if (frames < 90) { slowTotal += dt; frames++; }
    else if (slowTotal / 90 > 26) { teardown(); return; }

    var i, d, k;
    for (k = 0; k < BUCKETS; k++) buckets[k].length = 0;
    var amp = Math.max(0.7, base * 0.34);

    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      var tx = d.x * W, ty = d.y * H;
      var glow = 0;
      if (active) {
        var dx = tx - px, dy = ty - py;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < R) { var f = 1 - dist / R; glow = f * f; }
      }
      var nx = Math.sin(t * d.sp + d.ph) * amp;
      var ny = Math.cos(t * d.sp * 0.83 + d.ph * 1.7) * amp;
      var x = tx + nx * (1 - glow);
      var y = ty + ny * (1 - glow);
      var lum = d.l + glow * 0.6;
      if (lum > 1) lum = 1;
      var radius = base * (0.30 + 0.70 * d.l) * (1 + glow * 0.45);
      var bi = (lum * BUCKETS) | 0;
      if (bi > BUCKETS - 1) bi = BUCKETS - 1;
      buckets[bi].push(x, y, radius);
    }

    ctx.clearRect(0, 0, W, H);
    for (k = 0; k < BUCKETS; k++) {
      var arr = buckets[k];
      if (!arr.length) continue;
      var alpha = 0.35 + 0.65 * (k + 1) / BUCKETS;
      ctx.fillStyle = "rgba(255,244,236," + alpha.toFixed(3) + ")";
      for (var j = 0; j < arr.length; j += 3) {
        var s2 = arr[j + 2];
        ctx.fillRect(arr[j] - s2, arr[j + 1] - s2, s2 * 2, s2 * 2);
      }
    }
    if (running) raf = requestAnimationFrame(frame);
  }

  function toLocal(e) {
    var r = fig.getBoundingClientRect();
    if (!r.width) return;
    px = (e.clientX - r.left) * (W / r.width);
    py = (e.clientY - r.top) * (H / r.height);
  }

  function teardown() {
    stopped = true;
    running = false;
    if (raf) cancelAnimationFrame(raf);
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    fig.classList.remove("is-broken");
  }

  var idleTimer = 0;
  function activate(e) {
    if (stopped || !dots.length) return;
    if (e) toLocal(e);
    active = true;
    fig.classList.add("is-broken");
    if (!running) { running = true; last = 0; frames = 0; slowTotal = 0; raf = requestAnimationFrame(frame); }
    clearTimeout(idleTimer);
  }
  function settle(delay) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      active = false;
      fig.classList.remove("is-broken");
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }, delay || 900);
  }

  fig.addEventListener("pointermove", function (e) { if (e.pointerType && e.pointerType !== "mouse") return; activate(e); }, { passive: true });
  fig.addEventListener("pointerdown", function (e) { activate(e); }, { passive: true });
  fig.addEventListener("pointerleave", function () { settle(700); });
  fig.addEventListener("pointerup", function () { settle(1400); });
  fig.addEventListener("pointercancel", function () { settle(400); });
  window.addEventListener("resize", function () { if (!stopped && canvas.parentNode) resize(); });

  function start() {
    if (!sample()) return;
    fig.appendChild(canvas);
    resize();
    fig.classList.add("is-dotted");
  }

  if (img.complete && img.naturalWidth) start();
  else img.addEventListener("load", start, { once: true });
  img.addEventListener("error", function () { teardown(); });
})();
