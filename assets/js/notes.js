/* Note of the week: reads assets/data/analyses.json and shows the newest entry.
   Nothing on the page needs editing when a new analysis ships; add it to the
   file and the strip picks it up. If the file is missing or the fetch fails,
   the strip stays hidden and the page is unchanged. */
(function () {
  var strip = document.getElementById('noteStrip');
  if (!strip) return;
  var titleEl = document.getElementById('nsTitle');
  var lineEl = document.getElementById('nsLine');
  var dateEl = document.getElementById('nsDate');
  var data = null;

  function lang() { return document.documentElement.getAttribute('lang') === 'ar' ? 'ar' : 'en'; }

  function fmtDate(iso) {
    try {
      var d = new Date(iso + 'T12:00:00');
      return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG' : 'en-GB',
        { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return iso; }
  }

  function paint() {
    if (!data || !data.length) { strip.hidden = true; return; }
    var newest = data.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); })[0];
    var L = lang();
    var copy = newest[L] || newest.en || {};
    strip.setAttribute('href', newest.slug);
    if (titleEl) titleEl.textContent = copy.title || '';
    if (lineEl) lineEl.textContent = copy.line || '';
    if (dateEl) dateEl.textContent = fmtDate(newest.date);
    strip.hidden = false;
  }

  function load() {
    if (!window.fetch) return;
    fetch('assets/data/analyses.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.analyses) { data = j.analyses; paint(); } })
      .catch(function () { });
  }

  load();
  if (window.MutationObserver) {
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
})();
