/* Ibrahim Maher — site engine: bilingual switching, live finance model, SVG charts. */
(function () {
  'use strict';

  window.addEventListener('error', function (e) {
    document.documentElement.setAttribute('data-js-error', String(e.message || 'error'));
  });

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- language ---------- */
  var lang = 'en';
  try { lang = localStorage.getItem('ig-lang') || localStorage.getItem('im-lang') || 'en'; } catch (e) { }
  if (!window.I18N[lang]) lang = 'en';
  var t = function (k) {
    var d = window.I18N[lang] || window.I18N.ar;
    if (d[k] != null) return d[k];
    return window.I18N.ar[k] != null ? window.I18N.ar[k] : k;
  };

  var nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var fmt = function (n) { return nf.format(Math.round(n)); };
  var money = function (n) { return fmt(n) + ' ' + t('unit.egp'); };

  /* ---------- model ---------- */
  var DEFAULTS = { revenue: 60000, cogs: 38, fixed: 18000, growth: 2, dso: 30, cash0: 50000 };
  var PRESETS = {
    ecom:    { revenue: 90000, cogs: 45, fixed: 26000, growth: 3,   dso: 45, cash0: 40000 },
    service: { revenue: 70000, cogs: 18, fixed: 32000, growth: 2.5, dso: 30, cash0: 60000 },
    cafe:    { revenue: 120000, cogs: 42, fixed: 48000, growth: 1,  dso: 0,  cash0: 90000 },
    startup: { revenue: 25000, cogs: 30, fixed: 22000, growth: 8,   dso: 60, cash0: 30000 }
  };
  var state = Object.assign({}, DEFAULTS);
  var chartMode = 'monthly';
  var model = null;

  function compute(s) {
    var g = s.growth / 100;
    var months = [];
    var cash = s.cash0;
    var totalRev = 0, totalCogs = 0, totalFixed = 0, totalNet = 0;
    var minCash = Infinity, minCashMonth = 0;
    for (var m = 0; m < 12; m++) {
      var rev = s.revenue * Math.pow(1 + g, m);
      var cogs = rev * (s.cogs / 100);
      var gross = rev - cogs;
      var net = gross - s.fixed;
      var collected = g === 0 ? rev : rev / Math.pow(1 + g, s.dso / 30);
      var paid = cogs + s.fixed;
      cash = cash + collected - paid;
      months.push({ m: m, rev: rev, cogs: cogs, gross: gross, net: net, collected: collected, paid: paid, cash: cash });
      totalRev += rev; totalCogs += cogs; totalFixed += s.fixed; totalNet += net;
      if (cash < minCash) { minCash = cash; minCashMonth = m; }
    }
    var be = s.cogs >= 100 ? Infinity : s.fixed / (1 - s.cogs / 100);
    return {
      s: s, months: months, totalRev: totalRev, totalCogs: totalCogs,
      totalFixed: totalFixed, totalNet: totalNet,
      margin: totalRev ? (totalNet / totalRev) * 100 : 0,
      be: be, minCash: minCash, minCashMonth: minCashMonth,
      endCash: cash
    };
  }

  /* ---------- controls ---------- */
  var FIELDS = ['revenue', 'cogs', 'fixed', 'growth', 'dso', 'cash0'];

  function readInputs() {
    FIELDS.forEach(function (f) {
      var n = $('#f-' + f);
      if (!n) return;
      var raw = String(n.value).replace(/[^0-9.\-]/g, '');
      var v = parseFloat(raw);
      if (isNaN(v)) v = DEFAULTS[f];
      var min = parseFloat(n.min), max = parseFloat(n.max);
      if (!isNaN(min)) v = Math.max(min, v);
      if (!isNaN(max)) v = Math.min(max, v);
      state[f] = v;
    });
  }

  function plainField(f) { return f === 'cogs' || f === 'growth' || f === 'dso'; }

  function syncControls() {
    FIELDS.forEach(function (f) {
      var n = $('#f-' + f), r = $('#r-' + f);
      if (n) n.value = plainField(f) ? String(state[f]) : fmt(state[f]);
      if (r) {
        r.value = state[f];
        var mn = parseFloat(r.min), mx = parseFloat(r.max);
        var pct = mx > mn ? ((state[f] - mn) / (mx - mn)) * 100 : 0;
        pct = Math.max(0, Math.min(100, pct));
        var dir = document.documentElement.dir === 'rtl' ? 'to left' : 'to right';
        r.style.background = 'linear-gradient(' + dir + ', var(--brand) ' + pct + '%, var(--track) ' + pct + '%)';
      }
    });
  }

  function bindControls() {
    FIELDS.forEach(function (f) {
      var n = $('#f-' + f), r = $('#r-' + f);
      if (r) {
        r.addEventListener('input', function () {
          state[f] = parseFloat(r.value);
          if (n) n.value = plainField(f) ? String(state[f]) : fmt(state[f]);
          var mn = parseFloat(r.min), mx = parseFloat(r.max);
          var pct = mx > mn ? ((state[f] - mn) / (mx - mn)) * 100 : 0;
          var dir = document.documentElement.dir === 'rtl' ? 'to left' : 'to right';
          r.style.background = 'linear-gradient(' + dir + ', var(--brand) ' + pct + '%, var(--track) ' + pct + '%)';
          update();
        });
      }
      if (n) {
        n.addEventListener('input', function () {
          readInputs();
          if (r) r.value = state[f];
          update();
        });
        n.addEventListener('focus', function () {
          if (!plainField(f)) n.value = String(Math.round(state[f]));
          n.select();
        });
        n.addEventListener('blur', function () { syncControls(); update(); });
      }
    });

    $$('#presets .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#presets .chip').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        state = Object.assign({}, PRESETS[b.dataset.preset] || DEFAULTS);
        syncControls(); update();
      });
    });

    var reset = $('#resetBtn');
    if (reset) reset.addEventListener('click', function () {
      state = Object.assign({}, DEFAULTS);
      $$('#presets .chip').forEach(function (x, i) { x.classList.toggle('is-active', i === 0); });
      syncControls(); update();
    });

    $$('#tabs .tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#tabs .tab').forEach(function (x) { x.classList.remove('is-active'); x.setAttribute('aria-selected', 'false'); });
        tab.classList.add('is-active'); tab.setAttribute('aria-selected', 'true');
        chartMode = tab.dataset.chart;
        renderChart();
      });
    });
  }

  /* ---------- KPIs ---------- */
  function kpi(el, value, cls) {
    if (!el) return;
    el.textContent = value;
    el.classList.remove('pos', 'neg');
    if (cls) el.classList.add(cls);
  }

  function renderKPIs() {
    if (!$('#kRev')) return;
    var m = model;
    kpi($('#kRev'), money(m.totalRev));
    $('#kRevFoot').textContent = t('kpi.rev12.foot').replace('{v}', money(m.totalRev / 12));

    kpi($('#kGross'), money(m.totalCogs ? m.totalRev - m.totalCogs : m.totalRev));
    var gm = m.totalRev ? ((m.totalRev - m.totalCogs) / m.totalRev) * 100 : 0;
    $('#kGrossFoot').textContent = t('kpi.gross.foot').replace('{v}', gm.toFixed(1) + '%');

    kpi($('#kNet'), money(m.totalNet), m.totalNet >= 0 ? 'pos' : 'neg');
    $('#kNetFoot').textContent = t('kpi.net.foot').replace('{v}', money(m.totalNet / 12));

    kpi($('#kMargin'), m.margin.toFixed(1) + '%', m.margin >= 0 ? 'pos' : 'neg');
    $('#kMarginFoot').textContent = t('kpi.margin.foot');

    if (isFinite(m.be)) {
      kpi($('#kBe'), money(m.be), '');
      var share = state.revenue ? (m.be / state.revenue) * 100 : 0;
      $('#kBeFoot').textContent = t('kpi.be.foot').replace('{v}', share.toFixed(0) + '%');
    } else {
      kpi($('#kBe'), '—', 'neg');
      $('#kBeFoot').textContent = t('kpi.be.foot.none');
    }

    kpi($('#kMinCash'), money(m.minCash), m.minCash >= 0 ? '' : 'neg');
    var mn = t('months')[m.minCashMonth] || '';
    $('#kMinCashFoot').textContent = (m.minCash >= 0 ? t('kpi.mincash.foot') : t('kpi.mincash.foot.neg')).replace('{v}', mn);
  }

  /* ---------- chart helpers ---------- */
  var svg = null, host = null, tip = null, W = 760, H = 340;

  function axes(pad, yMin, yMax, ticks, unitLabel) {
    var out = '';
    var plotH = H - pad.t - pad.b, plotW = W - pad.l - pad.r;
    for (var i = 0; i <= ticks; i++) {
      var v = yMin + (yMax - yMin) * (i / ticks);
      var y = pad.t + plotH - (plotH * (i / ticks));
      out += '<line class="grid-line" x1="' + pad.l + '" y1="' + y + '" x2="' + (pad.l + plotW) + '" y2="' + y + '"/>';
      out += '<text x="' + (pad.l - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + shortNum(v) + '</text>';
    }
    if (unitLabel) out += '<text x="' + (pad.l - 8) + '" y="' + (pad.t - 4) + '" text-anchor="end" style="fill:var(--muted-2)">' + unitLabel + '</text>';
    return out;
  }

  function shortNum(v) {
    var a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(1).replace('.0', '') + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(0) + 'k';
    return String(Math.round(v));
  }

  function niceRange(min, max, ticks) {
    if (!isFinite(min)) min = 0;
    if (!isFinite(max) || max <= min) max = min + 1;
    var raw = (max - min) / ticks;
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    var lo = Math.floor(min / step) * step;
    var hi = Math.ceil(max / step) * step;
    if (hi <= lo) hi = lo + step;
    return { min: lo, max: hi, step: step, ticks: Math.max(1, Math.round((hi - lo) / step)) };
  }

  function showTip(html, cx, cy) {
    if (!tip || !host) return;
    var r = host.getBoundingClientRect();
    tip.innerHTML = html;
    tip.hidden = false;
    var x = cx - r.left, y = cy - r.top;
    tip.style.left = Math.max(52, Math.min(r.width - 52, x)) + 'px';
    tip.style.top = Math.max(28, y) + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }

  function legendHTML(items) {
    return items.map(function (it) {
      return '<span><i style="background:' + it.color + '"></i>' + it.label + '</span>';
    }).join('');
  }

  /* ---------- charts ---------- */
  function chartMonthly() {
    var pad = { t: 22, r: 16, b: 30, l: 54 };
    var plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    var months = model.months;
    var maxV = 0, loV = 0;
    months.forEach(function (d) { maxV = Math.max(maxV, d.rev, d.cogs + state.fixed, d.net); loV = Math.min(loV, d.net); });
    var ax = niceRange(loV, maxV, 4);
    var yMin = ax.min, yMax = ax.max;
    var out = '<defs><linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--brand)" stop-opacity=".95"/>' +
      '<stop offset="100%" stop-color="var(--brand)" stop-opacity=".35"/></linearGradient></defs>';
    out += axes(pad, yMin, yMax, ax.ticks);
    var group = plotW / 12;
    var bw = Math.min(18, group * 0.3);
    var scaleY = function (v) { return pad.t + plotH - ((v - yMin) / (yMax - yMin)) * plotH; };
    var zeroY = scaleY(0);
    out += '<line class="axis-line" x1="' + pad.l + '" y1="' + zeroY + '" x2="' + (pad.l + plotW) + '" y2="' + zeroY + '"/>';

    var linePts = [];
    months.forEach(function (d, i) {
      var cx = pad.l + group * (i + 0.5);
      var revY = scaleY(d.rev), costY = scaleY(d.cogs + state.fixed);
      out += '<rect class="bar bar-rev" x="' + (cx - bw - 1.5) + '" y="' + revY + '" width="' + bw + '" height="' + Math.max(1, zeroY - revY) + '" rx="3"/>';
      out += '<rect class="bar bar-cost" x="' + (cx + 1.5) + '" y="' + costY + '" width="' + bw + '" height="' + Math.max(1, zeroY - costY) + '" rx="3"/>';
      linePts.push((pad.l + group * (i + 0.5)) + ',' + scaleY(d.net));
      if (i % 2 === 0 || W > 620) {
        out += '<text x="' + cx + '" y="' + (H - 10) + '" text-anchor="middle">' + (t('months')[i] || i + 1) + '</text>';
      }
    });
    out += '<polyline class="line-net" points="' + linePts.join(' ') + '"/>';
    months.forEach(function (d, i) {
      var cx = pad.l + group * (i + 0.5);
      out += '<circle cx="' + cx + '" cy="' + scaleY(d.net) + '" r="3" fill="var(--ink)"/>';
      out += '<rect class="hit" data-i="' + i + '" x="' + (pad.l + group * i) + '" y="' + pad.t + '" width="' + group + '" height="' + plotH + '"/>';
    });
    return out;
  }

  function chartBreakeven() {
    var pad = { t: 22, r: 60, b: 34, l: 54 };
    var plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    var be = isFinite(model.be) && model.be > 0 ? model.be : state.revenue;
    var xMax = Math.max(be * 2, state.revenue * 1.2);
    var costAtMax = state.fixed + (state.cogs / 100) * xMax;
    var yMaxRaw = Math.max(xMax, costAtMax);
    var axb = niceRange(0, yMaxRaw, 4);
    var yMax = axb.max;
    var sx = function (v) { return pad.l + (v / xMax) * plotW; };
    var sy = function (v) { return pad.t + plotH - (v / yMax) * plotH; };
    var out = axes(pad, axb.min, axb.max, axb.ticks);
    out += '<line class="line-rev" x1="' + sx(0) + '" y1="' + sy(0) + '" x2="' + sx(xMax) + '" y2="' + sy(xMax) + '"/>';
    out += '<line class="line-cost" x1="' + sx(0) + '" y1="' + sy(state.fixed) + '" x2="' + sx(xMax) + '" y2="' + sy(costAtMax) + '"/>';
    out += '<line class="axis-line" x1="' + sx(0) + '" y1="' + sy(state.fixed) + '" x2="' + sx(xMax) + '" y2="' + sy(state.fixed) + '" stroke-dasharray="3 4"/>';
    if (isFinite(be) && be > 0) {
      out += '<line x1="' + sx(be) + '" y1="' + sy(be) + '" x2="' + sx(be) + '" y2="' + (pad.t + plotH) + '" stroke="var(--brand)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".6"/>';
      out += '<circle class="dot" cx="' + sx(be) + '" cy="' + sy(be) + '" r="6"/>';
      var lblY = Math.min(sy(be) + 34, pad.t + plotH - 6);
      out += '<text x="' + sx(be) + '" y="' + lblY + '" text-anchor="middle" style="fill:var(--brand);font-weight:600">' + t('chart.be.point') + ' · ' + shortNum(be) + '</text>';
    }
    out += '<text x="' + (pad.l + plotW) + '" y="' + (sy(yMax * 0.97)) + '" text-anchor="end" style="fill:var(--mint)">' + t('chart.rev') + '</text>';
    out += '<text x="' + (pad.l + plotW) + '" y="' + (sy(costAtMax) + 16) + '" text-anchor="end" style="fill:var(--red)">' + t('chart.cost') + '</text>';
    out += '<text x="' + (pad.l + plotW / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + t('chart.rev') + ' / ' + t('chart.month') + '</text>';
    return out;
  }

  function chartCash() {
    var pad = { t: 22, r: 16, b: 30, l: 54 };
    var plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    var pts = [{ x: 0, v: state.cash0 }];
    model.months.forEach(function (d) { pts.push({ x: d.m + 1, v: d.cash }); });
    var maxV = Math.max.apply(null, pts.map(function (p) { return p.v; }));
    var minV = Math.min.apply(null, pts.map(function (p) { return p.v; }));
    var axc = niceRange(Math.min(0, minV), maxV, 4);
    minV = axc.min; maxV = axc.max;
    var sx = function (i) { return pad.l + (i / 12) * plotW; };
    var sy = function (v) { return pad.t + plotH - ((v - minV) / (maxV - minV)) * plotH; };
    var out = '<defs><linearGradient id="gradCash" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--mint)" stop-opacity=".38"/>' +
      '<stop offset="100%" stop-color="var(--mint)" stop-opacity="0"/></linearGradient></defs>';
    out += axes(pad, minV, maxV, axc.ticks);
    var d = 'M' + sx(0) + ',' + sy(pts[0].v);
    for (var i = 1; i < pts.length; i++) d += ' L' + sx(i) + ',' + sy(pts[i].v);
    out += '<path class="area-cash" d="' + d + ' L' + sx(12) + ',' + (pad.t + plotH) + ' L' + sx(0) + ',' + (pad.t + plotH) + ' Z"/>';
    out += '<path class="line-cash" d="' + d + '"/>';
    if (minV < 0) {
      out += '<line class="zero-line" x1="' + pad.l + '" y1="' + sy(0) + '" x2="' + (pad.l + plotW) + '" y2="' + sy(0) + '"/>';
      out += '<text x="' + (pad.l + 6) + '" y="' + (sy(0) - 6) + '" style="fill:var(--red)">' + t('chart.zero') + '</text>';
    }
    var lowIdx = 0;
    pts.forEach(function (p, i) { if (p.v === minV / 1.15 || p.v < pts[lowIdx].v) lowIdx = i; });
    var low = pts.reduce(function (a, b) { return b.v < a.v ? b : a; }, pts[0]);
    out += '<circle cx="' + sx(low.x) + '" cy="' + sy(low.v) + '" r="5" fill="var(--red)"/>';
    out += '<text x="' + sx(low.x) + '" y="' + (sy(low.v) + 20) + '" text-anchor="middle" style="fill:var(--red)">' + shortNum(low.v) + '</text>';
    pts.forEach(function (p, i) {
      if (i % 2 === 0 || W > 620) out += '<text x="' + sx(i) + '" y="' + (H - 10) + '" text-anchor="middle">' + (i === 0 ? '0' : (t('months')[i - 1] || i)) + '</text>';
    });
    model.months.forEach(function (d2, i) {
      var w = plotW / 12;
      out += '<rect class="hit" data-i="' + i + '" x="' + (pad.l + w * i) + '" y="' + pad.t + '" width="' + w + '" height="' + plotH + '"/>';
    });
    return out;
  }

  function chartStructure() {
    var totalRev = model.totalRev || 1;
    var cogsShare = (model.totalCogs / totalRev) * 100;
    var fixedShare = (model.totalFixed / totalRev) * 100;
    var netShare = (model.totalNet / totalRev) * 100;
    var loss = netShare < 0;
    var segs = [
      { v: Math.max(0, cogsShare), color: 'var(--blue)', label: t('chart.cogs') },
      { v: Math.max(0, fixedShare), color: 'var(--red)', label: t('chart.fixed') },
      { v: Math.max(0, netShare), color: 'var(--mint)', label: t('chart.profit') }
    ];
    var total = segs.reduce(function (a, s) { return a + s.v; }, 0) || 1;
    var cx = W * 0.32, cy = H / 2, r = Math.min(H * 0.33, 96), sw = Math.max(16, r * 0.34);
    var circ = 2 * Math.PI * r;
    var off = 0, out = '';
    segs.forEach(function (s) {
      var len = (s.v / total) * circ;
      out += '<circle class="donut-seg" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + s.color +
        '" stroke-width="' + sw + '" stroke-dasharray="' + Math.max(0, len - 3) + ' ' + (circ - Math.max(0, len - 3)) +
        '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" stroke-linecap="round"/>';
      off += len;
    });
    out += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" style="fill:var(--ink);font-size:22px;font-weight:700">' +
      (loss ? '−' : '') + Math.abs(netShare).toFixed(0) + '%</text>';
    out += '<text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" style="fill:var(--muted-2);font-size:11px">' + t('kpi.margin') + '</text>';

    var lx = W * 0.62, ly = H / 2 - 60;
    segs.forEach(function (s, i) {
      out += '<rect x="' + lx + '" y="' + (ly + i * 44 - 10) + '" width="10" height="10" rx="3" fill="' + s.color + '"/>';
      out += '<text x="' + (lx + 20) + '" y="' + (ly + i * 44) + '" style="fill:var(--muted)">' + s.label + '</text>';
      out += '<text x="' + (lx + 20) + '" y="' + (ly + i * 44 + 17) + '" style="fill:var(--ink);font-weight:600;font-size:13px">' + s.v.toFixed(1) + '%</text>';
    });
    out += '<text x="' + lx + '" y="' + (ly + 3 * 44 + 22) + '" style="fill:var(--muted-2);font-size:11px">' + t('chart.breakdown') + '</text>';
    return out;
  }

  function legendFor(mode) {
    if (mode === 'monthly') {
      return legendHTML([
        { color: 'var(--brand)', label: t('chart.rev') },
        { color: 'var(--bar-2)', label: t('chart.cost') },
        { color: 'var(--ink)', label: t('chart.net') }
      ]);
    }
    if (mode === 'breakeven') {
      return legendHTML([
        { color: 'var(--mint)', label: t('chart.rev') },
        { color: 'var(--red)', label: t('chart.cost') },
        { color: 'var(--brand)', label: t('chart.be.point') }
      ]);
    }
    if (mode === 'cash') {
      return legendHTML([
        { color: 'var(--mint)', label: t('chart.cash') },
        { color: 'var(--red)', label: t('chart.loss') }
      ]);
    }
    return legendHTML([
      { color: 'var(--blue)', label: t('chart.cogs') },
      { color: 'var(--red)', label: t('chart.fixed') },
      { color: 'var(--mint)', label: t('chart.profit') }
    ]);
  }

  function renderChart() {
    if (!svg || !host || !model) return;
    var rect = host.getBoundingClientRect();
    W = Math.max(280, Math.round(rect.width || 720));
    H = Math.max(200, Math.round(rect.height || 340));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    var body = '';
    if (chartMode === 'monthly') body = chartMonthly();
    else if (chartMode === 'breakeven') body = chartBreakeven();
    else if (chartMode === 'cash') body = chartCash();
    else body = chartStructure();
    svg.innerHTML = body;
    var lg = $('#legend');
    if (lg) lg.innerHTML = legendFor(chartMode);
    bindHits();
  }

  function bindHits() {
    $$('#chart .hit').forEach(function (r) {
      var idx = parseInt(r.dataset.i, 10);
      var d = model.months[idx];
      if (!d) return;
      var html = '<b>' + (t('months')[idx] || '') + '</b><br>' +
        t('chart.rev') + ': <b>' + shortNum(d.rev) + '</b><br>' +
        t('chart.cost') + ': <b>' + shortNum(d.cogs + state.fixed) + '</b><br>' +
        t('chart.net') + ': <b>' + shortNum(d.net) + '</b>';
      if (chartMode === 'cash') html = '<b>' + (t('months')[idx] || '') + '</b><br>' + t('chart.cash') + ': <b>' + shortNum(d.cash) + '</b>';
      r.addEventListener('mousemove', function (e) { showTip(html, e.clientX, e.clientY); });
      r.addEventListener('mouseleave', hideTip);
      r.addEventListener('touchstart', function (e) {
        var tch = e.touches[0];
        showTip(html, tch.clientX, tch.clientY);
      }, { passive: true });
    });
  }

  function update() {
    model = compute(state);
    renderKPIs();
    renderChart();
  }

  /* ---------- CSV + income statement ---------- */
  function buildCSV() {
    var head = ['Month', 'Revenue', 'DirectCost', 'GrossProfit', 'FixedCosts', 'NetProfit', 'CashCollected', 'CashPaid', 'CashBalance'];
    var rows = [head.join(',')];
    model.months.forEach(function (d) {
      rows.push([d.m + 1, Math.round(d.rev), Math.round(d.cogs), Math.round(d.gross), Math.round(state.fixed),
        Math.round(d.net), Math.round(d.collected), Math.round(d.paid), Math.round(d.cash)].join(','));
    });
    return rows.join('\n');
  }

  function downloadCSV() {
    var blob = new Blob(['\uFEFF' + buildCSV()], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ibrahim-maher-forecast.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function pnlHTML() {
    var h = '<h3>' + t('pnl.title') + '</h3><span class="m-kind">' + t('lab.label') + '</span>';
    h += '<div style="overflow:auto"><table><thead><tr>' +
      ['pnl.month', 'pnl.rev', 'pnl.cogs', 'pnl.gross', 'pnl.fixed', 'pnl.net', 'pnl.cash'].map(function (k) {
        return '<th>' + t(k) + '</th>';
      }).join('') + '</tr></thead><tbody>';
    model.months.forEach(function (d) {
      h += '<tr><td>' + (t('months')[d.m] || d.m + 1) + '</td>' +
        '<td class="num">' + fmt(d.rev) + '</td>' +
        '<td class="num">' + fmt(d.cogs) + '</td>' +
        '<td class="num">' + fmt(d.gross) + '</td>' +
        '<td class="num">' + fmt(state.fixed) + '</td>' +
        '<td class="num" style="color:' + (d.net >= 0 ? 'var(--mint)' : 'var(--red)') + '">' + fmt(d.net) + '</td>' +
        '<td class="num">' + fmt(d.cash) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td>' + t('pnl.total') + '</td>' +
      '<td class="num">' + fmt(model.totalRev) + '</td>' +
      '<td class="num">' + fmt(model.totalCogs) + '</td>' +
      '<td class="num">' + fmt(model.totalRev - model.totalCogs) + '</td>' +
      '<td class="num">' + fmt(model.totalFixed) + '</td>' +
      '<td class="num">' + fmt(model.totalNet) + '</td>' +
      '<td class="num">' + fmt(model.endCash) + '</td></tr></tfoot></table></div>';
    h += '<p style="font-size:12px;color:var(--muted-2)">' + t('pnl.note') + '</p>';
    h += '<div class="m-actions"><button type="button" class="btn ghost small" id="mCsv">' + t('lab.csv') + '</button></div>';
    return h;
  }

  var WORK_KEYS = { lab: 1, market: 2, zoho: 3 };

  function workHTML(id) {
    var n = WORK_KEYS[id];
    if (!n) return '';
    return '<h3>' + t('work' + n + '.t') + '</h3><span class="m-kind">' + t('w' + n + '.kind') + '</span>' + t('w' + n + '.body');
  }

  /* ---------- modal ---------- */
  var modal = null, lastFocus = null;

  function openModal(html) {
    if (!modal) return;
    lastFocus = document.activeElement;
    $('#modalBody').innerHTML = html;
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    var x = $('.modal-x');
    if (x) x.focus();
    var mc = $('#mCsv');
    if (mc) mc.addEventListener('click', downloadCSV);
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function bindModal() {
    modal = $('#modal');
    if (!modal) return;
    $$('[data-close]', modal).forEach(function (el) { el.addEventListener('click', closeModal); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
    $$('[data-open]').forEach(function (card) {
      card.addEventListener('click', function () {
        var id = card.dataset.open;
        openModal(id === 'lab' ? workHTML('lab') : workHTML(id));
      });
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
      });
    });
    var pnl = $('#pnlBtn');
    if (pnl) pnl.addEventListener('click', function () { openModal(pnlHTML()); });
    var csv = $('#csvBtn');
    if (csv) csv.addEventListener('click', downloadCSV);
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function copyEmail() {
    var email = window.__contactEmail || '';
    if (!email) return;
    var done = function () { toast(t('toast.copied')); };
    var fail = function () { toast(t('toast.copyfail')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(email).then(done).catch(fail);
    } else {
      var ta = document.createElement('textarea');
      ta.value = email; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { fail(); }
      ta.remove();
    }
  }

  /* ---------- language ---------- */
  function applyLang(l, first) {
    lang = l;
    try { localStorage.setItem('ig-lang', l); localStorage.setItem('im-lang', l); } catch (e) { }
    var html = document.documentElement;
    html.lang = l === 'ar' ? 'ar' : 'en';
    html.dir = l === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) {
      var v = t(el.dataset.i18n);
      if (v != null && typeof v === 'string') el.innerHTML = v;
    });
    document.title = t(document.body.getAttribute('data-title-key') || 'meta.title');
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.desc'));
    var ll = $('#langLabel');
    if (ll) ll.textContent = l === 'ar' ? 'EN' : 'AR';
    $$('[data-cv]').forEach(function (a) {
      a.href = l === 'ar' ? 'assets/files/Ibrahim-Maher-CV-AR.pdf' : 'assets/files/Ibrahim-Maher-CV-EN.pdf';
    });
    if (model && $('#kRev')) { syncControls(); renderKPIs(); renderChart(); }
    if (!first && !$('#modal').hidden) { /* modal text is language-fixed per open */ }
  }

  /* ---------- interactions ---------- */
  function bindChrome() {
    var header = $('#header');
    var bar = $('#progressBar');
    var onScroll = function () {
      var y = window.scrollY || document.documentElement.scrollTop;
      if (header) header.classList.toggle('is-scrolled', y > 12);
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var menuBtn = $('#menuBtn'), nav = $('#nav');
    if (menuBtn && nav) {
      menuBtn.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      $$('a', nav).forEach(function (a) {
        a.addEventListener('click', function () {
          nav.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    var themeBtn = $('#themeToggle');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('ig-theme', next); } catch (e) { }
    });

    var langBtn = $('#langToggle');
    if (langBtn) langBtn.addEventListener('click', function () { applyLang(lang === 'ar' ? 'en' : 'ar'); });

    var ce = $('#copyEmail');
    if (ce) ce.addEventListener('click', copyEmail);

    var yr = $('#year');
    if (yr) yr.textContent = String(new Date().getFullYear());

    /* reveal on scroll */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
      $$('.reveal').forEach(function (el) { io.observe(el); });

      var secs = ['lab', 'about', 'work', 'experience', 'process', 'contact'];
      var navMap = { lab: 'nav.lab', about: 'nav.about', work: 'nav.work', experience: 'nav.exp', process: 'nav.process', contact: 'nav.contact' };
      var io2 = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          $$('#nav a').forEach(function (a) { a.classList.remove('is-active'); });
          var key = navMap[en.target.id];
          if (!key) return;
          $$('#nav a').forEach(function (a) {
            if (a.getAttribute('href') === '#' + en.target.id) a.classList.add('is-active');
          });
        });
      }, { threshold: 0.25 });
      secs.forEach(function (id) { var el = document.getElementById(id); if (el) io2.observe(el); });
    } else {
      $$('.reveal').forEach(function (el) { el.classList.add('in'); });
    }

    /* hero tilt */
    var card = $('#heroCard');
    if (card && window.matchMedia('(hover:hover)').matches) {
      var wrap = card.parentElement;
      wrap.addEventListener('mousemove', function (e) {
        var r = wrap.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'perspective(900px) rotateY(' + (px * 9) + 'deg) rotateX(' + (-py * 9) + 'deg) translateZ(0)';
      });
      wrap.addEventListener('mouseleave', function () { card.style.transform = ''; });
    }

    /* skill spotlight */
    $$('.skill-card').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    /* counters */
    var counted = false;
    var runCounters = function () {
      if (counted) return; counted = true;
      $$('.counter').forEach(function (el) {
        var to = parseFloat(el.dataset.to || '0');
        var start = performance.now(), dur = 1400;
        var step = function (now) {
          var p = Math.min(1, (now - start) / dur);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = fmt(to * eased);
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };
    setTimeout(runCounters, 350);

    /* resize */
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(renderChart, 140);
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    svg = $('#chart');
    host = $('#chartHost');
    tip = $('#tooltip');
    try { var th = localStorage.getItem('ig-theme'); if (th) document.documentElement.setAttribute('data-theme', th); } catch (e) { }
    bindChrome();
    bindControls();
    bindModal();
    var hasLab = !!$('#kRev');
    model = hasLab ? compute(state) : null;
    if (hasLab) syncControls();
    applyLang(lang, true);
    if (hasLab) update();
    document.documentElement.setAttribute('data-boot', 'ok');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
