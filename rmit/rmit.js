/* The circular page wipe from the main site (same as script.js's portalTo), so arriving here
   from "Explore the projects" opens up, and a[data-portal] links wipe back out */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function portalTo(url, x, y, light, label) {
    if (document.querySelector('.portal.go')) return;
    if (reduce) { location.href = url; return; }
    var p = document.createElement('div');
    p.className = 'portal' + (light ? ' light' : ''); p.setAttribute('aria-hidden', 'true');
    var s = document.createElement('span'); s.textContent = label || ''; p.appendChild(s);
    p.style.setProperty('--x', x + 'px'); p.style.setProperty('--y', y + 'px');
    document.body.appendChild(p); void p.offsetWidth; p.classList.add('go');
    try { sessionStorage.setItem('cc-portal', light ? 'light' : 'dark'); } catch (e) {}
    setTimeout(function () { location.href = url; }, 950);
  }
  var k = null; try { k = sessionStorage.getItem('cc-portal'); sessionStorage.removeItem('cc-portal'); } catch (e) {}
  if (k && !reduce) {
    var p = document.createElement('div');
    p.className = 'portal go instant' + (k === 'light' ? ' light' : ''); p.setAttribute('aria-hidden', 'true');
    document.body.appendChild(p);
    requestAnimationFrame(function () { requestAnimationFrame(function () { p.classList.remove('instant', 'go'); setTimeout(function () { p.remove(); }, 1000); }); });
  }
  addEventListener('pageshow', function (e) { if (e.persisted) document.querySelectorAll('.portal').forEach(function (p) { p.remove(); }); });
  document.querySelectorAll('a[data-portal]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      var r = a.getBoundingClientRect();
      portalTo(a.href, r.left + r.width / 2, r.top + r.height / 2, a.dataset.portal === 'light', a.dataset.label);
    });
  });
})();
