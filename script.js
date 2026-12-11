const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $$ = s => [...document.querySelectorAll(s)];
const hero = document.querySelector('.hero');
const pillars = document.querySelector('.pillars');
const stage = document.querySelector('.stage');
const nav = document.querySelector('.nav');
const scenes = $$('.scene'), tabs = $$('.rail button');
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const journey = document.querySelector('.journey'), jstage = document.querySelector('.jstage');
const chaps = $$('.chap'), jbtn = $$('.jrail button'), yearEl = document.getElementById('jyear');
const yearAnchors = [2018, 2020, 2022, 2023, 2026];
let lastYear = 0;

// Split the hero name into letters so each can react on its own
let n = 0;
const letters = [];
$$('.hero h1 span').forEach(s => {
  const t = s.textContent; s.textContent = ''; s.setAttribute('aria-hidden', 'true');
  [...t].forEach(ch => { const i = document.createElement('i'); i.textContent = ch; i.style.setProperty('--i', n++); s.appendChild(i); letters.push(i); });
});

// What I do: the calm intro, then the takeover lines
const sv = document.querySelector('.services'), svDark = document.querySelector('.sv-dark'), svStage = document.querySelector('.sv-stage');
const beats = $$('.beat');
// Each line holds for 0.8 screens of scroll; the last one stays up until the section ends.
// The .services height in style.css is (SV_END + 1) * 100vh.
const SV_END = .7 + .8 * beats.length + .6;
const shutter = document.querySelector('.shutter'), flash = document.querySelector('.flash');
let flipped = false, flipBusy = false;

function setFlip(f, quiet) {
  if (f === flipped || flipBusy || !shutter) return;
  const apply = () => { flipped = f; document.body.classList.toggle('flipped', f); };
  if (reduce || quiet) { apply(); return; }
  flipBusy = true;
  shutter.classList.remove('go'); void shutter.offsetWidth; shutter.classList.add('go');
  setTimeout(() => {
    apply();
    // Going dark: the spotlight switches on as the shutter opens
    if (f) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
  }, 170);
  setTimeout(() => { flipBusy = false; update(); }, 950);
}
function servicesUpdate(pinned, vh) {
  if (!sv) return;
  sv.classList.toggle('flat', !pinned);
  if (!pinned) return;
  const r = sv.getBoundingClientRect(), u = clamp(-r.top / vh, 0, SV_END);
  const ct = contact ? contact.getBoundingClientRect().top : 1e9;
  const want = u >= .7 && ct > 60;
  // Leaving through the bottom (into Contact) switches back without the shutter
  setFlip(want, u > SV_END - 2.1);
  const last = beats.length - 1;
  beats.forEach((b, k) => b.classList.toggle('on', want && u >= .7 + .8 * k && (k === last || u < .7 + .8 * (k + 1))));
}
// Stacked layout: flip the page while the dark block is mid-screen
if (svDark) new IntersectionObserver(es => es.forEach(e => { if (sv.classList.contains('flat')) setFlip(e.isIntersecting); }), { rootMargin: '-40% 0px -40% 0px' }).observe(svDark);

// Contact: headline letters react to the cursor, spheres drift, copy button
const contact = document.querySelector('.contact'), clayers = $$('.clayer'), say = document.querySelector('.say');
const sayLetters = [];
if (say) {
  say.setAttribute('aria-label', say.textContent.replace(/\s+/g, ' ').trim());
  say.querySelectorAll('.w').forEach(w => {
    const t = w.textContent; w.textContent = ''; w.setAttribute('aria-hidden', 'true');
    [...t].forEach(ch => { const i = document.createElement('i'); i.textContent = ch; w.appendChild(i); sayLetters.push(i); });
  });
}
(function () {
  const btn = document.querySelector('.copybtn'); if (!btn) return;
  btn.addEventListener('click', () => {
    const mail = document.querySelector('.mail').textContent.trim();
    const done = () => {
      btn.textContent = 'Copied!'; btn.classList.add('done');
      setTimeout(() => { btn.textContent = 'Copy email'; btn.classList.remove('done'); }, 1900);
      if (!reduce) for (let k = 0; k < 14; k++) {
        const s = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 60;
        s.className = 'burst'; s.style.left = btn.offsetLeft + btn.offsetWidth / 2 + 'px'; s.style.top = btn.offsetTop + btn.offsetHeight / 2 + 'px';
        s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
        btn.parentNode.appendChild(s); setTimeout(() => s.remove(), 950);
      }
    };
    const fallback = () => { const t = document.createElement('textarea'); t.value = mail; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} t.remove(); done(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(mail).then(done, fallback); else fallback();
  });
})();

// Scroll-driven state
let cur = -1;
function play(sc) {
  sc.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, d = +(el.dataset.dec || 0);
    const fmt = v => el.dataset.sep ? Math.round(v).toLocaleString('en-AU') : v.toFixed(d);
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function f(t) { const k = Math.min((t - t0) / 1700, 1); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  });
}
function setScene(i) {
  if (i === cur) return; cur = i;
  scenes.forEach((s, k) => { const on = k === i; if (on && !s.classList.contains('on')) play(s); s.classList.toggle('on', on); });
  tabs.forEach((b, k) => b.classList.toggle('on', k === i));
}
function update() {
  nav.classList.toggle('scrolled', scrollY > 20);
  const vh = innerHeight;
  if (hero && !reduce) hero.style.setProperty('--p', Math.min(Math.max(scrollY / (vh * 0.9), 0), 1).toFixed(3));
  const pinned = !reduce && matchMedia('(min-width: 821px)').matches;
  if (pillars) pillars.classList.toggle('flat', !pinned);
  journeyUpdate(pinned, vh);
  servicesUpdate(pinned, vh);
  if (!pinned || !pillars) { cur = -1; return; }
  const r = pillars.getBoundingClientRect();
  const q = Math.min(Math.max(-r.top / (r.height - vh), 0), 0.999);
  stage.style.setProperty('--q', q.toFixed(3));
  setScene(r.top > vh * 0.4 || r.bottom < vh * 0.6 ? -1 : Math.floor(q * scenes.length));
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { update(); ticking = false; }); } }, { passive: true });
addEventListener('resize', update);
update();

// Reveals and nav highlight
const reveal = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}), { threshold: 0.3 });
$$('.rv, .row, .say').forEach(el => reveal.observe(el));

const links = $$('.nav ul a');
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  links.forEach(a => a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach(s => spy.observe(s));

// Continuous motion: parallax, word band, cursor, magnets, letter weight
if (!reduce) {
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, gx = mx, gy = my, px = 0, py = 0;
  let lastY = scrollY, skew = 0;
  const layers = $$('.layer'), jarts = $$('.jart'), pwins = $$('.pwin');
  const track = document.querySelector('.track');
  const band = document.querySelector('.band');
  const mags = fine ? $$('.nav a, .mail, .links a, .copybtn, .hero-cta a, .cv-row a, a.pbtn, .back-cta a').map(el => (el.classList.add('mag'), { el, x: 0, y: 0 })) : [];
  let dot, ring, glow;

  if (fine) {
    document.body.classList.add('has-cursor');
    [dot, ring, glow] = ['cur', 'ring', 'glow'].map(c => { const d = document.createElement('div'); d.className = c; document.body.appendChild(d); return d; });
    addEventListener('mousemove', e => {
      mx = e.clientX; my = e.clientY;
      const row = e.target.closest('.row');
      if (row) { const b = row.getBoundingClientRect(); row.style.setProperty('--mx', e.clientX - b.left + 'px'); row.style.setProperty('--my', e.clientY - b.top + 'px'); }
    });
    document.addEventListener('mouseover', e => ring.classList.toggle('big', !!e.target.closest('a,button')));
  }

  (function loop() {
    const vh = innerHeight;
    // Hero spheres: scroll parallax everywhere, plus mouse parallax with a pointer
    px += ((mx / innerWidth - .5) * 2 - px) * .06;
    py += ((my / vh - .5) * 2 - py) * .06;
    layers.forEach(l => { const d = +l.dataset.d; l.style.transform = `translate3d(${-px * d * 300}px,${-py * d * 300 - scrollY * d * 1.6}px,0)`; });

    jarts.forEach(a => { a.style.transform = `perspective(900px) rotateY(${(px * 5).toFixed(2)}deg) rotateX(${(-py * 4).toFixed(2)}deg)`; });
    // Word band slides with scroll and leans into fast scrolling
    const vel = scrollY - lastY; lastY = scrollY;
    skew += (Math.max(-10, Math.min(10, -vel * .25)) - skew) * .12;
    if (track && band) track.style.transform = `translateX(${(band.getBoundingClientRect().top - vh) * .6}px) skewX(${skew.toFixed(2)}deg)`;
    pwins.forEach(w => { w.style.setProperty('--ry', (px * 4).toFixed(2) + 'deg'); w.style.setProperty('--rx', (-py * 3).toFixed(2) + 'deg'); });

    if (fine) {
      rx += (mx - rx) * .18; ry += (my - ry) * .18; gx += (mx - gx) * .07; gy += (my - gy) * .07;
      dot.style.transform = `translate(${mx}px,${my}px)`;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
      glow.style.transform = `translate(${gx}px,${gy}px)`;
      if (flipped) { svDark.style.setProperty('--mx', gx + 'px'); svDark.style.setProperty('--my', gy + 'px'); }
      if (contact) { const cr = contact.getBoundingClientRect(); if (cr.top < vh && cr.bottom > 0) {
        clayers.forEach(l => { const d = +l.dataset.d; l.style.transform = `translate3d(${(-px * d * 300).toFixed(1)}px,${(-py * d * 300 + cr.top * d * .5).toFixed(1)}px,0)`; });
        sayLetters.forEach(l => { const r = l.getBoundingClientRect(); l.style.setProperty('--w', Math.max(0, 1 - Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2)) / 300).toFixed(2)); });
      } }
      mags.forEach(m => {
        const r = m.el.getBoundingClientRect();
        const dx = mx - (r.left + r.width / 2 - m.x), dy = my - (r.top + r.height / 2 - m.y);
        const near = Math.hypot(dx, dy) < 110;
        m.x += ((near ? dx * .3 : 0) - m.x) * .15; m.y += ((near ? dy * .3 : 0) - m.y) * .15;
        m.el.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
      });
      if (scrollY < vh) letters.forEach(l => {
        const r = l.getBoundingClientRect();
        l.style.setProperty('--w', Math.max(0, 1 - Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2)) / 300).toFixed(2));
      });
    }
    requestAnimationFrame(loop);
  })();
}


// Pillars: tabs jump to a scene; scenes play on arrival when stacked
tabs.forEach((b, i) => b.addEventListener('click', () => {
  const r = pillars.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * ((i + .5) / scenes.length) });
}));
const sceneIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && e.target.closest('.flat') && !e.target.classList.contains('on')) { e.target.classList.add('on'); play(e.target); }
}), { threshold: 0.2 });
scenes.forEach(s => sceneIO.observe(s));
$$('.beat.trio').forEach(b => sceneIO.observe(b));

// Generated artwork: camera aperture, mini keyboard with pads
(function () {
  const hole = document.querySelector('.hole');
  if (hole) {
    let pts = '', ln = '';
    for (let k = 0; k < 8; k++) {
      const a = (22.5 + 45 * k) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      pts += `${(80 + 30 * c).toFixed(1)},${(80 + 30 * s).toFixed(1)} `;
      ln += `<line x1="${(80 + 30 * c).toFixed(1)}" y1="${(80 + 30 * s).toFixed(1)}" x2="${(80 + 72 * c).toFixed(1)}" y2="${(80 + 72 * s).toFixed(1)}"/>`;
    }
    hole.innerHTML = `<polygon points="${pts}" fill="url(#gl)"/><g stroke="#0a121a" stroke-width="1.6">${ln}</g>`;
  }
  const kb = document.querySelector('.kb');
  if (kb) {
    let h = ''; const wx = 112, ww = 12.4;
    for (let i = 0; i < 15; i++) h += `<rect class="wk" x="${wx + i * ww}" y="14" width="${ww - 1}" height="58" rx="1.5"/>`;
    [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].forEach(i => h += `<rect class="bk" x="${wx + (i + 1) * ww - 4}" y="14" width="8" height="34" rx="1.5"/>`);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) h += `<rect class="pad" style="--d:${(r * 4 + c) * .25}s" x="${8 + c * 25}" y="${26 + r * 25}" width="21" height="21" rx="4"/>`;
    for (let k = 0; k < 4; k++) h += `<circle class="knob" cx="${19 + k * 25}" cy="14" r="5"/>`;
    kb.innerHTML = h;
  }
})();

// Camera aperture steps through f-stops while the Media Arts scene is on screen
const stops = [['f/1.4', 1.5], ['f/2', 1.3], ['f/2.8', 1.1], ['f/4', .9], ['f/5.6', .7], ['f/8', .5], ['f/11', .38]];
let si = 0;
const iris = document.querySelector('.iris'), fstop = document.querySelector('.fstop');
if (!reduce) setInterval(() => {
  if (!iris || !document.querySelector('.s-creative.on')) return;
  si = (si + 1) % stops.length;
  iris.style.setProperty('--s', stops[si][1]); fstop.textContent = stops[si][0];
}, 1100);


// Journey: horizontal timeline driven by scroll, with a running year
function journeyUpdate(pinned, vh) {
  if (!journey) return;
  journey.classList.toggle('flat', !pinned);
  if (!pinned) return;
  const r = journey.getBoundingClientRect();
  const u = clamp(-r.top / (r.height - vh), 0, 1) * 5;
  let pos = 0;
  for (let k = 0; k < 4; k++) { const t = clamp((u - (k + .75)) / .5, 0, 1); pos += t * t * (3 - 2 * t); }
  const i = Math.min(Math.floor(pos), 3), a = Math.round(yearAnchors[i] + (yearAnchors[i + 1] - yearAnchors[i]) * (pos - i));
  jstage.style.setProperty('--pos', pos.toFixed(3));
  jstage.style.setProperty('--f', (pos / 4).toFixed(3));
  if (a !== lastYear && yearEl) {
    lastYear = a; yearEl.textContent = a;
    yearEl.classList.remove('bump'); void yearEl.offsetWidth; yearEl.classList.add('bump');
  }
  const visible = r.top < vh * .5 && r.bottom > vh * .5;
  chaps.forEach((c, k) => {
    c.style.setProperty('--d', (pos - k).toFixed(3));
    const on = visible && Math.abs(pos - k) < .45;
    if (on && !c.classList.contains('on')) play(c);
    c.classList.toggle('on', on);
  });
  jbtn.forEach((b, k) => { b.classList.toggle('done', pos >= k - .05); b.classList.toggle('on', Math.round(pos) === k); });
}
jbtn.forEach((b, k) => b.addEventListener('click', () => {
  const r = journey.getBoundingClientRect(), total = r.height - innerHeight;
  const u = k === 0 ? .35 : k === 4 ? 4.6 : k + .5;
  scrollTo({ top: scrollY + r.top + total * (u / 5) });
}));
chaps.forEach(c => sceneIO.observe(c));

// Orbit of 2020 milestones
(function () {
  const o = document.querySelector('.orbit'); if (!o) return;
  const items = [['i-cap', 'Graduated school'], ['i-mail', 'RMIT offer'], ['i-brief', 'First job'], ['i-card', 'Driver’s licence'], ['i-house', 'Surviving COVID']];
  o.innerHTML = items.map((it, k) => {
    const a = (-90 + 72 * k) * Math.PI / 180, x = (230 + 112 * Math.cos(a)).toFixed(1), y = (170 + 112 * Math.sin(a)).toFixed(1);
    return `<g transform="translate(${x} ${y})"><g><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="48s" repeatCount="indefinite"/><circle r="28" class="bub"/><use href="#${it[0]}" x="-15" y="-15" width="30" height="30"/><text y="46" text-anchor="middle">${it[1]}</text></g></g>`;
  }).join('');
})();

// PowerShell toolkit: category filter and expandable rows
(function () {
  const tk = document.querySelector('.ps'); if (!tk) return;
  const rows = [...tk.querySelectorAll('.ps-list li')], fbtn = [...tk.querySelectorAll('.ps-filter button')], arg = tk.querySelector('.ps-arg');
  fbtn.forEach(b => {
    const id = b.dataset.f, n = rows.filter(r => id === 'all' || r.dataset.cat === id).length;
    b.insertAdjacentHTML('beforeend', `<em>${n}</em>`);
    b.addEventListener('click', () => {
      fbtn.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      rows.forEach(r => { r.hidden = !(id === 'all' || r.dataset.cat === id); });
      if (arg) arg.textContent = id === 'all' ? '*' : `'${b.dataset.label || b.firstChild.textContent.trim()}'`;
    });
  });
  tk.querySelectorAll('.ps-row').forEach(btn => btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    tk.querySelectorAll('.ps-row').forEach(x => x.setAttribute('aria-expanded', 'false'));
    btn.setAttribute('aria-expanded', String(!open));
  }));
})();

// Home lab: rack units and spec rows highlight each other
(function () {
  const units = $$('.ru[data-k]'), specs = $$('.lab-rows .row[data-k]'); if (!units.length) return;
  const hl = k => { units.forEach(u => u.classList.toggle('on', u.dataset.k === k)); specs.forEach(s => s.classList.toggle('hl', s.dataset.k === k)); };
  [...units, ...specs].forEach(el => {
    el.addEventListener('mouseenter', () => hl(el.dataset.k));
    el.addEventListener('mouseleave', () => hl(null));
    el.addEventListener('focus', () => hl(el.dataset.k));
    el.addEventListener('blur', () => hl(null));
  });
})();

// Between the two pages: a circular wipe from wherever you clicked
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
// Arriving through the portal: start covered, then open up
(function () {
  let k = null; try { k = sessionStorage.getItem('cc-portal'); sessionStorage.removeItem('cc-portal'); } catch (e) {}
  if (!k || reduce) return;
  const p = document.createElement('div');
  p.className = 'portal go instant' + (k === 'light' ? ' light' : ''); p.setAttribute('aria-hidden', 'true');
  document.body.appendChild(p);
  requestAnimationFrame(() => requestAnimationFrame(() => { p.classList.remove('instant', 'go'); setTimeout(() => p.remove(), 1000); }));
})();
// Undo the wipe if the browser restores this page from the back/forward cache
addEventListener('pageshow', e => { if (e.persisted) $$('.portal').forEach(p => p.remove()); });
$$('a[data-portal]').forEach(a => a.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  const r = a.getBoundingClientRect();
  portalTo(a.href, r.left + r.width / 2, r.top + r.height / 2, a.dataset.portal === 'light', a.dataset.label);
}));

// The easter egg: the dark sphere on the career page, or type "whoami"
(function () {
  const egg = document.querySelector('.egg'); if (!egg) return;
  const go = (x, y) => portalTo(egg.dataset.href, x, y, false, 'Off the clock.');
  egg.addEventListener('click', () => { const r = egg.getBoundingClientRect(); go(r.left + r.width / 2, r.top + r.height / 2); });
  let buf = '';
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-6);
    if (buf === 'whoami') go(innerWidth / 2, innerHeight / 2);
  });
  console.log('%cOff the clock?%c Click the dark blue sphere up top, or just type: whoami', 'font:600 16px sans-serif;color:#3F6485', 'font:14px sans-serif');
})();
