/*
 * PowerShell Toolkit UI. Renders the catalogue, the workbench form and the live code view.
 * Makes no network requests: generation, copy, download and zip all happen in the browser.
 */
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  const T = window.PSToolkit;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const catName = id => (T.categories.find(c => c.id === id) || {}).name || '';
  const icon = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  let current = null, raw = {}, result = null, activeFile = 0;
  // Set when a shared link changed settings; shown until the reader picks another script.
  let sharedChanges = null;

  /* ------------------------------------------------------------ */
  /* Problem rail: every script, listed by the problem it solves   */
  /* ------------------------------------------------------------ */
  const railEl = $('#rail');
  railEl.innerHTML = T.categories.map(c => `
    <div class="rail-grp">
      <p class="rail-cat">${esc(c.name)}</p>
      ${T.scripts.filter(s => s.category === c.id).map(s => `
        <button type="button" class="rail-item" data-go="${s.id}">
          <span class="ri-p">${esc(s.problem)}</span>
          <span class="ri-t">${icon('i-term')}${esc(s.title)}</span>
        </button>`).join('')}
    </div>`).join('');
  railEl.addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    select(b.dataset.go, {}, true);
  });

  /* ------------------------------------------------------------ */
  /* Workbench                                                     */
  /* ------------------------------------------------------------ */
  const info = $('#info'), form = $('#form');
  const tabsEl = $('#tabs'), codeEl = $('#code'), notesEl = $('#notes');

  function select(id, values, fromRail) {
    if (fromRail) sharedChanges = null;
    current = T.scripts.find(s => s.id === id) || T.scripts[0];
    raw = Object.assign({}, values || {});
    activeFile = 0;
    $$('.rail-item').forEach(b => b.toggleAttribute('aria-current', b.dataset.go === current.id));
    renderInfo();
    renderForm();
    regenerate();
    codeEl.scrollTop = 0;
    // Bring the brief into view if the reader has scrolled past it (or on narrow screens, where the rail sits on top).
    if (fromRail && (info.getBoundingClientRect().top < 60 || innerWidth < 1200)) info.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function renderInfo() {
    const s = current;
    info.innerHTML = `
      <span class="lbl">The problem</span>
      <h2 class="prob">${esc(s.problem)}</h2>
      <p class="story">${esc(s.story)}</p>
      <div class="fix">
        <span class="lbl">The fix · ${esc(catName(s.category))}</span>
        <h3>${esc(s.title)}</h3>
        <p class="pitch">${esc(s.pitch)}</p>
        <ul class="hl-list">${s.highlights.map(h => `<li>${icon('i-check')}<span>${esc(h)}</span></li>`).join('')}</ul>
        <div class="meta"><span><b>Runs as</b> ${esc(s.runs)}</span>${s.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>
        ${s.credit ? `<p class="credit">${esc(s.credit)}</p>` : ''}
      </div>
      <p class="next">${icon('i-arrow')}Set your values below. The script on the right updates as you type.</p>`;
  }

  function fieldHtml(f, v) {
    const id = `f-${f.id}`;
    const help = f.help ? `<small id="${id}-h">${esc(f.help)}</small>` : '';
    const desc = f.help ? ` aria-describedby="${id}-h ${id}-e"` : ` aria-describedby="${id}-e"`;
    const err = `<em class="err" id="${id}-e" data-err="${f.id}"></em>`;
    if (f.type === 'checkbox') {
      return `<div class="field ckf" data-wrap="${f.id}"><label class="ck${f.danger ? ' danger' : ''}"><input type="checkbox" id="${id}" data-f="${f.id}"${v ? ' checked' : ''}${desc}><span class="box"></span><span>${esc(f.label)}${f.danger ? '<span class="dz">caution</span>' : ''}</span></label>${help}${err}</div>`;
    }
    let control;
    if (f.type === 'select') control = `<select id="${id}" data-f="${f.id}"${desc}>${f.options.map(o => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    else if (f.type === 'number') control = `<input type="number" id="${id}" data-f="${f.id}" value="${esc(v)}" min="${f.min}" max="${f.max}" step="1" inputmode="numeric"${desc}>`;
    else if (f.type === 'textarea') control = `<textarea id="${id}" data-f="${f.id}" rows="4" spellcheck="true"${desc}>${esc(v)}</textarea>`;
    else if (f.type === 'code') control = `<textarea id="${id}" class="mono" data-f="${f.id}" rows="8" spellcheck="false" autocapitalize="off"${desc}>${esc(v)}</textarea>`;
    else control = `<input type="text" id="${id}" data-f="${f.id}" value="${esc(v)}" spellcheck="false" autocapitalize="off"${desc}>`;
    return `<div class="field" data-wrap="${f.id}"><label for="${id}"><span>${esc(f.label)}</span></label>${control}${help}${err}</div>`;
  }

  function renderForm() {
    const cfg = T.normalize(current, raw).cfg;
    const groups = [];
    current.fields.forEach(f => {
      let g = groups.find(x => x.name === f.group);
      if (!g) groups.push(g = { name: f.group, fields: [] });
      g.fields.push(f);
    });
    form.innerHTML = groups.map(g => `<fieldset><legend>${esc(g.name)}</legend>${g.fields.map(f => fieldHtml(f, cfg[f.id])).join('')}</fieldset>`).join('');
  }

  const onField = e => {
    const el = e.target.closest('[data-f]'); if (!el) return;
    raw[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    regenerate();
  };
  form.addEventListener('input', onField);
  form.addEventListener('change', onField);
  form.addEventListener('submit', e => e.preventDefault());

  function regenerate() {
    result = T.run(current, raw);
    current.fields.forEach(f => {
      const w = form.querySelector(`[data-wrap="${f.id}"]`);
      if (w) w.hidden = f.showIf ? !f.showIf(result.cfg) : false;
    });
    $$('[data-err]', form).forEach(e => {
      const m = result.errors[e.dataset.err] || '';
      e.textContent = m;
      e.closest('.field').classList.toggle('bad', !!m && !/^Trimmed/.test(m));
    });
    if (activeFile >= result.files.length) activeFile = 0;
    renderNotes();
    renderFiles();
  }

  function renderNotes() {
    const n = [];
    if (sharedChanges) n.push(`<div class="note err">${icon('i-warn')}<span>This script was opened from a shared link that changed ${sharedChanges.length === 1 ? 'one setting' : sharedChanges.length + ' settings'}: ${esc(sharedChanges.join(', '))}. Check ${sharedChanges.length === 1 ? 'it' : 'them'} before you deploy anything.</span></div>`);
    if (result.error) n.push(`<div class="note err">${icon('i-warn')}<span>${esc(result.error)}</span></div>`);
    result.notes.forEach(t => n.push(`<div class="note">${icon('i-warn')}<span>${esc(t)}</span></div>`));
    notesEl.innerHTML = n.join('');
  }

  function renderFiles() {
    const files = result.files;
    tabsEl.innerHTML = files.map((f, i) =>
      `<button type="button" class="tab" role="tab" id="tab-${i}" aria-selected="${i === activeFile}" aria-controls="code" tabindex="${i === activeFile ? 0 : -1}" data-i="${i}">${esc(f.name)}</button>`).join('');
    ['copy', 'download', 'zip', 'share'].forEach(id => { $('#' + id).disabled = !files.length && id !== 'share'; });
    $('#zip').hidden = files.length < 2;
    $('#download').classList.toggle('primary', files.length > 0);
    const gutter = $('.gutter', codeEl), code = $('code', codeEl);
    if (!files.length) {
      codeEl.classList.add('empty'); gutter.textContent = ''; code.textContent = 'Nothing to show yet. Check the notes above.';
      return;
    }
    codeEl.classList.remove('empty');
    const src = files[activeFile].code;
    code.innerHTML = highlight(src);
    const lines = src.split('\n').length;
    gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    codeEl.setAttribute('aria-labelledby', `tab-${activeFile}`);
  }

  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    activeFile = +b.dataset.i; renderFiles(); codeEl.scrollTop = 0;
    $(`#tab-${activeFile}`).focus();
  });
  tabsEl.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = result.files.length; if (!n) return;
    activeFile = (activeFile + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    renderFiles(); $(`#tab-${activeFile}`).focus();
  });

  /* ------------------------------------------------------------ */
  /* PowerShell syntax highlighting (small, purpose-built)        */
  /* ------------------------------------------------------------ */
  const KW = new Set('if else elseif foreach for while do until switch function param return try catch finally exit break continue in throw trap begin process end filter'.split(' '));
  const RX = {
    variable: /\$(\{[^}\n]*\}|[A-Za-z_][\w]*(:[A-Za-z_][\w]*)?|[?^$_])/y,
    word: /[A-Za-z_][\w]*(-[A-Za-z][\w]*)*/y,
    op: /-[A-Za-z]+/y,
    num: /\d+(\.\d+)?(GB|MB|KB)?/y,
    type: /\[[A-Za-z][\w.]*(\[\])?\]/y
  };
  const at = (re, s, i) => { re.lastIndex = i; const m = re.exec(s); return m ? m[0] : null; };

  function highlight(src) {
    let out = '', i = 0;
    const n = src.length;
    const push = (cls, t) => { out += cls ? `<span class="t-${cls}">${esc(t)}</span>` : esc(t); };
    while (i < n) {
      const c = src[i], two = src.substr(i, 2), prev = src[i - 1] || '\n';
      if (two === '<#') { const j = src.indexOf('#>', i + 2), e = j < 0 ? n : j + 2; push('c', src.slice(i, e)); i = e; continue; }
      if (c === '#') { let e = src.indexOf('\n', i); if (e < 0) e = n; push('c', src.slice(i, e)); i = e; continue; }
      if (two === "@'" || two === '@"') {
        const close = '\n' + two[1] + '@', j = src.indexOf(close, i), e = j < 0 ? n : j + close.length;
        const body = src.slice(i + 3, j < 0 ? n : j);
        const isPayload = /\$Payload\s*=\s*$/.test(src.slice(Math.max(0, i - 20), i));
        if (isPayload) { push('s', two + '\n'); out += highlight(body); push('s', '\n' + two[1] + '@'); }
        else push('h', src.slice(i, e));
        i = e; continue;
      }
      if (c === "'") {
        let j = i + 1;
        while (j < n) { if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } break; } j++; }
        push('s', src.slice(i, j + 1)); i = j + 1; continue;
      }
      if (c === '"') {
        let j = i + 1;
        while (j < n && src[j] !== '"') { if (src[j] === '`') j++; j++; }
        push('s', src.slice(i, j + 1)); i = j + 1; continue;
      }
      if (c === '$') { const m = at(RX.variable, src, i); if (m) { push('v', m); i += m.length; continue; } }
      if (c === '[') { const m = at(RX.type, src, i); if (m) { push('t', m); i += m.length; continue; } }
      if (c === '-' && /[\s(,|]/.test(prev)) { const m = at(RX.op, src, i); if (m) { push('o', m); i += m.length; continue; } }
      if (/[A-Za-z_]/.test(c) && !/[\w$-]/.test(prev)) {
        const w = at(RX.word, src, i);
        if (KW.has(w.toLowerCase())) push('k', w);
        else if (/^[A-Z][a-z]+-[A-Za-z]/.test(w)) push('f', w);
        else if (/\.exe$/i.test(src.substr(i, w.length + 4))) { push('x', src.substr(i, w.length + 4)); i += 4; }
        else push('', w);
        i += w.length; continue;
      }
      if (/\d/.test(c) && !/[\w.]/.test(prev)) { const m = at(RX.num, src, i); push('n', m); i += m.length; continue; }
      push('', c); i++;
    }
    return out;
  }

  /* ------------------------------------------------------------ */
  /* Copy, download, zip, share                                   */
  /* ------------------------------------------------------------ */
  const toastEl = $('#toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2200);
  }
  function flash(btn, label) {
    const span = $('span', btn), was = span.textContent;
    btn.classList.add('done'); span.textContent = label;
    setTimeout(() => { btn.classList.remove('done'); span.textContent = was; }, 1600);
  }
  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fall through */ }
    const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    t.remove(); return ok;
  }
  // Windows-friendly: CRLF line endings and a UTF-8 BOM so Windows PowerShell 5.1 reads non-ASCII text correctly.
  const toWindows = code => '﻿' + code.replace(/\r?\n/g, '\r\n');
  function save(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  $('#copy').addEventListener('click', async e => {
    const f = result.files[activeFile]; if (!f) return;
    const btn = e.currentTarget, ok = await copyText(f.code);
    if (ok) { flash(btn, 'Copied'); toast(`${f.name} copied`); } else toast('Copy failed. Select the code and copy it manually.');
  });
  $('#download').addEventListener('click', () => {
    const f = result.files[activeFile]; if (!f) return;
    save(new Blob([toWindows(f.code)], { type: 'text/plain;charset=utf-8' }), f.name);
    toast(`Downloaded ${f.name}`);
  });
  $('#zip').addEventListener('click', () => {
    if (!result.files.length) return;
    const enc = new TextEncoder();
    const entries = result.files.map(f => ({ name: f.name, bytes: enc.encode(toWindows(f.code)) }));
    entries.push({ name: 'README.txt', bytes: enc.encode(readme().replace(/\n/g, '\r\n')) });
    save(makeZip(entries), `${current.id}.zip`);
    toast(`Downloaded ${current.id}.zip`);
  });
  $('#share').addEventListener('click', async e => {
    const btn = e.currentTarget, ok = await copyText(shareUrl());
    const codeLeftOut = current.fields.some(f => f.type === 'code' && result.cfg[f.id] !== f.default);
    if (ok) { flash(btn, 'Link copied'); toast(codeLeftOut ? 'Share link copied. It includes your settings, except your own code, which links never carry.' : 'Share link copied. It includes your settings.'); } else toast('Could not copy the link.');
  });

  function shareUrl() {
    const p = new URLSearchParams({ script: current.id });
    const cfg = result.cfg;
    current.fields.forEach(f => {
      if (f.type === 'code' || cfg[f.id] === f.default) return;
      p.set(f.id, f.type === 'checkbox' ? (cfg[f.id] ? '1' : '0') : String(cfg[f.id]));
    });
    return `${location.origin === 'null' ? '' : location.origin}${location.pathname}?${p}#workbench`;
  }
  function readme() {
    return [
      `${current.title}`,
      `Generated ${new Date().toISOString().slice(0, 10)} with the PowerShell Toolkit by Carlo Cunanan.`,
      '', 'Files:', ...result.files.map(f => `  - ${f.name}`),
      '', 'Each script has a comment header saying how to run and deploy it.',
      'These scripts contain no credentials. Review them and test on a pilot device before deploying widely.',
      '', 'Recreate or tweak these settings:', shareUrl(), ''
    ].join('\n');
  }

  /* Minimal ZIP writer (stored, no compression). Enough for a handful of text files with no dependencies. */
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder(), d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = []; let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.bytes, crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(lh, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch, name);
      offset += 30 + name.length + data.length;
    }
    const size = central.reduce((a, b) => a + b.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }

  /* ------------------------------------------------------------ */
  /* Page chrome                                                   */
  /* ------------------------------------------------------------ */
  const nav = $('.nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 20), { passive: true });
  $('#yr').textContent = new Date().getFullYear();

  /* ------------------------------------------------------------ */
  /* Boot: a shared link (?script=...&field=value) opens tailored */
  /* ------------------------------------------------------------ */
  const q = new URLSearchParams(location.search);
  const shared = T.scripts.find(s => s.id === q.get('script'));
  const values = {};
  // Code fields are never taken from a link, so nobody can hand out a "toolkit" script with their own code in it.
  if (shared) shared.fields.forEach(f => { if (f.type !== 'code' && q.has(f.id)) values[f.id] = q.get(f.id); });
  if (shared) {
    const cfg = T.normalize(shared, values).cfg;
    const changed = shared.fields.filter(f => f.id in values && cfg[f.id] !== f.default).map(f => f.label);
    if (changed.length) sharedChanges = changed;
  }
  select(shared ? shared.id : T.scripts[0].id, values, false);
  if (shared) requestAnimationFrame(() => $('#workbench').scrollIntoView());
})();
