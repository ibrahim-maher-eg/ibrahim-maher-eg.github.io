/* Motion layer (GSAP + ScrollTrigger, both free).
   Additive: if GSAP is missing or the visitor prefers reduced motion,
   the page keeps the behaviour it already had. Only transforms, opacity
   and clip-path change, so nothing reflows. */
(function () {
  if (!window.gsap || !window.ScrollTrigger) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  /* ?static / ?capture: the page is a still, so nothing animates or pins. */
  if (document.documentElement.classList.contains("static")) return;

  gsap.registerPlugin(ScrollTrigger);
  var root = document.documentElement;

  /* ---------- scroll progress line ---------- */
  var bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var setBar = function (self) { gsap.set(bar, { scaleX: self ? self.progress : 0 }); };
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate: setBar, onRefresh: setBar, onRefreshInit: setBar
  });
  gsap.set(bar, { scaleX: 0 });

  /* ---------- hero entrance ---------- */
  var heroBits = [".hero-eyebrow", ".hero-name", ".hero-role", ".hero-tagline", ".hero-ctas", "#hero-portrait"];
  var tl = gsap.timeline({ defaults: { ease: "power3.out" }, delay: 0.15 });
  heroBits.forEach(function (sel, i) {
    var el = document.querySelector(sel);
    if (!el) return;
    tl.from(el, { y: i === 5 ? 40 : 22, opacity: 0, duration: i === 5 ? 1.1 : 0.8, clearProps: "transform" }, i * 0.09);
  });

  /* ---------- hero: pinned, so the first screen holds while it moves ---------- */
  var hero = document.querySelector(".hero");
  var heroText = document.querySelector(".hero-text");
  var portraitEl = document.getElementById("hero-portrait");
  if (hero && heroText && portraitEl) {
    var fits = hero.offsetHeight <= window.innerHeight + 60;
    /* Pinning means ScrollTrigger repositions a full-height block on every scroll
       frame. On a phone that is the most expensive thing on the page, so there the
       hero simply parallaxes instead: same look, no held screen. */
    var canPin = window.matchMedia("(min-width: 761px) and (pointer: fine)").matches;
    if (fits && canPin) {
      var heroTl = gsap.timeline({
        scrollTrigger: {
          trigger: hero, start: "top top", end: "+=80%",
          pin: true, pinSpacing: true, scrub: 0.6, anticipatePin: 1
        }
      });
      heroTl.to(heroText, { yPercent: -16, opacity: 0, ease: "none" }, 0)
            .to(portraitEl, { scale: 1.16, yPercent: -7, ease: "none" }, 0);
    } else {
      gsap.to(portraitEl, { yPercent: -9, ease: "none",
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(heroText, { yPercent: 7, opacity: 0.45, ease: "none",
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    }
  }


  /* ---------- phone: the four chapters arrive in turn, no pin ---------- */
  var storyEl = document.getElementById("story");
  if (storyEl) {
    gsap.matchMedia().add("(max-width: 760px)", function () {
      var steps = Array.prototype.slice.call(document.querySelectorAll("#story-steps .story-step"));
      var bars = document.querySelectorAll("#story-progress > span");
      if (steps.length < 2) return;
      var left = steps.slice();
      var ticking = false;
      function reveal() {
        ticking = false;
        var vh = window.innerHeight;
        left = left.filter(function (st) {
          var r = st.getBoundingClientRect();
          if (r.top > vh * 0.86 || r.bottom < 0) return true;
          st.classList.add("is-active");
          var k = Number(st.getAttribute("data-step")) || 0;
          Array.prototype.forEach.call(bars, function (b, j) { b.classList.toggle("is-on", j <= k); });
          return false;
        });
        if (!left.length) { window.removeEventListener("scroll", onScroll); }
      }
      function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(reveal); } }
      window.addEventListener("scroll", onScroll, { passive: true });
      reveal();
      return function () { window.removeEventListener("scroll", onScroll); };
    });
  }

  /* ---------- work rail: cards lean in as they arrive ---------- */
  gsap.utils.toArray("#project-list > li").forEach(function (card) {
    /* one entrance, played once: a scrubbed tween here costs work on every
       scroll frame for as long as the card is on screen */
    gsap.fromTo(card, { scale: 0.96, opacity: 0.4 }, {
      scale: 1, opacity: 1, duration: 0.55, ease: "power2.out",
      scrollTrigger: { trigger: card, start: "top 92%", toggleActions: "play none none none" }
    });
  });

  /* ---------- pointer tilt on the portrait (mouse only) ---------- */
  var portrait = document.getElementById("hero-portrait");
  if (portrait && window.matchMedia("(pointer: fine)").matches) {
    var rx = gsap.quickTo(portrait, "rotationX", { duration: 0.6, ease: "power3.out" });
    var ry = gsap.quickTo(portrait, "rotationY", { duration: 0.6, ease: "power3.out" });
    gsap.set(portrait, { transformPerspective: 900, transformOrigin: "50% 60%" });
    document.querySelector(".hero").addEventListener("pointermove", function (e) {
      var r = portrait.getBoundingClientRect();
      var px = (e.clientX - (r.left + r.width / 2)) / r.width;
      var py = (e.clientY - (r.top + r.height / 2)) / r.height;
      ry(px * 9); rx(py * -7);
    });
    document.querySelector(".hero").addEventListener("pointerleave", function () { rx(0); ry(0); });
  }



  /* ---------- picture inside each work card drifts as the card passes ---------- */
  if (window.matchMedia("(min-width: 761px)").matches) {
    gsap.utils.toArray(".rail-link").forEach(function (card) {
      var img = card.querySelector(".rail-media img");
      if (!img) return;
      gsap.set(img, { scale: 1.08 });
      gsap.fromTo(img, { yPercent: -5 }, {
        yPercent: 5, ease: "none",
        scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: true }
      });
    });
  }

  /* ---------- work cards lean towards the pointer (mouse only) ---------- */
  if (window.matchMedia("(pointer: fine)").matches) {
    gsap.utils.toArray(".rail-link").forEach(function (card) {
      gsap.set(card, { transformPerspective: 1000 });
      var rx = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power3.out" });
      var ry = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power3.out" });
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        ry(((e.clientX - (r.left + r.width / 2)) / r.width) * 6);
        rx(((e.clientY - (r.top + r.height / 2)) / r.height) * -5);
      });
      card.addEventListener("pointerleave", function () { rx(0); ry(0); });
    });
  }

  /* ---------- a project page arrives as one movement, not a swap ---------- */
  var projectView = document.getElementById("project-view");
  if (projectView) {
    new MutationObserver(function () {
      if (projectView.hidden) return;
      var bits = projectView.querySelectorAll(".pv-head, .pv-meta, .pv-body, .pv-gallery, .pv-back");
      if (!bits.length) return;
      gsap.from(bits, { y: 26, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.06, clearProps: "transform,opacity" });
      window.scrollTo(0, 0);
      ScrollTrigger.refresh();
    }).observe(projectView, { attributes: true, attributeFilter: ["hidden"] });
  }

  /* ---------- counters count up when the row arrives ---------- */
  /* decoding four 800x1000 pictures during the scroll is a long task on a phone;
     they are decoded once, while the page is idle, so the swap is free */
  function warmPictures() {
    document.querySelectorAll("#story-frame img, #hero-portrait img, .rail-media img").forEach(function (img) {
      if (img.decode) { img.decode().catch(function () {}); }
    });
  }
  if (window.requestIdleCallback) { requestIdleCallback(warmPictures, { timeout: 3000 }); }
  else { setTimeout(warmPictures, 2000); }

  window.addEventListener("load", function () { ScrollTrigger.refresh(); });
  setTimeout(function () { ScrollTrigger.refresh(); }, 1200);
})();

/* If the entrance has not settled for any reason (a slow device, a paused
   timeline, an interrupted intro), the hero text is shown rather than left
   invisible. Runs once. */
setTimeout(function () {
  gsap.utils.toArray(".hero-text > *").forEach(function (el) {
    var cs = getComputedStyle(el);
    if (parseFloat(cs.opacity) < 0.9) gsap.set(el, { clearProps: "opacity,transform" });
  });
}, 3000);
