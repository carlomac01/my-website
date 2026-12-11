/*
 * Home lab: an interactive 3D model of the 10-inch rack, built from CSS 3D boxes.
 * The units come from the buttons in .hl-list (data-k, data-top in U from the top,
 * data-u in U, data-d = depth in mm), so the list is the single source of truth.
 * Drag to turn, click a unit (or its button) to slide it out and show its details.
 */
(function () {
  'use strict';
  const stage = document.querySelector('.hl-stage');
  if (!stage) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; return d; };

  // Geometry (px), to scale: a 10-inch (254 mm) panel is 240px, so 1 mm = 0.945px and 1U (44.45 mm) = 42px.
  // The RackMate T1 is 200 mm deep and 8U tall (data-ru on the list); without data-ru the rack fits the units.
  const btns = $$('.hl-list button[data-k]');
  const MM = 0.945, U = 42, PW = 240, POST = 12, CAP = 24, D = Math.round(200 * MM);
  const RU = +document.querySelector(".hl-list").dataset.ru || Math.ceil(Math.max(...btns.map(b => +b.dataset.top + +b.dataset.u)));
  const W = PW + POST * 2, H = U * RU + CAP * 2;

  // A box of six faces, centred on its own middle. faces: { front: html, ... }
  function box(cls, w, h, d, faces = {}) {
    const b = el('bx ' + cls);
    b.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px`;
    [['front', w, h, `translateZ(${d / 2}px)`], ['back', w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
     ['left', d, h, `rotateY(-90deg) translateZ(${w / 2}px)`], ['right', d, h, `rotateY(90deg) translateZ(${w / 2}px)`],
     ['top', w, d, `rotateX(90deg) translateZ(${h / 2}px)`], ['bottom', w, d, `rotateX(-90deg) translateZ(${h / 2}px)`]]
      .forEach(([n, fw, fh, t]) => {
        const f = el('fc ' + n, faces[n]);
        f.style.cssText = `width:${fw}px;height:${fh}px;left:${(w - fw) / 2}px;top:${(h - fh) / 2}px;transform:${t}`;
        b.appendChild(f);
      });
    return b;
  }
  const at = (node, x, y, z, extra = '') => { node.style.transform = `translate3d(${x}px,${y}px,${z}px) ${extra}`; return node; };

  const rig = el('hl-rig');
  stage.appendChild(rig);

  // ---------- Frame ----------
  const frame = el('frame');
  frame.style.transformStyle = 'preserve-3d';
  rig.appendChild(frame);
  const floor = el('hl-floor'); at(floor, 0, H / 2 + 1, 0, 'rotateX(90deg)'); rig.appendChild(floor);

  const railH = H - CAP * 2;
  let labels = '';
  for (let i = 1; i <= RU; i++) labels += `<span class="ulab" style="top:${(i - .5) * U}px">${i}</span>`;
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    const p = box('post' + (sx < 0 && sz > 0 ? ' l' : ''), POST, railH, POST, sx < 0 && sz > 0 ? { front: labels } : {});
    frame.appendChild(at(p, sx * (PW / 2 + POST / 2), 0, sz * (D / 2 - POST / 2)));
  });
  frame.appendChild(at(box('cap', W, CAP, D), 0, -H / 2 + CAP / 2, 0));
  frame.appendChild(at(box('cap', W, CAP, D), 0, H / 2 - CAP / 2, 0));
  [-1, 1].forEach(sx => {
    const x = sx * (W / 2 - 22);
    frame.appendChild(at(box('handle', 12, 8, D * .62), x, -H / 2 - 26, 0));
    [-1, 1].forEach(sz => frame.appendChild(at(box('handle', 12, 22, 12), x, -H / 2 - 11, sz * (D * .31 - 6))));
  });
  [-1, 1].forEach(sx => {
    const g = el('glass');
    g.style.cssText = `width:${D}px;height:${railH}px;margin:${-railH / 2}px 0 0 ${-D / 2}px`;
    frame.appendChild(at(g, sx * W / 2, 0, 0, `rotateY(${sx * 90}deg)`));
  });

  // ---------- Units ----------
  const ears = '<span class="ear l"></span><span class="ear r"></span>';
  const FRONT = {
    fan: '<i class="fanc"><b></b></i><span class="lcd">AUTO</span><i class="fanc"><b></b></i>',
    screen: '<div class="scr"><span class="st"><i></i>Switch</span><span class="st"><i></i>Drives</span><span class="st"><i></i>Temp</span>' +
      '<svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="M0 30 L15 26 L30 28 L45 18 L60 22 L75 12 L90 16 L105 8 L120 11 L120 40 L0 40Z"/>' +
      '<path d="M0 30 L15 26 L30 28 L45 18 L60 22 L75 12 L90 16 L105 8 L120 11"/></svg></div>',
    patch: '<i></i>'.repeat(12),
    brush: '<span class="br"></span>',
    switch: '<span class="ks l"><i></i></span><span class="ks r"><i></i></span><span class="sw">' + [0, .3, .7, .2, .9, .5].map(d => `<i style="--d:${d}s"></i>`).join('') + '<i class="idle"></i><i class="idle"></i><i class="up" style="--d:.4s"></i><i class="sfp"></i></span>',
    sbc: '<span class="kk">K</span>' + '<span class="pi"><i class="rj"></i><i class="us b"></i><i class="us"></i></span>'.repeat(2),
    mini: '<span class="io"><i class="rj"></i><i class="hd"></i></span><span class="bay"><span class="pc"><i></i><i></i><em></em><b></b></span></span>',
    hdd: '<span class="cad"><i style="--d:.2s"></i><b></b></span><span class="cad"><i style="--d:1.1s"></i><b></b></span>'
  };
  // Rear-rail units (data-rear) face the back: their panel art goes on the back face and they slide out backwards.
  const units = btns.map(b => {
    const k = b.dataset.k, top = +b.dataset.top, u = +b.dataset.u, d = Math.max(18, +b.dataset.d * MM);
    const rear = b.hasAttribute('data-rear'), h = u * U - 2, art = ears + (FRONT[k] || '');
    const node = box('unit k-' + k + (rear ? ' rear' : ''), PW, h, d, rear ? { back: art } : { front: art });
    node.dataset.k = k;
    node._rear = rear;
    node._mid = top + u / 2;
    node._y = -H / 2 + CAP + node._mid * U;
    node._z = rear ? -D / 2 + d / 2 + 4 : D / 2 - d / 2 - 4;
    rig.appendChild(node);
    return node;
  });
  const byK = k => units.find(u => u.dataset.k === k);

  // Patch leads: patch panel ports 1-6 to switch ports 1-6, whichever of the two sits higher
  if (byK('patch') && byK('switch')) (function () {
    const yPatch = byK('patch')._y, ySw = byK('switch')._y, pad = 10;
    const top = Math.min(yPatch, ySw) - pad, h = Math.abs(ySw - yPatch) + pad * 2, s = ySw > yPatch ? 1 : -1;
    let paths = '';
    for (let i = 0; i < 6; i++) {
      const x1 = PW / 2 - 88 + 16 * i, x2 = PW / 2 - 80.5 + 17 * i, y1 = yPatch - top + 3.5, y2 = ySw - top;
      const d = `M${x1} ${y1} C${x1} ${y1 + s * 16} ${x2} ${y2 - s * 10} ${x2} ${y2}`;
      paths += `<path d="${d}"/><path class="l2" d="${d}"/>`;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'leads'); svg.setAttribute('width', PW); svg.setAttribute('height', h);
    svg.setAttribute('viewBox', `0 0 ${PW} ${h}`); svg.innerHTML = paths;
    rig.appendChild(at(svg, -PW / 2, top, D / 2 - 1));
  })();

  // ---------- State ----------
  const VIEWS = { front: [-10, -24], side: [-8, -78], rear: [-10, 156] };
  let rx = -10, ry = -24, cur = null, exploded = false, interacted = false, visible = false, tween = 0;
  const render = () => { rig.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };

  function layout() {
    units.forEach(u => {
      const ey = exploded ? (u._mid - RU / 2) * 16 : 0, pz = u.dataset.k === cur ? (u._rear ? -80 : 80) : 0;
      u.style.transform = `translate3d(0px,${u._y + ey}px,${u._z + pz}px)`;
    });
  }

  function turnTo(tx, ty) {
    cancelAnimationFrame(tween);
    const d = ((ty - ry) % 360 + 540) % 360 - 180, sx = rx, sy = ry, ey = ry + d, t0 = performance.now(), dur = 900;
    if (reduce) { rx = tx; ry = ey; render(); return; }
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      rx = sx + (tx - sx) * e; ry = sy + (ey - sy) * e; render();
      if (p < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  const viewBtns = $$('.hl-ctrl button[data-view]');
  function pressView(name) { viewBtns.forEach(b => { if (b.dataset.view !== 'explode') b.setAttribute('aria-pressed', String(b.dataset.view === name)); }); }

  const infos = $$('.hl-info[data-k]');
  function select(k) {
    cur = k && k !== cur ? k : null;
    units.forEach(u => u.classList.toggle('sel', u.dataset.k === cur));
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === cur)));
    infos.forEach(i => i.classList.toggle('on', i.dataset.k === (cur || 'rack')));
    stage.classList.toggle('pulled', !!cur);
    dimUpdate();
    layout();
    // Swing round so the side the unit slides out of is in view.
    if (cur) {
      const facing = Math.cos(ry * Math.PI / 180), rear = byK(cur)._rear;
      if (rear && facing > -.25) { turnTo(...VIEWS.rear); pressView('rear'); }
      else if (!rear && facing < .25) { turnTo(...VIEWS.front); pressView('front'); }
    }
  }
  function dimUpdate() { stage.classList.toggle('dim', !!cur); }
  function hover(k) {
    units.forEach(u => u.classList.toggle('hov', u.dataset.k === k));
    btns.forEach(b => b.classList.toggle('hov', b.dataset.k === k));
  }
  const stopIdle = () => { interacted = true; };

  // ---------- Input ----------
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    stopIdle(); cancelAnimationFrame(tween);
    const u = e.target.closest('.unit');
    drag = { x: e.clientX, y: e.clientY, rx, ry, id: e.pointerId, moved: false, k: u && u.dataset.k };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) {
      const u = e.target.closest('.unit'); hover(u ? u.dataset.k : null); return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true; stage.classList.add('drag'); pressView(null);
      try { stage.setPointerCapture(drag.id); } catch (err) {}
    }
    ry = drag.ry + dx * .45;
    rx = Math.max(-40, Math.min(25, drag.rx - dy * .3));
    render();
  });
  const end = e => {
    if (!drag) return;
    if (!drag.moved && drag.k && e.type === 'pointerup') select(drag.k);
    drag = null; stage.classList.remove('drag');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerleave', () => { if (!drag) hover(null); });

  btns.forEach(b => {
    b.addEventListener('click', () => { stopIdle(); select(b.dataset.k); });
    b.addEventListener('mouseenter', () => hover(b.dataset.k));
    b.addEventListener('mouseleave', () => hover(null));
  });
  viewBtns.forEach(b => b.addEventListener('click', () => {
    stopIdle();
    if (b.dataset.view === 'explode') {
      exploded = !exploded; b.setAttribute('aria-pressed', String(exploded));
      stage.classList.toggle('explode', exploded); layout(); return;
    }
    pressView(b.dataset.view); turnTo(...VIEWS[b.dataset.view]);
  }));
  document.querySelector('.homelab').addEventListener('keydown', e => { if (e.key === 'Escape' && cur) select(null); });

  // ---------- Idle sway, only while on screen and untouched ----------
  new IntersectionObserver(es => es.forEach(en => {
    visible = en.isIntersecting; stage.classList.toggle('off', !visible);
    if (visible && !interacted && !reduce) requestAnimationFrame(sway);
  }), { rootMargin: '100px 0px' }).observe(stage);
  function sway(t) {
    if (!visible || interacted) return;
    ry = -24 + Math.sin(t / 1700) * 12; rx = -10 + Math.sin(t / 2600) * 2.5; render();
    requestAnimationFrame(sway);
  }

  render(); layout();
})();
