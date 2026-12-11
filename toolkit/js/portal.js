/*
 * The circular wipe between the toolkit and the main site, matching carlocunanan.com.
 * The only thing it keeps is a one-word "a wipe is in progress" flag in sessionStorage,
 * which the page you land on reads and clears straight away. Nothing you type is involved.
 */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function portalTo(url, x, y, light, label) {
    if (document.querySelector('.portal.go')) return;
    if (reduce) { location.href = url; return; }
    const p = document.createElement('div');
    p.className = 'portal' + (light ? ' light' : ''); p.setAttribute('aria-hidden', 'true');
    const s = document.createElement('span'); s.textContent = label || ''; p.appendChild(s);
    p.style.setProperty('--x', x + 'px'); p.style.setProperty('--y', y + 'px');
    document.body.appendChild(p); void p.offsetWidth; p.classList.add('go');
    try { sessionStorage.setItem('cc-portal', light ? 'light' : 'dark'); } catch (e) {}
    setTimeout(() => { location.href = url; }, 950);
  }

  // Arriving through the wipe: start covered, then open up
  let k = null; try { k = sessionStorage.getItem('cc-portal'); sessionStorage.removeItem('cc-portal'); } catch (e) {}
  if (k && !reduce) {
    const p = document.createElement('div');
    p.className = 'portal go instant' + (k === 'light' ? ' light' : ''); p.setAttribute('aria-hidden', 'true');
    document.body.appendChild(p);
    requestAnimationFrame(() => requestAnimationFrame(() => { p.classList.remove('instant', 'go'); setTimeout(() => p.remove(), 1000); }));
  }
  // Undo the wipe if the browser restores this page from the back/forward cache
  addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('.portal').forEach(p => p.remove()); });

  document.querySelectorAll('a[data-portal]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const r = a.getBoundingClientRect();
    portalTo(a.href, r.left + r.width / 2, r.top + r.height / 2, a.dataset.portal === 'light', a.dataset.label);
  }));
})();
