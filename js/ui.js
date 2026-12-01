/* Shared UI helpers: formatting, icons, crest, sheet, toast. No screen logic here. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui = {};

  /* Escape every value typed by a person or loaded from data before it becomes markup */
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = U.esc;

  /* Money in Indian style */
  U.paise = (n) => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const UNIT = { en: [' lakh', ' crore'], kn: [' ಲಕ್ಷ', ' ಕೋಟಿ'], hi: [' लाख', ' करोड़'] };
  U.lakh = n => {
    const a = Math.abs(n), w = UNIT[MS.lang] || UNIT.en;
    if (a >= 1e7) return '₹' + (n / 1e7).toFixed(2) + w[1];
    if (a >= 1e5) return '₹' + (n / 1e5).toFixed(2) + w[0];
    return U.inr(n);
  };
  U.date = (iso, opt) => { const d = new Date(iso.length === 10 ? iso + 'T12:00' : iso); return d.toLocaleDateString(MS.locale(), opt || { day: 'numeric', month: 'short', year: 'numeric' }); };
  U.time = iso => new Date(iso).toLocaleTimeString(MS.locale(), { hour: 'numeric', minute: '2-digit' });
  U.dateTime = iso => U.date(iso) + ', ' + U.time(iso);
  U.monthName = m => new Date(m + '-15T12:00').toLocaleDateString(MS.locale(), { month: 'long' });
  U.monthShort = m => new Date(m + '-15T12:00').toLocaleDateString(MS.locale(), { month: 'short' });
  U.cat = c => { const r = MS.CATS[c] || [c]; const i = Math.max(0, MS.LANGS.findIndex(l => l.id === MS.lang)); return r[i] || r[0]; };
  U.initials = n => n.split(/[\s,.]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  /* Icons: one stroke family, 24px grid */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    money: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 10h5.5M8 12.5h5.5M10 10c2.5 0 2.5 5 0 5l3 3"/>',
    vote: '<path d="M4 13h16v8H4z"/><path d="M8 13V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v8"/><path d="m10 8.5 1.5 1.5L14.5 7"/>',
    meet: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    log: '<path d="M4 5h16M4 10h16M4 15h10M4 20h7"/><circle cx="18" cy="18" r="3"/><path d="M18 16.8V18l.9.6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    megaphone: '<path d="M3 10v4h3l7 4V6L6 10z"/><path d="M16 9a3 3 0 0 1 0 6M18.5 6.5a7 7 0 0 1 0 11"/>',
    today: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="M15 6 9 12l6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    send: '<path d="M4 12 20 4l-6 16-2.5-6.5z"/><path d="M11.5 13.5 20 4"/>',
    building: '<path d="M4 21V5l8-3v19M12 8h8v13"/><path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    play: '<path d="M7 5v14l11-7z"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    volume: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'
  };
  U.icon = (n, cls) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + (P[n] || '') + '</svg>';

  /* Society crest: gold double ring with the society's initials. One per society. */
  U.crest = (soc, size, tone) => {
    const s = size || 48, ini = esc((soc && soc.initials) || 'MS');
    const ring = tone === 'light' ? 'var(--gold-600)' : 'var(--gold-400)';
    const fill = tone === 'light' ? 'var(--plum-800)' : 'var(--plum-900)';
    const ink = 'var(--gold-200)';
    return '<svg class="crest" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" role="img" aria-label="' + esc(soc ? soc.name : 'MySociety') + ' crest">' +
      '<circle cx="32" cy="32" r="31" fill="' + fill + '"/>' +
      '<circle cx="32" cy="32" r="28.5" fill="none" stroke="' + ring + '" stroke-width="1.6"/>' +
      '<circle cx="32" cy="32" r="24.5" fill="none" stroke="' + ring + '" stroke-width=".7" stroke-dasharray="1.2 2.2"/>' +
      '<text x="32" y="39.5" text-anchor="middle" font-size="' + (ini.length > 2 ? 15 : 20) + '" fill="' + ink + '" letter-spacing="1">' + ini + '</text></svg>';
  };
  U.seal = () => '<svg class="seal" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40" fill="var(--ok-bg)"/><circle cx="42" cy="42" r="34" fill="none" stroke="var(--ok)" stroke-width="1.5" stroke-dasharray="2 3"/><path d="m28 43 9 9 19-20" fill="none" stroke="var(--ok)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  U.chip = (status) => {
    const map = { approved: ['ok', 'st.approved'], hold: ['warn', 'st.hold'], pending: ['', 'st.pending'], open: ['brand', 'st.open'], closed: ['', 'st.closed'], upcoming: ['brand', 'st.upcoming'], done: ['', 'st.done'] };
    const m = map[status] || ['', status];
    return '<span class="chip ' + m[0] + '">' + esc(MS.t(m[1])) + '</span>';
  };
  U.meter = (pct, cls, mark) => '<div class="meter"><i class="' + (cls || '') + '" data-w="' + Math.max(0, Math.min(100, pct)).toFixed(2) + '"></i>' + (mark != null ? '<span class="mark" style="left:' + mark.toFixed(2) + '%"></span>' : '') + '</div>';
  U.empty = (icon, title, text, action) => '<div class="empty">' + U.icon(icon) + '<b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  U.note = (text, kind, icon) => '<div class="note ' + (kind || '') + '">' + U.icon(icon || 'info') + '<div>' + text + '</div></div>';
  U.back = (href, label) => '<a class="back" href="#' + href + '">' + U.icon('back') + esc(label || MS.t('c.back')) + '</a>';
  U.head = (title, sub, right, back) => '<div class="head"><div>' + (back || '') + '<h1>' + esc(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (right || '') + '</div>';

  /* Bars and counters animate once the view is on screen */
  U.animate = (root) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.querySelectorAll('[data-w]').forEach(el => { el.style.width = el.dataset.w + '%'; });
      root.querySelectorAll('[data-h]').forEach(el => { el.style.height = el.dataset.h + '%'; });
    }));
    if (MS.media) MS.media.reveal(root);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelectorAll('[data-count]').forEach(el => {
      const end = +el.dataset.count, fmt = el.dataset.fmt === 'lakh' ? U.lakh : (n => Math.round(n).toLocaleString('en-IN'));
      if (reduce) { el.textContent = fmt(end); return; }
      const t0 = performance.now(), dur = 900;
      const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(end * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  };

  /* Sheet: bottom sheet on phones, side drawer on desktop */
  let lastFocus = null;
  U.sheet = (title, body, foot, onOpen) => {
    const root = document.getElementById('sheet-root');
    lastFocus = document.activeElement;
    root.innerHTML = '<div class="scrim" data-act="sheet-close"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
      '<div class="sheet-h"><h2 id="sheet-title">' + esc(title) + '</h2><button class="icon-btn" data-act="sheet-close" aria-label="' + esc(MS.t('c.close')) + '">' + U.icon('close') + '</button></div>' +
      '<div class="sheet-b">' + body + '</div>' + (foot ? '<div class="sheet-f">' + foot + '</div>' : '') + '</section>';
    requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('open'); const f = root.querySelector('.sheet-b input, .sheet-b textarea, .sheet-h .icon-btn'); if (f) f.focus({ preventScroll: true }); }));
    U.animate(root);
    if (onOpen) onOpen(root);
  };
  U.closeSheet = () => {
    const root = document.getElementById('sheet-root');
    if (!root.classList.contains('open')) return;
    root.classList.remove('open');
    setTimeout(() => { if (!root.classList.contains('open')) root.innerHTML = ''; }, 560);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  };

  U.toast = (msg, icon) => {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = U.icon(icon || 'check') + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3200);
  };

  /* Read a CSV file into rows of objects. Handles quoted fields. */
  U.parseCsv = (text) => {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  };
})();
