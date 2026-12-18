/* Background music, off by default.
   The audio file is never requested until the visitor presses the control.
   The choice is remembered in localStorage; on a later visit the track only
   resumes after a real user gesture, because browsers block autoplay. */
(function () {
  var KEY = 'ig-music';
  var SRC = 'assets/music/quiet-loop.mp3';
  var btn = document.getElementById('musicBtn');
  if (!btn) return;
  var audio = null, on = false;

  function lang() { return document.documentElement.getAttribute('lang') === 'ar' ? 'ar' : 'en'; }
  function label() {
    var ar = lang() === 'ar';
    var txt = on ? (ar ? 'إيقاف الموسيقى' : 'Stop the music')
                 : (ar ? 'تشغيل موسيقى هادية' : 'Play quiet background music');
    btn.setAttribute('aria-label', txt);
    btn.title = txt;
  }
  function ensure() {
    if (audio) return audio;
    audio = new Audio();
    audio.src = SRC;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0.3;
    return audio;
  }
  function play() {
    var a = ensure();
    var p = a.play();
    if (p && p.catch) {
      p.catch(function () {
        on = false;
        btn.classList.remove('is-on');
        btn.setAttribute('aria-pressed', 'false');
        label();
      });
    }
  }
  function setOn(v, save) {
    on = !!v;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    label();
    if (save) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { } }
    if (on) { play(); } else if (audio) { audio.pause(); }
  }

  btn.addEventListener('click', function () { setOn(!on, true); });

  var saved = 'off';
  try { saved = localStorage.getItem(KEY) || 'off'; } catch (e) { }
  label();
  if (saved === 'on') {
    var resume = function (ev) {
      if (ev && btn.contains(ev.target)) return;
      document.removeEventListener('pointerdown', resume);
      document.removeEventListener('keydown', resume);
      setOn(true, false);
    };
    document.addEventListener('pointerdown', resume);
    document.addEventListener('keydown', resume);
  }
  if (window.MutationObserver) {
    new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
})();
