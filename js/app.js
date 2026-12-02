/* App shell: navigation by role, hash router, and all user actions. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, t = MS.t, esc = U.esc, I = U.icon, A = MS.act;
  const $ = (s, r) => (r || document).querySelector(s);

  /* ---------- navigation per role ---------- */
  const NAV = {
    owner: { tabs: ['home', 'money', 'proposals', 'meetings', 'more'], side: [['', ['home', 'money', 'proposals', 'meetings', 'documents', 'notices', 'assistant']], ['Your flat', ['statement', 'household', 'viewed', 'requests']], ['Societies', ['society', 'neighbourhood', 'societies']]] },
    tenant: { tabs: ['home', 'events', 'assistant', 'more'], side: [['', ['home', 'events', 'assistant']]] },
    treasurer: { tabs: ['bills', 'decisions', 'money', 'society', 'more'], side: [['', ['bills', 'today', 'decisions', 'money', 'documents', 'assistant']], ['Society', ['society', 'proposals', 'meetings', 'notices']]] },
    secretary: { tabs: ['today', 'owners', 'documents', 'notices', 'more'], side: [['', ['today', 'owners', 'documents', 'notices', 'meetings', 'assistant']], ['Society', ['society', 'neighbourhood', 'upload', 'import', 'money', 'proposals']]] },
    chair: { tabs: ['today', 'proposals', 'meetings', 'money', 'more'], side: [['', ['today', 'proposals', 'meetings', 'money', 'bills', 'decisions', 'assistant']], ['Society', ['society', 'neighbourhood', 'documents', 'notices', 'owners']]] },
    office: { tabs: ['today', 'upload', 'documents', 'more'], side: [['', ['today', 'upload', 'bills', 'documents', 'notices', 'assistant']]] },
    team: { tabs: ['platform', 'more'], side: [['', ['platform']]] }
  };
  const LABEL = {
    home: ['nav.home', 'home'], money: ['nav.money', 'money'], proposals: ['nav.proposals', 'vote'], meetings: ['nav.meetings', 'meet'], more: ['nav.more', 'more'],
    documents: ['nav.documents', 'doc'], notices: ['nav.notices', 'megaphone'], assistant: ['nav.assistant', 'chat'], statement: ['nav.statement', 'bill'],
    household: ['nav.household', 'users'], viewed: ['nav.viewed', 'eye'], requests: ['nav.requests', 'chat'], societies: ['nav.societies', 'swap'], events: ['nav.events', 'meet'], neighbourhood: ['nav.near', 'pin'],
    today: ['Today', 'today'], society: ['Society', 'building'], bills: ['Bill queue', 'bill'], decisions: ['Decisions', 'log'], owners: ['Approvals', 'users'], upload: ['Upload', 'upload'], import: ['Member list', 'file'], platform: ['Societies', 'building']
  };
  const label = k => { const l = LABEL[k][0]; return MS.STR[l] ? t(l) : l; };
  MS.NAV = NAV; MS.NAV_LABEL = LABEL; MS.navLabel = k => LABEL[k] ? label(k) : k;   // the assistant uses these to give directions; online mode adds screens
  const online = () => !!(MS.backend && MS.backend.online);
  const badge = k => {
    const soc = S.soc(), r = MS.session.role;
    if (k === 'bills' && ['treasurer', 'chair'].includes(r)) return S.queue(soc).filter(b => b.flag).length;
    if (k === 'owners') return S.ownerQueue(soc).length;
    if (k === 'proposals' && r === 'owner' && S.myFlat(soc)) return S.proposals(soc).filter(p => p.status === 'open' && !p.myVote).length;
    if (k === 'platform') return MS.db.societies.filter(s => s.status === 'pending').length;
    return 0;
  };
  MS.homeRoute = () => ({ owner: 'home', tenant: 'home', team: 'platform', treasurer: 'bills' }[MS.session.role] || 'today');

  /* ---------- shell ---------- */
  function shell() {
    const soc = S.soc(), r = MS.session.role, nav = NAV[r] || NAV.owner;
    const b = k => { const n = badge(k); return n ? '<span class="badge">' + n + '</span>' : ''; };
    document.getElementById('app').innerHTML =
      '<aside class="side" aria-label="Main"><button class="side-soc" data-act="soc-sheet">' + U.crest(soc, 48) + '<span><b>' + esc(soc.name) + '</b><small>' + esc(soc.city) + '. Switch society</small></span></button>' +
      '<nav>' + nav.side.map(g => (g[0] ? '<div class="side-group">' + esc(g[0]) + '</div>' : '') + g[1].map(k => '<a href="#' + k + '" data-nav="' + k + '">' + I(LABEL[k][1]) + '<span>' + esc(label(k)) + '</span>' + b(k) + '</a>').join('')).join('') + '</nav>' +
      '<div class="side-foot"><a href="#more" data-nav="more">' + I('more') + '<span>' + esc(t('nav.more')) + '</span></a><button class="btn btn-ghost" style="color:var(--side-ink);border-color:var(--rule-2);min-height:40px" data-act="tour">' + I('route') + 'Demo tour</button>' +
      '<div class="side-user"><span class="ava">' + esc(U.initials(S.person(soc, r))) + '</span><span><b style="font-weight:500">' + esc(S.person(soc, r)) + '</b><small>' + esc(MS.ROLES[r].label) + '</small></span></div></div></aside>' +
      '<div class="main-col"><header class="top" id="top"><div class="top-main"><button class="top-soc eyebrow" data-act="soc-sheet" aria-label="Switch society">' + I('shield') + esc(soc.name) + '</button>' +
      '<div class="top-row"><div class="top-title" id="top-title"></div>' + (r === 'owner' ? '' : '<span class="pill-role">' + esc(MS.ROLES[r].label) + '</span>') + '</div>' +
      '<div class="top-meta">' + I('today') + '<span>' + fyLabel() + '</span></div></div>' +
      '<button class="ask-bar" id="askbar" data-act="go-ask">' + I('search') + '<span>' + esc(t('ask.ph')) + '</span></button>' +
      '<div class="top-acts">' + (['owner', 'tenant'].includes(r) ? '<a class="sos-btn" href="#neighbourhood" aria-label="' + esc(t('home.sos')) + '">SOS</a>' : '') + '<button class="icon-btn" data-act="lang-sheet" aria-label="' + esc(t('more.lang')) + '">' + I('globe') + '</button>' +
      '<button class="icon-btn" data-act="theme-toggle" aria-label="' + (isDark() ? 'Switch to light mode' : 'Switch to dark mode') + '">' + I(isDark() ? 'sun' : 'moon') + '</button>' +
      '<button class="icon-btn bell" data-act="notes" aria-label="Notifications">' + I('bell') + (notes().length ? '<span class="dot">' + Math.min(9, notes().length) + '</span>' : '') + '</button>' +
      '<button class="me" data-act="go-more" aria-label="Profile and settings">' + I('users').replace('<svg', '<svg width="20" height="20"') + '</button></div></header>' +
      '<main id="view" tabindex="-1"></main></div>' +
      '<nav class="tabs" aria-label="Sections">' + nav.tabs.map(k => '<a href="#' + k + '" data-nav="' + k + '">' + I(LABEL[k][1]) + '<span>' + esc(label(k)) + '</span>' + b(k) + '</a>').join('') + '</nav>' +
      '';
  }

  /* Is the app showing its dark look right now? */
  function isDark() {
    const l = MS.session.look, root = document.documentElement;
    if (l !== 'system') return l === 'dark';
    return root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }

  /* Financial year label for the header, April to March */
  function fyLabel() {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1, start = m >= 4 ? y : y - 1;
    const q = m >= 4 && m <= 6 ? ['Q1', 'Apr–Jun'] : m >= 7 && m <= 9 ? ['Q2', 'Jul–Sep'] : m >= 10 ? ['Q3', 'Oct–Dec'] : ['Q4', 'Jan–Mar'];
    return 'FY ' + start + '-' + String(start + 1).slice(2) + ', ' + q[0] + '<span class="fy-q"> (' + q[1] + ')</span>';
  }
  /* Notifications, worked out from the records for each role */
  function notes() {
    const soc = S.soc(), r = MS.session.role, out = online() ? MS.backend.notes() : [];
    const days = d => Math.max(0, Math.round((new Date(d) - new Date()) / 864e5));
    if (r === 'owner' && S.myFlat(soc)) {
      S.proposals(soc).filter(p => p.status === 'open' && !p.myVote).forEach(p => out.push({ icon: 'vote', title: 'Your vote is needed: ' + p.title, sub: 'Closes in ' + days(p.closes) + ' days', href: 'proposal-' + p.id }));
      S.bills(soc).filter(b => b.status === 'hold').forEach(b => out.push({ icon: 'pause', title: b.vendor + ' bill put on hold', sub: U.inr(b.amount) + '. See the treasurer’s reason', href: 'bill-' + b.id }));
      const nx = S.nextMeeting(soc); if (nx) out.push({ icon: 'meet', title: nx.title, sub: U.dateTime(nx.when), href: 'meeting-' + nx.id });
      S.notices(soc).slice(0, 1).forEach(n => out.push({ icon: 'megaphone', title: n.title, sub: 'Notice, ' + U.date(n.date), href: 'notice-' + n.id }));
    } else if (r === 'treasurer' || r === 'chair') {
      S.queue(soc).filter(b => b.flag).forEach(b => out.push({ icon: 'flag', title: b.vendor + ': ' + b.flag.title.toLowerCase(), sub: U.inr(b.amount) + ' waiting for a decision', href: 'bill-' + b.id, tone: 'bad' }));
      if (r === 'chair') S.proposals(soc).filter(p => p.status === 'open').forEach(p => { const st = S.pollStats(p, soc); out.push({ icon: 'vote', title: p.title, sub: st.voted + ' of ' + st.total + ' flats voted', href: 'proposal-' + p.id }); });
    } else if (r === 'secretary') {
      S.ownerQueue(soc).forEach(q => out.push({ icon: 'users', title: q.name + ' wants access to flat ' + q.flat, sub: S.registerMatch(q).ok ? 'Matches the register' : 'Does not match the register', href: 'owners', tone: S.registerMatch(q).ok ? '' : 'bad' }));
      S.licences(soc).filter(l => l.days < 60).forEach(l => out.push({ icon: 'doc', title: l.doc.title + ' expires soon', sub: 'In ' + l.days + ' days', href: 'doc-' + l.doc.id }));
    } else if (r === 'office') {
      S.queue(soc).slice(0, 3).forEach(b => out.push({ icon: 'bill', title: b.vendor + ' is with the treasurer', sub: U.inr(b.amount), href: 'bill-' + b.id }));
    } else if (r === 'tenant') {
      S.notices(soc).slice(0, 2).forEach(n => out.push({ icon: 'megaphone', title: n.title, sub: U.date(n.date), href: 'notice-' + n.id }));
    } else if (r === 'team') {
      MS.db.societies.filter(s => s.status === 'pending').forEach(s => out.push({ icon: 'building', title: s.name + ' is waiting for checks', sub: s.city, href: 'platform' }));
    }
    return out;
  }

  /* ---------- router ---------- */
  function resolve(hash) {
    if (MS.routes[hash]) return { r: MS.routes[hash], name: hash, param: null };
    const k = Object.keys(MS.routes).filter(x => x.endsWith('-') && hash.startsWith(x)).sort((a, b) => b.length - a.length)[0];
    return k ? { r: MS.routes[k], name: k, param: hash.slice(k.length) } : null;
  }
  let lastHash = null;
  function render(opts) {
    applyPrefs();
    const app = document.getElementById('app');
    if (!MS.session.signedIn) { app.removeAttribute('data-band'); app.innerHTML = MS.renderSignin(); document.title = 'MySociety'; afterPaint(app); return; }
    let hash = location.hash.slice(1);
    let res = resolve(hash);
    if (!res) { hash = MS.homeRoute(); res = resolve(hash); }
    const open = ['home', 'societies', 'join', 'register', 'more', 'statement'];
    if (MS.session.role === 'owner' && !S.myFlat() && !open.includes(res.name)) { hash = 'home'; res = resolve('home'); }
    if (!document.getElementById('view') || (opts && opts.shell)) shell();
    const view = document.getElementById('view');
    let html;
    try { html = res.r.render(res.param); } catch (e) { console.error(e); html = '<div class="page">' + U.note('Something went wrong showing this screen: ' + esc(e.message), 'bad') + '</div>'; }
    view.innerHTML = html;
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    app.setAttribute('data-band', res.r.band && (MS.session.role === 'owner') && S.myFlat() ? '1' : '0');
    const title = res.r.title ? res.r.title(res.param) : '';
    if (res.name !== 'assistant') MS.lastScreen = { name: res.name, param: res.param, title: res.r.band && MS.session.role === 'owner' ? t('nav.home') : title };   // what Ask is looking at
    $('#top-title').textContent = res.r.band && MS.session.role === 'owner' ? t('nav.home') : title;
    document.title = (title ? title + ' · ' : '') + 'MySociety';
    const navKey = res.name.replace(/-$/, '');
    const map = { bill: 'bills', proposal: 'proposals', 'proposal-new': 'proposals', meeting: 'meetings', live: 'meetings', console: 'meetings', doc: 'documents', notice: 'notices', 'notice-new': 'notices', society: 'society' };
    const cur = map[navKey] || navKey;
    document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', false) || (a.dataset.nav === cur && a.setAttribute('aria-current', 'page')));
    const ab = $('#askbar'); if (ab) ab.hidden = res.name === 'assistant' || MS.session.role === 'team';
    if (hash !== lastHash) { window.scrollTo(0, 0); if (lastHash !== null) view.focus({ preventScroll: true }); }
    lastHash = hash;
    afterPaint(view);
    if (res.name === 'assistant') window.scrollTo(0, document.documentElement.scrollHeight);
  }
  MS.render = render;
  function afterPaint(root) { U.animate(root); if (MS.wake) MS.wake.mountAll(root); }
  function go(h) { if (location.hash.slice(1) === h) render(); else location.hash = h; }
  MS.go = go;

  function applyPrefs() {
    const s = MS.session, root = document.documentElement;
    MS.lang = s.lang || 'en';
    root.lang = MS.lang;
    root.dataset.text = s.text;
    if (s.look === 'system') { root.removeAttribute('data-appearance'); root.style.colorScheme = ''; }
    else { root.dataset.appearance = s.look; root.style.colorScheme = s.look; }   // inline so the host theme can't override the choice
  }

  /* ---------- sheets used by several screens ---------- */
  function glanceSheet(k) {
    const soc = S.soc(), m = S.latestMonth(soc), mo = S.month(soc, m), mName = U.monthName(m);
    if (k === 'collected') {
      U.sheet(t('c.behind'), '<p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(mo.collected) + '</p><p class="muted" style="margin-bottom:16px">' + esc(t('home.collected')) + ', ' + esc(mName) + '</p>' +
        '<dl class="kv"><dt>Average flat</dt><dd>' + soc.avgSqft + ' sq ft × ₹' + soc.rate.toFixed(2) + ' = ' + U.inr(mo.perFlat) + ' a month</dd><dt>Billed</dt><dd>' + mo.flats + ' flats × ' + U.inr(mo.perFlat) + ' = ' + U.inr(mo.billed) + '</dd><dt>Received</dt><dd>' + mo.paid + ' flats × ' + U.inr(mo.perFlat) + ' = ' + U.inr(mo.collected) + '</dd><dt>Not yet received</dt><dd>' + (mo.flats - mo.paid) + ' flats, ' + U.inr(mo.billed - mo.collected) + '</dd>' + (mo.other ? '<dt>Other income</dt><dd>' + esc(mo.other.label) + ', ' + U.inr(mo.other.amount) + ' (not included above)</dd>' : '') + '</dl>' +
        '<div style="margin-top:20px">' + U.note('Collections come in through ' + esc(soc.otherApp !== 'None' ? soc.otherApp + ' and ' : '') + 'bank transfers. The accountant reconciles each one and issues a receipt.') + '</div>');
    } else if (k === 'other' && mo.other) {
      U.sheet(t('c.behind'), '<p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(mo.other.amount) + '</p><p class="muted" style="margin-bottom:16px">' + esc(mo.other.label) + ', ' + esc(mName) + '</p>' +
        '<dl class="kv"><dt>What it is</dt><dd>Income other than maintenance, paid into the society’s bank account.</dd><dt>Checked</dt><dd>Matched to the bank statement by the accountant, who issued a receipt.</dd><dt>Where it goes</dt><dd>Into the maintenance account, so it lowers what flats pay.</dd></dl>');
    } else if (k === 'bills') {
      U.sheet(t('c.behind'), '<p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(mo.total) + '</p><p class="muted" style="margin-bottom:12px">' + esc(t('home.spent')) + ', ' + esc(mName) + ': ' + mo.bills.length + ' bills</p><ul class="rows" style="margin:0 -24px">' +
        mo.bills.slice().sort((a, b) => b.amount - a.amount).map(b => '<li><a class="row" href="#bill-' + b.id + '" data-act="sheet-close-go"><div class="row-main"><b>' + esc(b.vendor) + '</b><small>' + esc(U.cat(b.cat)) + '</small></div><div class="row-end"><div class="num">' + U.inr(b.amount) + '</div>' + U.chip(b.status) + '</div></a></li>').join('') + '</ul>');
    } else {
      U.sheet(t('c.behind'), '<p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(mo.reserve) + '</p><p class="muted" style="margin-bottom:16px">' + esc(t('home.reserve')) + ', ' + esc(mName) + '</p>' +
        '<dl class="kv"><dt>What it is</dt><dd>A transfer from the maintenance account to the sinking fund. It is saved, not spent.</dd><dt>Reserves now</dt><dd>' + U.lakh(soc.reserves) + '</dd><dt>Used for</dt><dd>Major work approved by owners, such as lifts, painting and the Wing B CCTV if the vote passes.</dd></dl>' +
        '<p style="margin-top:20px"><a class="srcchip" href="#doc-d-audit" data-act="sheet-close-go">' + I('doc') + 'Audited accounts, 2025-26</a></p>');
    }
  }
  function catSheet(cat, m) {
    const soc = S.soc(), c = S.byCategory(soc, m).find(x => x.cat === cat); if (!c) return;
    U.sheet(U.cat(cat), '<p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(c.total) + '</p><p class="muted" style="margin-bottom:12px">' + esc(U.monthName(m)) + '. ' + c.bills.length + ' bill' + (c.bills.length > 1 ? 's' : '') + '. ₹' + (c.total / (soc.flats * soc.avgSqft)).toFixed(2) + ' of each sq ft.</p><ul class="rows" style="margin:0 -24px">' +
      c.bills.map(b => { const last = S.decisionsFor(b.id).slice(-1)[0]; return '<li><a class="row" href="#bill-' + b.id + '" data-act="sheet-close-go" style="align-items:flex-start"><div class="row-main"><b>' + esc(b.vendor) + '</b><small>Invoice ' + esc(b.inv) + ', ' + esc(U.date(b.date)) + '</small>' + (b.status === 'hold' && last ? '<small style="color:var(--warn)">' + esc(t('st.hold')) + ': “' + esc(last.note) + '”</small>' : '') + '</div><div class="row-end"><div class="num">' + U.inr(b.amount) + '</div>' + U.chip(b.status) + '</div></a></li>'; }).join('') + '</ul>');
  }
  function langSheet() {
    U.sheet(t('more.lang'), '<div class="rows" style="margin:-8px -24px">' + MS.LANGS.map(l => '<button class="row" data-act="lang" data-l="' + l.id + '"><div class="row-main"><b>' + esc(l.label) + '</b></div>' + (l.id === MS.lang ? I('check') : '') + '</button>').join('') + '</div><p class="faint" style="margin-top:20px">Committee screens are in English for now. Kannada and Hindi are drafts for review.</p>');
  }
  function socSheet() {
    const list = MS.session.role === 'owner' ? S.myMemberships().map(x => x.soc) : MS.db.societies.filter(s => s.status === 'verified');
    U.sheet('Switch society', '<ul class="rows soc-list" style="margin:-8px -24px">' + list.map(s => '<li><button class="row" data-act="soc-switch" data-id="' + s.id + '">' + U.cover(s, { cls: 'thumb' }) + '<div class="row-main"><b>' + esc(s.name) + '</b><small>' + esc(s.city) + '</small></div>' + (s.id === MS.session.soc ? I('check') : '') + '</button></li>').join('') + '</ul>',
      MS.session.role === 'owner' ? '<a class="btn btn-ghost" href="#join" data-act="sheet-close-go">' + I('plus') + esc(t('more.add')) + '</a><a class="btn btn-ghost" href="#register" data-act="sheet-close-go">' + I('building') + esc(t('more.register')) + '</a>' : '');
  }
  function reasonSheet(title, intro, btnLabel, btnCls, required, onOk) {
    U.sheet(title, '<form data-form="reason" class="stack"><p class="muted">' + intro + '</p><label class="field"><span>Reason' + (required ? '' : ' (optional)') + '</span><textarea class="textarea" id="reason-text" name="reason" maxlength="400"' + (required ? ' required minlength="8"' : '') + ' placeholder="' + (required ? 'Say what needs to change before this can go ahead.' : 'Anything worth recording') + '"></textarea></label><p class="err-msg" id="reason-err" hidden>Please write at least a few words.</p><button class="btn ' + btnCls + ' btn-block" type="submit">' + btnLabel + '</button></form>');
    MS.onReason = onOk;
  }

  /* ---------- assistant ---------- */
  function askAssistant(q) {
    q = q.trim(); if (!q) return;
    const key = MS.session.soc + ':' + MS.session.role, log = MS.chats[key] || (MS.chats[key] = []);
    log.push({ who: 'me', text: q }); log.push({ who: 'bot', typing: true });
    if (MS.refreshAsk && document.getElementById('ask-log')) MS.refreshAsk(); else render();
    setTimeout(() => {
      log.pop();
      let a = null;
      try { a = MS.answer(q); } catch (e) { console.error(e); }
      if (!a) a = { html: '<p>I couldn’t find this in ' + esc(S.soc().name) + '’s records. I won’t guess.</p><p style="margin-top:10px"><button class="btn btn-ghost" style="min-height:40px" data-act="request" data-title="' + esc(q) + '">' + I('send') + 'Send to the office</button></p><p class="how">The office answers requests and the answer is added to the record.</p>', sources: [] };
      log.push({ who: 'bot', html: a.html, sources: a.sources });
      if (MS.voice) MS.voice.onAnswer(a, MS.answerLang);
      if (MS.refreshAsk && document.getElementById('ask-log')) MS.refreshAsk();
      else if (location.hash.slice(1) === 'assistant') render();
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 650);
  }

  /* ---------- photos ---------- */
  const altFromName = n => n.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\b(img|dsc|pxl|photo)\s*\d+/gi, '').trim();
  function pickPhoto(el) {
    const f = el.files && el.files[0], target = el.dataset.target; if (!f) return;
    if (!/^image\//.test(f.type)) {
      if (target === 'draft:bill') { const n = document.getElementById('up-name'); if (n) n.textContent = f.name + '. PDF previews are not shown in the demo.'; }
      else U.toast('Choose a photo: JPEG, PNG or WebP.', 'info');
      el.value = ''; return;
    }
    const box = el.closest('.pick, .file-drop'); if (box) box.classList.add('busy');
    MS.media.put(f).then(ref => {
      if (box) box.classList.remove('busy'); el.value = '';
      photoMeta(target, Object.assign({ alt: altFromName(f.name) }, ref));
    }).catch(err => { if (box) box.classList.remove('busy'); el.value = ''; U.toast(err.message || 'That photo could not be read.', 'info'); });
  }
  function photoMeta(target, ref) {
    const caption = /^(prop|soc|draft:proposal|reg)/.test(target);
    U.sheet('Describe this photo', '<form data-form="photo-meta" class="stack"><div class="ph" style="aspect-ratio:' + ref.w + ' / ' + ref.h + ';--ph:' + ref.color + '"><img src="' + esc(MS.media.src(ref)) + '" alt=""></div>' +
      '<p class="faint">Resized on this device to ' + ref.w + ' × ' + ref.h + ', ' + ref.kb + ' KB.</p>' +
      '<label class="field"><span>What it shows</span><input class="input" id="ph-alt" name="alt" required maxlength="140" value="' + esc(ref.alt) + '" placeholder="Wing B entrance at dusk"><small>Read aloud to owners who use a screen reader.</small></label>' +
      (caption ? '<label class="field"><span>Caption (optional)</span><input class="input" id="ph-cap" name="caption" maxlength="120" placeholder="Camera B-07, offline since 3 November"></label>' : '') +
      '<button class="btn btn-primary btn-block" type="submit">' + I('check') + 'Add photo</button></form>');
    MS.onPhoto = (alt, cap) => attachPhoto(target, { id: ref.id, alt, caption: cap || '' });
  }
  function fillSlot(target, html) { const s = document.querySelector('[data-slot="' + target + '"]'); if (s) { s.innerHTML = html; MS.media.reveal(s); } }
  function attachPhoto(target, ref) {
    const [kind, id] = target.split(':');
    if (kind === 'soc') { A.addSocPhoto(id, ref); U.toast('Photo added.', 'upload'); render({ shell: true }); return; }
    if (kind === 'prop') { A.addPropPhoto(id, ref); U.toast('Site photo added. Owners can see it now.', 'upload'); render(); return; }
    if (kind === 'reg') { MS.reg.photos.push(ref); fillSlot(target, MS.regSlot()); return; }
    if (target === 'draft:notice') { MS.drafts.notice = ref; fillSlot(target, U.photo(ref) + '<button type="button" class="link-btn" data-act="draft-clear" data-t="notice">Remove</button>'); return; }
    if (target === 'draft:bill') { MS.drafts.bill = ref; fillSlot(target, U.photo(ref) + '<button type="button" class="link-btn" data-act="draft-clear" data-t="bill">Remove</button>'); const n = document.getElementById('up-name'); if (n) n.textContent = ''; return; }
    if (target === 'draft:proposal') { MS.drafts.proposal.push(ref); fillSlot(target, MS.drafts.proposal.map(r => U.photo(r)).join('') + MS.pickBtn('draft:proposal', 'Add another')); }
  }
  function galStep(g, d) { g.scrollBy({ left: d * (g.firstElementChild ? g.firstElementChild.getBoundingClientRect().width + 12 : g.clientWidth), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

  /* ---------- clicks ---------- */
  const ACT = {
    'sheet-close': () => U.closeSheet(),
    'photo-open': el => U.sheet(el.dataset.alt || 'Photo', '<div class="lightbox"><img src="' + esc(el.dataset.src) + '" alt="' + esc(el.dataset.alt) + '">' + (el.dataset.cap ? '<p>' + esc(el.dataset.cap) + '</p>' : '') + (el.dataset.cn ? U.credit({ credit: { name: el.dataset.cn, url: el.dataset.cu } }) : '') + '</div>'),
    'photo-cover': el => { A.setCover(el.dataset.soc, +el.dataset.i); U.toast('Cover photo changed.'); render({ shell: true }); },
    'photo-logo': el => { A.setLogo(el.dataset.soc, +el.dataset.i); U.toast('Logo set. It shows beside the society name.'); render({ shell: true }); },
    'photo-del': el => { A.removeSocPhoto(el.dataset.soc, +el.dataset.i); U.toast('Photo removed.', 'close'); render({ shell: true }); },
    'draft-clear': el => { const k = el.dataset.t; MS.drafts[k] = null; fillSlot('draft:' + k, k === 'bill' ? '' : MS.pickBtn('draft:' + k, 'Add a photo')); },
    gal: el => { const g = el.closest('.gallery-wrap').querySelector('.gallery'); galStep(g, +el.dataset.d); },
    'sheet-close-go': () => U.closeSheet(),
    'walk-spot': el => U.walkToggle(el),
    'place-check': el => { const p = A.checkPlace(S.soc().id, el.dataset.id); if (p) U.toast(p.checkedBy ? p.name + ': marked as checked.' : p.name + ': back to not yet checked.', p.checkedBy ? 'check' : 'reset'); render(); },
    'near-band': el => { A.setNearBand(S.soc().id, el.checked); U.toast(el.checked ? 'Owners now see the walk on their home band.' : 'Owners see the drawn towers on their home band.', 'check'); },
    glance: el => glanceSheet(el.dataset.k),
    cat: el => catSheet(el.dataset.cat, el.dataset.m),
    receipt: el => {
      const soc = S.soc(), f = S.myFlat(soc), e = (MS.db.statement[soc.id + ':' + f.flat] || []).find(x => x.id === el.dataset.id);
      U.sheet('Receipt ' + e.ref, '<div class="doc-page"><h4>' + esc(soc.name) + ' Owners’ Association</h4><p>Received with thanks from <b>' + esc(MS.db.me.name) + '</b>, flat ' + esc(f.flat) + ', the sum of <b>' + U.inr(e.amount) + '</b> by bank transfer on ' + esc(U.date(e.date)) + '.</p><p>Receipt ' + esc(e.ref) + '. Issued ' + esc(U.date(e.date)) + ', 6:12 pm.</p><p style="color:#2f6b4f">Digitally signed by the treasurer (demo).</p></div><p class="faint" style="margin-top:14px">Owners who prefer paper can ask the office for a printed copy.</p>');
    },
    join: el => { const m = S.meeting(el.dataset.id), f = S.myFlat(S.soc(m.soc)); U.sheet(t('meet.join'), '<div class="stack"><p>' + esc(m.title) + ', ' + esc(U.dateTime(m.when)) + '.</p>' + U.note(esc(f ? t('meet.personal', { f: f.flat }) : 'Your link is personal.'), '', 'lock') + '<p class="faint">In the live product this opens Google Meet with your personal link. The link becomes active 15 minutes before the start. Demo: no link is opened.</p><a class="btn btn-primary btn-block" href="#live-' + m.id + '" data-act="sheet-close-go">' + esc(t('meet.live')) + ' (demo)</a></div>'); },
    doctab: el => { MS.session.docTab = el.dataset.tab; render(); },
    billtab: el => { MS.session.billTab = el.dataset.tab; render(); },
    billfilter: el => { MS.session.billFilter = el.dataset.k; render(); },
    upkind: el => { MS.session.upKind = el.dataset.k; render(); },
    decide: el => {
      const b = S.bill(el.dataset.id), a = el.dataset.a, rev = el.dataset.rev;
      // Online, the database confirms the decision before the toast; offline it is recorded at once
      if (a === 'hold') reasonSheet('Hold this bill', 'Holding ' + esc(b.vendor) + '’s bill of ' + U.inr(b.amount) + '. Owners will see that it is on hold, with your reason.', I('pause') + 'Hold the bill', 'btn-hold', true, note => { A.decideBill(b.id, 'hold', note, 'Held. The decision is recorded.'); if (!online()) U.toast('Held. The decision is recorded.', 'pause'); });
      else reasonSheet(rev ? 'Release and approve' : 'Approve this bill', (rev ? 'This replaces the hold with an approval. Both stay in the record. ' : 'Approving ' + esc(b.vendor) + '’s bill of ' + U.inr(b.amount) + '. ') + (b.flag ? 'It was flagged: ' + esc(b.flag.title.toLowerCase()) + '.' : ''), I('check') + 'Approve', 'btn-primary', !!(rev || b.flag), note => { A.decideBill(b.id, 'approve', note, 'Approved. The decision is recorded.'); if (!online()) U.toast('Approved. The decision is recorded.'); });
    },
    'owner-ok': el => { A.decideOwner(el.dataset.id, true); U.toast('Approved. They can now sign in to their flat.'); render({ shell: true }); },
    'owner-no': el => reasonSheet('Reject this request', 'They will see your reason and can send better evidence.', I('close') + 'Reject', 'btn-bad', true, note => { A.decideOwner(el.dataset.id, false, note); U.toast('Rejected, with your reason.', 'close'); }),
    'copy-log': () => {
      const soc = S.soc(), rows = S.decisions(soc).map(d => { const b = S.bill(d.bill); return [d.at, d.act, b ? b.vendor : d.bill, b ? b.inv : '', b ? b.amount : '', d.by, (d.note || '').replace(/"/g, '""')].map(x => '"' + x + '"').join(','); });
      const text = 'Time,Decision,Vendor,Invoice,Amount,By,Note\n' + rows.join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => U.toast('Copied ' + rows.length + ' entries as CSV.'), () => U.sheet('Decision log as CSV', '<textarea class="textarea" style="min-height:240px;font-size:var(--fs-xs)" readonly>' + esc(text) + '</textarea>'));
    },
    qtoggle: el => { const g = el.closest('.qgroup'), ul = g.querySelector('ul'), open = ul.hidden; ul.hidden = !open; el.setAttribute('aria-expanded', open); g.setAttribute('open-state', open ? '1' : '0'); },
    answered: el => { A.answerGroup(el.dataset.id, el.dataset.k); U.toast('Marked answered.'); render(); },
    'start-poll': el => { const m = S.meeting(el.dataset.id); U.sheet('Start a poll', '<p class="muted" style="margin-bottom:12px">Owners in the meeting see the poll on their phones. Votes count by flat.</p><div class="rows" style="margin:0 -24px">' + m.agenda.slice(0, -1).map((a, i) => '<button class="row" data-act="poll-go" data-i="' + i + '"><div class="row-main"><b>' + esc(a) + '</b></div>' + I('play') + '</button>').join('') + '</div>'); },
    'poll-go': () => { U.closeSheet(); U.toast('Poll opened for owners in the meeting.'); },
    'csv-sample': () => { loadCsv(MS.SAMPLE_CSV, 'import'); },
    'import-clear': () => { MS.session.importPreview = null; render(); },
    'import-go': () => { const r = A.importRows(S.soc(), MS.session.importPreview.rows); MS.session.importPreview = null; U.toast(r.added + ' added, ' + r.updated + ' updated. Nobody removed.'); render(); },
    request: el => { A.request(S.soc(), el.dataset.title); U.toast('Sent to the office. Track it under My requests.', 'send'); el.disabled = true; },
    'new-request': () => U.sheet('New request', '<form data-form="req" class="stack"><label class="field"><span>What do you need?</span><textarea class="textarea" id="req-text" name="q" required maxlength="300" placeholder="For example: a copy of the lift contract"></textarea></label><button class="btn btn-primary btn-block" type="submit">' + I('send') + 'Send to the office</button></form>'),
    suggest: el => askAssistant(el.dataset.q),
    'go-ask': () => (MS.openAsk ? MS.openAsk() : go('assistant')),
    'go-more': () => go('more'),
    notes: () => {
      // Every notification is a link to the page it is about; read ones stay under "Earlier" so they can be opened again
      const list = notes(), earlier = online() ? MS.backend.notesEarlier() : [];
      if (online()) MS.backend.markRead();
      const row = (n, old) => '<li><a class="row" href="#' + esc(n.href) + '" data-act="sheet-close-go"' + (old ? ' style="opacity:.78"' : '') + '><div class="row-ico"' + (n.tone === 'bad' ? ' style="color:var(--bad);background:var(--bad-bg)"' : '') + '>' + I(n.icon) + '</div><div class="row-main"><b' + (old ? ' style="font-weight:500"' : '') + '>' + esc(n.title) + '</b><small>' + esc(n.sub) + '</small></div>' + I('chev', 'chev') + '</a></li>';
      U.sheet('Notifications', (list.length ? '<ul class="rows notes" style="margin:-8px -24px">' + list.map(n => row(n)).join('') + '</ul>' : U.empty('bell', 'You’re all caught up', 'New decisions, votes and notices will appear here.')) +
        (earlier.length ? '<p class="faint" style="margin:20px 0 4px">Earlier</p><ul class="rows notes" style="margin:0 -24px -8px">' + earlier.map(n => row(n, true)).join('') + '</ul>' : ''));
    },
    lang: el => { MS.session.lang = el.dataset.l || el.dataset.v; MS.save(); U.closeSheet(); render({ shell: true }); },
    'lang-sheet': () => langSheet(),
    text: el => { MS.session.text = el.dataset.v; MS.save(); render(); },
    look: el => { MS.session.look = el.dataset.v; MS.save(); render({ shell: true }); },
    'theme-toggle': () => { MS.session.look = isDark() ? 'light' : 'dark'; MS.save(); render({ shell: true }); },
    'soc-sheet': () => socSheet(),
    'soc-switch': el => { MS.session.soc = el.dataset.id; MS.save(); U.closeSheet(); U.toast('Now viewing ' + S.soc().name + '.', 'swap'); location.hash = MS.homeRoute(); render({ shell: true }); },
    tour: () => (online() ? U.toast('The demo tour switches roles freely, so it runs in offline mode. Switch in More.', 'info') : MS.openTour()),
    'tour-go': el => {
      const s = MS.TOUR[+el.dataset.i][2]; U.closeSheet();
      if (s.signout) { MS.session.signedIn = false; MS.si.step = 0; MS.save(); render(); return; }
      MS.session.role = s.role; MS.session.soc = 'vv'; MS.save();
      if (location.hash.slice(1) === s.go) render({ shell: true }); else { location.hash = s.go; setTimeout(() => render({ shell: true }), 0); }
    },
    reset: () => { if (online()) { MS.backend.resetDemo(); return; } MS.resetDemo(); MS.chats = {}; MS.si.step = 0; U.toast('Demo data reset.', 'reset'); render(); },
    signout: () => { const done = () => { MS.session.signedIn = false; MS.si.step = 0; MS.save(); location.hash = ''; render(); }; if (online()) MS.backend.signOut().then(done); else done(); },
    'si-next': () => { MS.si.step = 1; render(); },
    'si-alt': el => {
      const k = el.dataset.k;
      if (k === 'register') { MS.session.signedIn = true; MS.session.role = 'chair'; MS.save(); location.hash = 'register'; render({ shell: true }); return; }
      U.sheet(k === 'pan' ? 'Verify with your PAN' : 'Ask the secretary', k === 'pan' ? '<p>We check your PAN and name with the income tax records through a licensed partner, then match you to the owner register. Coming after the pilot.</p>' : '<p>Send your name, flat number and a document that shows ownership. The secretary checks it against the owner register and approves you. You can also visit the society office.</p>');
    },
    'si-done': () => { Object.assign(MS.session, { signedIn: true, role: 'owner', soc: 'vv' }); MS.save(); location.hash = 'home'; render({ shell: true }); },
    'reg-back': () => { MS.reg.step = Math.max(0, MS.reg.step - 1); render(); },
    'reg-csv-sample': () => loadCsv(MS.SAMPLE_CSV, 'reg'),
    'reg-csv-clear': () => { MS.reg.rows = null; render(); },
    'verify-soc': el => { A.verifySociety(el.dataset.id, el.dataset.ok === '1'); U.toast(el.dataset.ok === '1' ? 'Verified. Owners can now join.' : 'Sent back to the committee.'); render({ shell: true }); }
  };

  function loadCsv(text, target) {
    const rows = U.parseCsv(text); if (rows.length < 2) { U.toast('That file has no rows.', 'info'); return; }
    const map = MS.mapHeaders(rows[0]);
    const idx = f => map.findIndex(c => c.to === f);
    const data = rows.slice(1).map(r => ({ flat: (r[idx('flat')] || '').trim(), name: (r[idx('name')] || '').trim(), phone: (r[idx('phone')] || '').trim(), type: ((r[idx('type')] || 'owner').trim() || 'owner').toLowerCase(), cert: (r[idx('cert')] || '').trim(), role: (r[idx('role')] || '').trim() })).filter(r => r.flat);
    if (idx('flat') < 0) { U.toast('No flat column found. Add a column called Flat.', 'info'); return; }
    if (target === 'reg') { MS.reg.rows = data; MS.reg.map = map; } else MS.session.importPreview = { map, rows: data };
    render();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACT[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'A' && el.dataset.act !== 'sheet-close-go') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.actChange === 'role') { MS.session.role = el.value; MS.save(); location.hash = MS.homeRoute(); render({ shell: true }); U.toast('Viewing as ' + MS.ROLES[el.value].label + '.', 'swap'); }
    if (el.dataset.actChange === 'csv' || el.dataset.actChange === 'reg-csv') { const f = el.files && el.files[0]; if (!f) return; f.text().then(txt => loadCsv(txt, el.dataset.actChange === 'csv' ? 'import' : 'reg')); }
    if (el.dataset.actChange === 'photo') { pickPhoto(el); return; }
    if (el.id === 'up-file' && el.files[0]) { const n = document.getElementById('up-name'); if (n) n.textContent = el.files[0].name; }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.filter) { const q = el.value.trim().toLowerCase(); document.querySelectorAll(el.dataset.filter).forEach(r => { r.hidden = q && !r.dataset.text.includes(q); }); }
    if (el.dataset.otp != null) { el.value = el.value.replace(/\D/g, '').slice(0, 1); if (el.value) { const nx = document.querySelector('[data-otp="' + (+el.dataset.otp + 1) + '"]'); if (nx) nx.focus(); } }
  });
  document.addEventListener('paste', e => {
    const el = e.target; if (el.dataset && el.dataset.otp != null) { const v = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (v.length > 1) { e.preventDefault(); document.querySelectorAll('[data-otp]').forEach((x, i) => { x.value = v[i] || ''; }); } }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') U.closeSheet();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act === 'photo-open') { e.preventDefault(); ACT['photo-open'](e.target); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act === 'walk-spot') { e.preventDefault(); U.walkToggle(e.target); }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.classList && e.target.classList.contains('gallery')) { e.preventDefault(); galStep(e.target, e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Backspace' && e.target.dataset && e.target.dataset.otp != null && !e.target.value) { const pv = document.querySelector('[data-otp="' + (+e.target.dataset.otp - 1) + '"]'); if (pv) pv.focus(); }
  });

  /* ---------- forms ---------- */
  const val = (f, n) => (f.elements[n] ? String(f.elements[n].value || '').trim() : '');
  const clean = s => s.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+\n/g, '\n').trim(); // notices are plain text
  const FORM = {
    'photo-meta': f => { const alt = clean(val(f, 'alt')), cap = clean(val(f, 'caption')); if (!alt) return; const cb = MS.onPhoto; MS.onPhoto = null; U.closeSheet(); if (cb) cb(alt, cap); },
    vote: f => { const v = f.querySelector('input[name="v"]:checked'); if (!v) return; A.vote(f.dataset.id, v.value); U.toast(t('poll.done', { f: S.myFlat() ? S.myFlat().flat : '' }), 'vote'); render({ shell: true }); },
    ask: f => { const q = clean(val(f, 'q')); if (!q) return; A.ask(f.dataset.id, q); U.toast(t('meet.sent'), 'send'); render(); },
    chat: f => { const q = val(f, 'q'); f.reset(); askAssistant(q); setTimeout(() => { const i = document.getElementById('chat-in'); if (i) i.focus(); }, 700); },
    reason: f => { const r = val(f, 'reason'); const ta = f.elements.reason; if (ta.required && r.length < 8) { document.getElementById('reason-err').hidden = false; ta.focus(); return; } U.closeSheet(); const cb = MS.onReason; MS.onReason = null; if (cb) cb(clean(r)); render({ shell: true }); },
    bill: f => {
      const amt = +val(f, 'amount').replace(/[^\d]/g, ''); if (!amt) return;
      const b = A.addBill(S.soc(), { vendor: clean(val(f, 'vendor')), cat: val(f, 'cat'), amount: amt, inv: clean(val(f, 'inv')), scan: MS.drafts.bill || null });
      MS.drafts.bill = null; MS.save();
      U.toast(b.flag ? 'Sent to the treasurer, flagged: ' + b.flag.title.toLowerCase() + '.' : 'Sent to the treasurer. No flags.', b.flag ? 'flag' : 'send');
      go('bill-' + b.id);
    },
    doc: f => {
      const scope = val(f, 'scope'), flat = val(f, 'flat').toUpperCase();
      if (scope === 'flat' && !flat) { f.elements.flat.focus(); U.toast('Add the flat number for a flat document.', 'info'); return; }
      A.addDoc(S.soc(), { title: clean(val(f, 'title')), type: val(f, 'type'), scope, flat: scope === 'flat' ? flat : undefined });
      U.toast('Uploaded. Owners with access can see it now.', 'upload'); go('documents');
    },
    notice: f => { const ti = clean(val(f, 'title')), bo = clean(val(f, 'body')); if (!ti || !bo) return; A.addNotice(S.soc(), ti, bo, MS.drafts.notice); MS.drafts.notice = null; U.toast('Published to every owner and tenant.', 'megaphone'); go('notices'); },
    proposal: f => {
      const amt = +val(f, 'amount').replace(/[^\d]/g, ''), vendor = clean(val(f, 'vendor')), soc = S.soc();
      const p = { id: 'p' + Date.now().toString(36), soc: soc.id, title: clean(val(f, 'title')), by: S.person(soc, 'chair') + ', President', created: MS.nowIso().slice(0, 10), closes: val(f, 'closes'), status: 'open', reason: clean(val(f, 'reason')), quotes: amt ? [{ vendor: vendor || 'Preferred vendor', amount: amt, note: 'Quotation', pick: true }] : [], funding: clean(val(f, 'funding')), thresholdPct: +val(f, 'th') || 50, tally: { yes: 0, no: 0, abstain: 0 }, myVote: null, photos: (MS.drafts.proposal || []).slice() };
      MS.drafts.proposal = [];
      MS.db.proposals.unshift(p); MS.save(); U.toast('Open for voting. Owners are notified.', 'vote'); go('proposal-' + p.id);
    },
    join: f => { A.joinSociety(val(f, 'soc'), val(f, 'flat').toUpperCase(), val(f, 'claim'), val(f, 'evidence')); U.toast('Request sent to the secretary.', 'send'); go('societies'); },
    req: f => { const q = clean(val(f, 'q')); if (!q) return; A.request(S.soc(), q); U.closeSheet(); U.toast('Sent to the office.', 'send'); render(); },
    'soc-edit': f => { const s = S.soc(); ['flats', 'avgSqft', 'quorumPct'].forEach(k => { const v = parseInt(val(f, k), 10); if (v > 0) s[k] = v; }); const r = parseFloat(val(f, 'rate')); if (r > 0) s.rate = r; MS.save(); U.toast('Saved. Every figure now uses the new values.'); render(); },
    'si-pan': f => { const p = val(f, 'pan').toUpperCase(); if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(p)) { document.getElementById('si-err').hidden = false; f.elements.pan.focus(); return; } MS.si.pan = p; MS.si.step = 2; render(); setTimeout(() => { const o = document.querySelector('[data-otp="0"]'); if (o) o.focus(); }, 50); },
    'si-otp': () => { MS.si.step = 3; render(); },
    reg: f => {
      const d = MS.reg.d, st = MS.reg.step;
      Array.from(f.elements).forEach(el => { if (el.name && el.name !== 'langs' && el.type !== 'submit' && el.type !== 'button') d[el.name] = clean(el.value); });
      if (st === 1) d.langs = Array.from(f.querySelectorAll('input[name="langs"]:checked')).map(x => x.value);
      if (st < 5) { MS.reg.step++; render(); return; }
      const ini = d.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'NS';
      const id = A.addSociety({ name: d.name, initials: ini, city: d.city, state: d.state, law: d.law, regNo: d.regNo || 'To be confirmed', wings: d.wings.split(',').map(x => x.trim()).filter(Boolean), flats: +d.flats || 0, avgSqft: +d.avgSqft || 0, rate: +d.rate || 0, billing: d.billing, fy: 'April to March', quorumPct: +d.quorumPct || 33, languages: d.langs.length ? d.langs : ['en'], otherApp: d.otherApp, residentOwners: null, committee: { chair: d.chair, secretary: d.secretary, treasurer: d.treasurer } }, MS.reg.rows);
      if (MS.reg.photos.length) { const ns = S.soc(id); ns.photos = { cover: MS.reg.photos[0], gallery: MS.reg.photos.slice() }; MS.save(); }
      MS.reg = { step: 0, photos: [], d: Object.assign({}, MS.reg.d, { name: '', city: '', chair: '', secretary: '', treasurer: '' }), rows: null };
      U.toast('Submitted. The MySociety team will check it.', 'send');
      MS.session.role = 'team'; MS.save(); location.hash = 'platform'; render({ shell: true });
      setTimeout(() => U.toast('Viewing as the MySociety team to verify it.', 'swap'), 600);
      void id;
    }
  };
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const fn = FORM[f.dataset.form]; if (fn) fn(f);
  });

  /* top bar border on scroll */
  let ticking = false;
  window.addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { const tp = document.getElementById('top'); if (tp) tp.classList.toggle('scrolled', window.scrollY > 8); ticking = false; }); }, { passive: true });
  window.addEventListener('hashchange', () => { U.closeSheet(); render(); });

  // Online mode restores a saved sign-in first, so the first screen is the right one. Wait for the whole page too:
  // signed out, the sign-in check can finish before js/views-backend.js has run, and the first screen would be the
  // offline sign-in card.
  const pageLoaded = document.readyState === 'loading' ? new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true })) : null;
  Promise.all([Promise.race([MS.media.init(), new Promise(r => setTimeout(r, 1500))]), MS.backend ? MS.backend.ready : null, pageLoaded]).then(() => render({ shell: true }));
})();
