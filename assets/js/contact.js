/* Contact details: kept out of the markup. The email address is stored encoded
   here and assembled in the browser, so it is not readable in the page source.
   The email tile carries no address at all and opens the visitor's mail app on
   the address, built at the moment the visitor reaches for it. */
(function () {
  /* The address stays empty until the owner names the one to publish. Put it
     here (base64) and the contact tile starts working. */
  var E = 'ZmFraGV0ZWxrYWxhbUBnbWFpbC5jb20=';

  function dec(s) { try { return atob(s); } catch (e) { return ''; } }
  var EMAIL = dec(E);
  window.__contactEmail = EMAIL;

  function wire() {
    document.querySelectorAll('[data-contact="email"]').forEach(function (a) {
      if (a.dataset.wired === '1') return;
      a.dataset.wired = '1';
      /* the address is assembled here and written onto the link only when the
         visitor reaches for it, so no page source or markup carries it */
      function arm() {
        if (!EMAIL) return;
        var href = 'mailto:' + EMAIL;
        if (a.getAttribute('href') !== href) a.setAttribute('href', href);
      }
      a.addEventListener('pointerdown', arm);
      a.addEventListener('touchstart', arm, { passive: true });
      a.addEventListener('focus', arm);
      a.addEventListener('click', arm);
      a.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
          arm();
          if (ev.key !== 'Enter') { ev.preventDefault(); a.click(); }
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else { wire(); }
})();
