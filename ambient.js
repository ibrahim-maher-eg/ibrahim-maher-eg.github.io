/* Ambient layer: the page is never still, but nothing jitters.
   - a starfield that drifts (CSS transform, compositor only)
   - a soft orange light that follows the cursor on a mouse device
   - slow breathing glows on the hero and the contact block (CSS)
   Everything is transform/opacity only so it holds frame rate on a phone. */
(function () {
  if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var g = document.createElement("div");
  g.className = "ambient-glow";
  g.setAttribute("aria-hidden", "true");
  document.body.appendChild(g);
  var tx = -999, ty = -999, x = -999, y = -999, raf = 0;
  function tick() {
    x += (tx - x) * 0.14;
    y += (ty - y) * 0.14;
    g.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    if (Math.abs(tx - x) > 0.4 || Math.abs(ty - y) > 0.4) raf = requestAnimationFrame(tick);
    else raf = 0;
  }
  window.addEventListener("pointermove", function (e) {
    tx = e.clientX - 300;
    ty = e.clientY - 300;
    if (x < -900) { x = tx; y = ty; }
    g.style.opacity = "1";
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  window.addEventListener("pointerleave", function () { g.style.opacity = "0"; });
})();
