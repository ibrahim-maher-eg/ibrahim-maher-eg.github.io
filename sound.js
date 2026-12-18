/*
  One music player, seated in the header.
  Music: "Luxury Hotel Music" by andriih.
  Source: https://pixabay.com/music/modern-classical-luxury-hotel-music-571615/
  Licence: Pixabay Content License - free for commercial use, no attribution required,
  not to be redistributed as a standalone file. Credit is shown in the footer anyway.
  The site ships a 96 kbps web version (2:14, -18.0 LUFS). The player starts on its
  own as soon as the browser allows it, and on the first real interaction when the
  browser refuses; it keeps playing across pages and sections, and the visitor's
  choice and position travel with them. To swap the track, replace
  assets/audio/ambient.mp3 and change SRC below.

  The waveform is drawn from the audio itself: the element is routed through a Web
  Audio AnalyserNode and five bars take their height from the frequency data. If a
  browser refuses the Web Audio graph, the bars fall back to a slow pulse and the
  player still plays, seeks and changes volume.
*/
(function () {
  "use strict";

  var SRC = "assets/audio/ambient.mp3";
  var LEVEL = 0.3;          /* the track is mastered at -18.0 LUFS; this is the page gain */
  var MAX = 0.8;            /* the slider tops out here, so nothing can be blasted */
  var FADE = 1400;          /* ms, in and out: no click, no sudden start */
  var VOLKEY = "im-sound-vol";   /* slider position, kept for the tab */
  var ONKEY = "im-sound-on";     /* 1 = wants sound, 0 = stopped it */
  var POSKEY = "im-sound-pos";   /* where the track had got to, in seconds */

  var player = document.getElementById("player");
  var btn = document.getElementById("sound-toggle");
  var panel = document.getElementById("sound-panel");
  var playBtn = document.getElementById("player-play");
  var wave = document.getElementById("player-wave");
  var seek = document.getElementById("player-seek");
  var bar = document.getElementById("player-bar");
  var fill = document.getElementById("player-fill");
  var timeEl = document.getElementById("player-time");
  var vol = document.getElementById("sound-volume");
  /* Pages without the header player get a small fixed control of their own, so
     the music never plays on a page where it cannot be stopped. */
  var mini = false;
  if (!player || !btn) {
    mini = true;
    var st = document.createElement("style");
    st.textContent = [
      "#mini-player{position:fixed;inset-inline-start:16px;bottom:16px;z-index:9000;display:flex;align-items:center;gap:8px;",
      "padding:8px 12px;border-radius:999px;background:rgba(12,12,12,.82);border:1px solid rgba(255,255,255,.14);",
      "backdrop-filter:blur(8px);color:#f4efe8;font:600 13px/1 system-ui,sans-serif}",
      "#mini-player button{appearance:none;background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:4px;border-radius:999px}",
      "#mini-player button:focus-visible,#mini-player input:focus-visible{outline:2px solid #e08a3c;outline-offset:3px}",
      "#mini-player input{width:86px;accent-color:#e08a3c;background:transparent}",
      "#mini-player .mini-label{font-size:11px;letter-spacing:.08em;color:#c9c2b8}",
      "@media (max-width:520px){#mini-player input{width:64px}}"
    ].join("");
    document.head.appendChild(st);
    player = document.createElement("div"); player.id = "mini-player";
    btn = document.createElement("button"); btn.type = "button"; btn.id = "sound-toggle";
    panel = null;
    var miniLabel = document.createElement("span"); miniLabel.className = "mini-label"; miniLabel.textContent = "\u266A";
    playBtn = null;
    vol = document.createElement("input"); vol.type = "range"; vol.min = "0"; vol.max = "100"; vol.step = "1";
    vol.id = "sound-volume"; vol.setAttribute("aria-label", "Volume");
    player.appendChild(miniLabel); player.appendChild(btn); player.appendChild(vol);
    document.body.appendChild(player);
  }

  var bars = wave ? wave.querySelectorAll("i") : [];
  var audio = null, ctx = null, analyser = null, freq = null;
  var raf = 0, fadeTimer = 0, fallback = false, playing = false;

  var TEXT = {
    en: { play: "Play background sound", pause: "Pause background sound", open: "Open the music player", close: "Close the music player" },
    ar: { play: "شغّل الموسيقى الخلفية", pause: "اقفل الموسيقى الخلفية", open: "افتح مشغل الموسيقى", close: "اقفل مشغل الموسيقى" }
  };
  function t() { return TEXT[document.documentElement.getAttribute("data-lang") === "ar" ? "ar" : "en"]; }

  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function paint() {
    var open = panel && !panel.hasAttribute("hidden");
    player.setAttribute("data-state", playing ? "playing" : "idle");
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", playing ? t().pause : t().play);
    btn.title = playing ? t().pause : t().play;
    if (mini) btn.textContent = playing ? "\u2759\u2759" : "\u25B6";
    if (playBtn) playBtn.setAttribute("aria-label", playing ? t().pause : t().play);
    if (!playing) {
      for (var i = 0; i < bars.length; i++) bars[i].style.height = "";
      stopLoop();
    } else {
      startLoop();
    }
  }

  /* ---------- volume ---------- */
  function targetVolume() {
    var v = vol ? Number(vol.value) : 30;
    if (!isFinite(v)) v = 30;
    return Math.max(0, Math.min(100, v)) / 100 * MAX;
  }
  function applyVolume() {
    clearInterval(fadeTimer);
    if (audio) audio.volume = targetVolume();
    if (vol) sset(VOLKEY, String(vol.value));
  }
  if (vol) {
    var savedVol = sget(VOLKEY);
    vol.value = savedVol ? savedVol : "25";   /* quiet by default: 25% of the ceiling */
    vol.addEventListener("input", applyVolume);
  }

  function fadeTo(target, done) {
    clearInterval(fadeTimer);
    if (!audio) return;
    var from = audio.volume, start = Date.now();
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (Date.now() - start) / FADE);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 40);
  }

  /* ---------- the audio graph ---------- */
  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.src = SRC;              /* fetched now, not before */
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    audio.setAttribute("playsinline", "");
    audio.style.display = "none";
    document.body.appendChild(audio);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onTime);
    audio.addEventListener("ended", function () { playing = false; paint(); });
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error("no webaudio");
      ctx = new AC();
      var src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      analyser.smoothingTimeConstant = 0.75;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
    } catch (e) {
      fallback = true;
      analyser = null;
      ctx = null;
    }
    return audio;
  }

  /* ---------- waveform ---------- */
  var phase = 0;
  function draw() {
    if (!playing) return;
    if (analyser && freq) {
      analyser.getByteFrequencyData(freq);
      /* five bars across the lower half of the spectrum, where a piano sits */
      for (var i = 0; i < bars.length; i++) {
        var idx = Math.min(freq.length - 1, 1 + i);
        var v = freq[idx] / 255;
        bars[i].style.height = (3 + v * 12).toFixed(1) + "px";
      }
    } else {
      phase += 0.12;
      for (var j = 0; j < bars.length; j++) {
        var w = 0.35 + 0.65 * Math.abs(Math.sin(phase + j * 0.7));
        bars[j].style.height = (3 + w * 11).toFixed(1) + "px";
      }
    }
    raf = requestAnimationFrame(draw);
  }
  function startLoop() {
    if (raf) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (var i = 0; i < bars.length; i++) bars[i].style.height = (5 + (i % 3) * 2) + "px";
      return;
    }
    raf = requestAnimationFrame(draw);
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  /* ---------- position ---------- */
  function onTime() {
    if (!audio) return;
    var d = audio.duration || 0;
    var p = d ? Math.min(100, (audio.currentTime / d) * 100) : 0;
    if (fill) fill.style.width = p.toFixed(2) + "%";
    if (bar) bar.setAttribute("aria-valuenow", String(Math.round(p)));
    if (timeEl) timeEl.textContent = fmt(audio.currentTime);
  }
  function seekTo(clientX) {
    if (!audio) return;
    var r = bar.getBoundingClientRect();
    if (!r.width) return;
    var ratio = (clientX - r.left) / r.width;
    var rtl = document.documentElement.getAttribute("dir") === "rtl";
    if (rtl) ratio = 1 - ratio;
    ratio = Math.max(0, Math.min(1, ratio));
    var d = audio.duration || 0;
    if (d) { audio.currentTime = ratio * d; onTime(); }
  }
  if (seek && bar) {
    seek.addEventListener("pointerdown", function (e) {
      seekTo(e.clientX);
      var move = function (ev) { seekTo(ev.clientX); };
      var up = function () { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    bar.addEventListener("keydown", function (e) {
      if (!audio) return;
      if (e.key === "ArrowRight") { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5); onTime(); }
      if (e.key === "ArrowLeft") { audio.currentTime = Math.max(0, audio.currentTime - 5); onTime(); }
    });
  }

  /* ---------- open and close ---------- */
  function openPanel() {
    if (!panel) return;
    panel.removeAttribute("hidden");
    paint();
  }
  function closePanel() {
    if (!panel) return;
    panel.setAttribute("hidden", "");
    paint();
  }

  /* ---------- position, kept across pages ---------- */
  var saveAt = 0;
  function savePosition() {
    /* never overwrite a real position with a zero from a page that never played */
    if (audio && isFinite(audio.currentTime) && audio.currentTime > 0.5) sset(POSKEY, String(audio.currentTime));
  }
  function restorePosition() {
    if (!audio) return;
    var p = parseFloat(sget(POSKEY) || "0");
    if (!isFinite(p) || p <= 0) return;
    function place() {
      if (!audio) return;
      var d = audio.duration;
      if (!isFinite(d) || d <= 0) return;
      audio.currentTime = Math.min(p, Math.max(0, d - 1));
    }
    if (isFinite(audio.duration) && audio.duration > 0) place();
    else audio.addEventListener("loadedmetadata", place);
  }

  /* ---------- play and pause ---------- */
  var intent = true;        /* the visitor wants sound, whether or not it is allowed yet */
  var armed = false;

  function markOn() { intent = true; sset(ONKEY, "1"); }
  function markOff() { intent = false; sset(ONKEY, "0"); }

  function playNow() {
    var a = ensureAudio();
    if (ctx && ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    a.volume = 0;
    var p = a.play();
    if (p && p.then) {
      p.then(function () {
        playing = true; markOn(); paint(); fadeTo(targetVolume());
      }).catch(function () {
        /* the browser refused: the control stays honest and the first real
           interaction will try again */
        playing = false; paint(); arm();
      });
    } else {
      playing = true; markOn(); paint(); fadeTo(targetVolume());
    }
  }

  /* Autoplay is only ever attempted unmuted; when a browser blocks it, the first
     real gesture (a press, a key, a scroll, a touch) starts the track instead. */
  function arm() {
    if (armed) return;
    armed = true;
    var evs = ["pointerdown", "keydown", "touchstart", "scroll", "wheel"];
    var go = function () {
      armed = false;
      evs.forEach(function (ev) { window.removeEventListener(ev, go); });
      if (!intent) return;
      playNow();
    };
    evs.forEach(function (ev) {
      window.addEventListener(ev, go, { once: true, passive: true });
    });
  }

  function start() {
    markOn();
    playNow();
  }
  function pause() {
    playing = false;
    markOff();
    paint();
    if (!audio) return;
    fadeTo(0, function () { if (!playing) audio.pause(); });
  }
  /* the tab went away: stop the sound, keep the visitor's choice */
  function hush() {
    playing = false;
    paint();
    if (!audio) return;
    fadeTo(0, function () { if (!playing) audio.pause(); });
  }
  function toggle() { playing ? pause() : start(); }

  btn.addEventListener("click", function () {
    if (mini) { toggle(); return; }
    if (!playing) { openPanel(); start(); return; }
    pause();
    closePanel();
  });
  if (playBtn) playBtn.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });

  document.addEventListener("click", function (e) {
    if (!panel || panel.hasAttribute("hidden")) return;
    if (panel.contains(e.target) || btn.contains(e.target)) return;
    closePanel();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

  /* the page never plays sound in a tab nobody is looking at, and comes back
     where it left off when the visitor returns */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { savePosition(); if (playing) hush(); }
    else if (intent && !playing) { playNow(); }
  });

  /* position and choice survive the move to another page */
  window.addEventListener("pagehide", savePosition);
  setInterval(function () {
    if (!playing || !audio) return;
    var now = Date.now();
    if (now - saveAt > 1000) { saveAt = now; savePosition(); }
  }, 500);

  if (window.MutationObserver) {
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang"] });
  }

  paint();

  /* start as soon as the browser allows, unless the visitor already stopped it */
  if (sget(ONKEY) !== "0") {
    ensureAudio();
    restorePosition();
    playNow();
  } else {
    intent = false;
  }
})();
