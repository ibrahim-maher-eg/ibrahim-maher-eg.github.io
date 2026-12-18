/* Hero numbers panel — figures taken from the Juhayna FY2025 analysis page. */
(function () {
  var chart = document.getElementById('hchart');
  var plot = document.getElementById('hplot');
  var read = document.getElementById('hread');
  if (!chart || !plot) return;

  var DATA = {
    rev: { values: [15.536, 24.303, 29.984], dp: 2 },
    np: { values: [1.021, 2.735, 1.910], dp: 2 }
  };
  var NET_MARGIN = [6.6, 11.3, 6.4];
  var YEARS = [2023, 2024, 2025];

  var cols = [].slice.call(plot.querySelectorAll('.hcol'));
  var tabs = [].slice.call(chart.querySelectorAll('.hchart-tabs button'));
  var series = 'rev';
  var active = 2;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function t(key) {
    var lang = (document.documentElement.getAttribute('lang') === 'en') ? 'en' : 'ar';
    var dict = (window.I18N && window.I18N[lang]) || {};
    var fallback = (window.I18N && window.I18N.ar) || {};
    return dict[key] != null ? dict[key] : (fallback[key] != null ? fallback[key] : '');
  }

  function paint(i, px, value, dp) {
    var col = cols[i];
    var bar = col.querySelector('.hbar');
    var lab = col.querySelector('.hval');
    if (bar) bar.style.height = px + 'px';
    if (lab) { lab.style.bottom = (px + 8) + 'px'; lab.textContent = value.toFixed(dp); }
  }

  function render(animate) {
    var conf = DATA[series];
    var max = Math.max.apply(null, conf.values);
    cols.forEach(function (col, i) {
      var v = conf.values[i];
      var pct = Math.max(6, Math.round((v / max) * 88));
      var target = Math.max(6, Math.round(col.getBoundingClientRect().height * pct / 100));
      if (!animate || reduce) { paint(i, target, v, conf.dp); return; }
      var t0 = null;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / 900);
        var e = 1 - Math.pow(1 - p, 3);
        paint(i, target * e, v * e, conf.dp);
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    updateRead();
  }

  function updateRead() {
    if (!read) return;
    var i = active;
    read.innerHTML = YEARS[i] + ' · ' + t('v4.hchart.readRev') + ' <b dir="ltr">' + DATA.rev.values[i].toFixed(2) + '</b>' +
      ' · ' + t('v4.hchart.readNp') + ' <b dir="ltr">' + DATA.np.values[i].toFixed(2) + '</b>' +
      ' · ' + t('v4.hchart.readNm') + ' <b dir="ltr">' + NET_MARGIN[i].toFixed(1) + '%</b>';
  }

  function setActive(i) {
    active = i;
    cols.forEach(function (c, n) { c.classList.toggle('is-on', n === i); });
    updateRead();
  }

  cols.forEach(function (col, i) {
    col.addEventListener('mouseenter', function () { setActive(i); });
    col.addEventListener('focusin', function () { setActive(i); });
  });

  tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.series === series) return;
      series = btn.dataset.series;
      tabs.forEach(function (b) { b.classList.toggle('on', b === btn); });
      render(true);
    });
  });

  var done = false;
  function grow() { if (done) return; done = true; render(!reduce); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { grow(); io.disconnect(); } });
    }, { threshold: 0.2 });
    io.observe(chart);
  } else { grow(); }
  setTimeout(grow, 1200);

  if (!reduce && window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    chart.addEventListener('pointermove', function (e) {
      var r = chart.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5;
      var dy = (e.clientY - r.top) / r.height - 0.5;
      chart.style.transform = 'rotateY(' + (-dx * 5).toFixed(2) + 'deg) rotateX(' + (dy * 4).toFixed(2) + 'deg) translateY(-2px)';
    });
    chart.addEventListener('pointerleave', function () { chart.style.transform = ''; });
  }

  if (window.MutationObserver) {
    new MutationObserver(updateRead).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  render(false);
})();
