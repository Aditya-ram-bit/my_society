/* Screens that need the live database (docs/backend-v1.md, section 8): phone sign-in, committee handover
   (tracker, codes, start), MySociety team desk, UPI payment, collections, and the log check.
   Built from the existing tokens and components only. Loads after app.js; does nothing to offline screens
   except point the new routes at the live database. */
window.MS = window.MS || {};
(function () {
  const B = MS.backend; if (!B) return;
  const U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon, t = MS.t;
  const R = MS.routes = MS.routes || {};
  const ACT = {}, FORM = {};
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = ACT[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f || !FORM[f.dataset.form]) return;
    e.preventDefault(); FORM[f.dataset.form](f);
  });
  ACT.mode = el => B.setMode(el.dataset.v);

  const page = (h) => '<div class="page">' + h + '</div>';
  const LIVE = { handovers: 'Committee handovers', 'handover-': 'Handover', 'handover-start': 'Start a handover', team: 'Handovers and requests', collections: 'Collections', log: 'Society log' };

  /* Offline: the new screens say plainly that they read the live database */
  if (!B.online) {
    Object.keys(LIVE).forEach(k => { R[k] = { title: () => LIVE[k], render: () => page(U.head(LIVE[k]) + U.note('This screen reads the live database. Turn it on in More, under Demo controls.', '', 'info')) }; });
    return;
  }

  /* ---------- navigation: the screens each role needs ---------- */
  Object.assign(MS.NAV_LABEL, { handovers: ['Handovers', 'shield'], collections: ['Collections', 'money'], log: ['Society log', 'log'], team: ['Handovers', 'shield'] });
  const N = MS.NAV;
  N.committee = { tabs: ['today', 'handovers', 'money', 'log', 'more'], side: [['', ['today', 'handovers', 'money', 'bills', 'assistant']], ['Society', ['society', 'log', 'proposals', 'meetings', 'notices']]] };
  N.accountant = { tabs: ['collections', 'money', 'bills', 'log', 'more'], side: [['', ['collections', 'money', 'bills', 'documents', 'assistant']], ['Society', ['society', 'log']]] };
  N.treasurer = { tabs: ['bills', 'collections', 'money', 'decisions', 'more'], side: [['', ['bills', 'collections', 'today', 'decisions', 'money', 'documents', 'assistant']], ['Society', ['society', 'handovers', 'log', 'proposals', 'meetings', 'notices']]] };
  N.team = { tabs: ['team', 'platform', 'more'], side: [['', ['team', 'platform']]] };
  N.owner.side[2][1] = ['society', 'neighbourhood', 'log'];
  ['chair', 'secretary'].forEach(r => { const g = N[r].side[1][1]; ['handovers', 'log'].forEach(k => { if (!g.includes(k)) g.splice(1, 0, k); }); });
  const baseHome = MS.homeRoute;
  MS.homeRoute = () => ({ accountant: 'collections', committee: 'today', team: 'team' }[MS.session.role] || baseHome());

  /* ---------- shared bits ---------- */
  const me = () => B.me();
  const has = (r) => B.roles().includes(r);
  const finance = () => has('treasurer') || has('accountant');
  const loading = (what) => '<section class="panel pad" aria-busy="true"><p class="muted">' + esc(what) + '</p></section>';
  const failed = (err, retry) => U.note(esc(err) + (retry ? ' <button class="link-btn" data-act="retry" data-k="' + esc(retry) + '">Try again</button>' : ''), 'bad', 'info');
  ACT.retry = el => { B.drop(el.dataset.k); MS.render(); };
  const run = async (fn, okMsg, after) => {
    try { const r = await fn(); if (okMsg) U.toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); if (after) after(r); return r; }
    catch (e) { U.toast(B.msg(e), 'info'); return null; }
    finally { try { await B.refresh(); } catch (e) { /* noted by backend */ } MS.render({ shell: true }); }
  };
  const busy = (el, label) => { if (!el) return () => {}; const html = el.innerHTML; el.disabled = true; el.setAttribute('aria-busy', 'true'); if (label) el.textContent = label; return () => { el.disabled = false; el.removeAttribute('aria-busy'); el.innerHTML = html; }; };
  const shortDate = (iso) => U.date(iso, { day: 'numeric', month: 'short' });
  const daysSince = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 864e5));

  /* ======================================================================
     1. SIGN-IN BY PHONE
     ====================================================================== */
  B.si = { step: 'phone', phone: '', err: '' };
  const fmtPhone = (d) => '+91 ' + d.slice(0, 5) + ' ' + d.slice(5);
  const DEMO_PEOPLE = [['9000000001', 'Meera Kulkarni, owner B-304'], ['9000000002', 'K. Murthy, outgoing President'], ['9000000005', 'S. Narayan, Treasurer'], ['9000000007', 'Sunita Pai, committee'], ['9000000008', 'Rohan Mehta, newly elected President'], ['9000000009', 'Kavya Menon, newly elected Secretary'], ['9000000010', 'Lakshmi Rao, accountant'], ['9000000091', 'Priya Nair, MySociety'], ['9000000092', 'Arjun Sen, MySociety']];
  const baseSignin = MS.renderSignin;
  MS.renderSignin = function () {
    const html = baseSignin();   // keeps the page: language buttons, intro and the record on the left
    const si = B.si;
    let card;
    if (B.bootError) {
      card = '<h2>Can’t reach the database</h2>' + U.note(esc(B.bootError), 'bad', 'info') +
        '<div class="cluster"><button class="btn btn-primary" data-act="si-retry">Try again</button><button class="btn btn-ghost" data-act="mode" data-v="offline">Use offline mode</button></div>';
    } else if (B.ctx && !B.roles().length) {
      card = '<h2>Waiting for the committee</h2><p>Your number isn’t on the member list. We’ve asked the committee to add you.</p><p class="faint">You’ll be able to sign in once the secretary approves you.</p><button class="btn btn-ghost" data-act="signout">Use a different number</button>';
    } else if (si.step === 'code') {
      card = '<div class="steps"><i class="on"></i><i class="on"></i></div><h2>Enter the code</h2><p class="muted">Sent by SMS to ' + esc(fmtPhone(si.phone)) + '. <button class="link-btn" data-act="si-change">Change number</button></p>' +
        '<form data-form="ph-code" class="stack" novalidate><div class="otp" role="group" aria-label="6-digit code">' + [0, 1, 2, 3, 4, 5].map(i => '<input class="input" inputmode="numeric" autocomplete="' + (i ? 'off' : 'one-time-code') + '" maxlength="1" aria-label="Digit ' + (i + 1) + '" data-otp="' + i + '">').join('') + '</div>' +
        (si.err ? '<p class="err-msg" role="alert">' + esc(si.err) + '</p>' : '') + '<button class="btn btn-primary" type="submit">Sign in</button></form>' +
        '<p class="faint">Demo numbers don’t get an SMS. Their code is 123456 until 31 January 2027.</p>';
    } else {
      card = '<div class="steps"><i class="on"></i><i></i></div><h2>Sign in with your mobile number</h2><p class="muted">The number your society has for your flat.</p>' +
        '<form data-form="ph-phone" class="stack" novalidate><label class="field"><span>Mobile number</span><span class="cluster" style="gap:8px;flex-wrap:nowrap"><span class="input" aria-hidden="true" style="flex:none;display:grid;place-items:center;width:auto;padding-inline:12px">+91</span>' +
        '<input class="input" id="ph-in" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="11" required value="' + esc(si.phone) + '" aria-describedby="ph-help"></span><small id="ph-help">10 digits, without +91</small></label>' +
        (si.err ? '<p class="err-msg" role="alert">' + esc(si.err) + '</p>' : '') + '<button class="btn btn-primary" type="submit">Send code</button></form>' +
        '<details class="faint"><summary>Demo people</summary><ul style="margin:8px 0 0;padding-left:18px">' + DEMO_PEOPLE.map(p => '<li><button class="link-btn num" data-act="si-pick" data-n="' + p[0] + '">' + esc(fmtPhone(p[0])) + '</button> ' + esc(p[1]) + '</li>').join('') + '</ul></details>';
    }
    // Always offer the way out: if the venue Wi-Fi or the page host blocks the database, the demo still runs
    if (!B.bootError) card += '<p class="faint" style="margin-top:12px">No connection? <button class="link-btn" data-act="mode" data-v="offline">Use the offline demo</button></p>';
    // Replace only the card; the rest of the page is the offline sign-in page as designed
    return html.replace(/<div class="signin-card">[\s\S]*?<\/div><p style=/, '<div class="signin-card">' + card + '</div><p style=');
  };
  ACT['si-pick'] = el => { B.si.phone = el.dataset.n; B.si.err = ''; MS.render(); setTimeout(() => { const i = document.getElementById('ph-in'); if (i) i.focus(); }, 30); };
  ACT['si-change'] = () => { B.si.step = 'phone'; B.si.err = ''; MS.render(); };
  ACT['si-retry'] = () => { B.bootError = null; B.loadContext().catch(e => { B.bootError = B.msg(e); }).then(() => MS.render({ shell: true })); };
  FORM['ph-phone'] = async f => {
    const d = String(f.elements.phone.value || '').replace(/\D/g, '').replace(/^0/, '');
    if (d.length !== 10) { B.si.err = 'Enter the 10-digit mobile number.'; MS.render(); return; }
    const done = busy(f.querySelector('button[type="submit"]'), 'Sending…');
    try { await B.sendCode(d); B.si = { step: 'code', phone: d, err: '' }; MS.render(); setTimeout(() => { const o = document.querySelector('[data-otp="0"]'); if (o) o.focus(); }, 30); }
    catch (e) { done(); B.si.phone = d; B.si.err = B.msg(e); MS.render(); }
  };
  FORM['ph-code'] = async f => {
    const code = Array.from(f.querySelectorAll('[data-otp]')).map(x => x.value).join('');
    if (!/^\d{6}$/.test(code)) { B.si.err = 'Enter all 6 digits.'; MS.render(); return; }
    const done = busy(f.querySelector('button[type="submit"]'), 'Checking…');
    try {
      await B.verifyCode(B.si.phone, code);
      B.si = { step: 'phone', phone: '', err: '' };
      if (MS.session.signedIn) { location.hash = MS.homeRoute(); U.toast('Signed in as ' + B.ctx.profile.name + '.', 'check'); }
      MS.render({ shell: true });
    } catch (e) { done(); B.si.err = B.msg(e); MS.render(); }
  };

  /* ======================================================================
     2-4. COMMITTEE HANDOVER
     ====================================================================== */
  const H_STATE = {
    awaiting_approvals: ['Waiting for approvals', ''], awaiting_codes: ['Waiting for codes', ''], escalated: ['With MySociety', 'warn'],
    completed: ['Complete', 'ok'], cancelled: ['Cancelled', '']
  };
  const hChip = (s) => '<span class="chip ' + (H_STATE[s] || ['', ''])[1] + (s === 'completed' || s === 'cancelled' ? ' settled' : '') + '">' + esc((H_STATE[s] || [s])[0]) + '</span>';
  // Elections where I was elected, with the posts I can start a handover for
  const myElected = () => {
    const out = [];
    (B.data.elections || []).forEach(e => (e.election_results || []).filter(r => r.profile_id === me()).forEach(r => {
      const live = S.handovers().find(h => h.election_id === e.id && h.post === r.post && h.status !== 'cancelled');
      const holds = (S.soc().posts || []).some(p => p.post === r.post && p.profile === me());
      out.push({ e, post: r.post, label: B.postName(r.post), handover: live, holds });
    }));
    return out;
  };
  // Things waiting on me: an approval, a code, or a handover to start
  B.handoverTodo = () => {
    const out = [];
    S.handovers().forEach(h => {
      const a = (B.data.approvals || []).find(x => x.handover_id === h.id && x.approver_id === me());
      if (h.status === 'awaiting_approvals' && a && !a.decision) out.push({ href: 'handover-' + h.id, title: 'Approve the ' + h.label + ' handover', sub: h.fromName + ' to ' + h.toName + '. Answer by ' + shortDate(h.deadline_at), urgent: true });
      if (h.status === 'awaiting_codes' && (h.from_profile === me() || h.to_profile === me())) out.push({ href: 'handover-' + h.id, title: 'Enter your handover code', sub: h.label + ': ' + h.fromName + ' to ' + h.toName, urgent: true });
    });
    myElected().filter(x => !x.handover && !x.holds).forEach(x => out.push({ href: 'handover-start', title: 'Start your ' + x.label + ' handover', sub: 'You were elected on ' + shortDate(x.e.held_on), urgent: true }));
    return out;
  };

  R.handovers = {
    title: () => 'Committee handovers',
    render() {
      const list = S.handovers(), start = myElected().filter(x => !x.handover && !x.holds);
      const row = (h) => '<li><a class="row" href="#handover-' + h.id + '"><div class="row-main"><b>' + esc(h.label) + ': ' + esc(h.fromName) + ' to ' + esc(h.toName) + '</b><small>Started ' + esc(U.date(h.created_at)) + (h.status === 'awaiting_approvals' ? '. Answer by ' + esc(shortDate(h.deadline_at)) : '') + '</small></div><div class="row-end">' + hChip(h.status) + '</div>' + I('chev', 'chev') + '</a></li>';
      return page(U.head('Committee handovers', 'When a new committee is elected, each post changes hands here. Every member can follow each step.') +
        (start.length ? '<section class="panel pad stack" style="margin-bottom:20px"><h2>You were elected</h2><p>' + esc(start.map(x => x.label).join(' and ')) + '. Start the handover so the committee can approve it.</p><a class="btn btn-primary" href="#handover-start">Start the handover</a></section>' : '') +
        '<section class="panel">' + (list.length ? '<ul class="rows">' + list.map(row).join('') + '</ul>' : U.empty('shield', 'No handovers yet', 'After an election, the newly elected member starts the handover for their post.')) + '</section>');
    }
  };

  R['handover-'] = {
    title: () => 'Handover',
    render(id) {
      const st = B.get('ho:' + id, () => B.rpc('handover_status', { p_handover: id }));
      const back = U.back(has('team') ? 'team' : 'handovers');
      if (st.state === 'loading') return page(U.head('Handover', '', '', back) + loading('Loading the handover…'));
      if (st.state === 'error') return page(U.head('Handover', '', '', back) + failed(st.error, 'ho:' + id));
      const h = st.data, my = h.me || {}, appr = h.approvals || [];
      const done = appr.filter(a => a.decision === 'approve').length;
      const party = (p) => (h.parties || []).find(x => x.party === p);
      const sub = esc(h.from.name) + ' to ' + esc(h.to.name) + '. Started ' + esc(U.date(h.started_at)) + '.';
      // Only the sentence for the current state is built: the others may refer to dates that don't exist yet
      const status = ({
        awaiting_approvals: () => 'Every other committee member must approve by ' + esc(U.dateTime(h.deadline_at)) + '. An objection, or no answer by then, sends it to MySociety.',
        awaiting_codes: () => 'The committee has approved. Now ' + esc(h.from.name) + ' and ' + esc(h.to.name) + ' each enter their own code.',
        escalated: () => 'With MySociety. ' + (h.escalation_reason ? 'Reason: ' + esc(h.escalation_reason.replace(/[.\s]+$/, '')) + '. ' : '') + 'They check the election documents, then resolve or cancel it.',
        completed: () => 'Complete on ' + esc(U.date(h.completed_at)) + '. ' + esc(h.to.name) + ' now holds the post, and the app’s permissions moved with it.',
        cancelled: () => 'Cancelled by MySociety. Nobody’s post changed.'
      }[h.status] || (() => ''))();
      // Step 1: approvals
      const apRow = (a) => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(a.name) + '</b><small>' + esc(a.post || 'Committee') + '</small>' + (a.decision === 'object' && a.reason ? '<p style="margin-top:4px">“' + esc(a.reason) + '”</p>' : '') + '</div><div class="row-end">' +
        (a.decision === 'approve' ? '<span class="q-ok">Approved, ' + esc(shortDate(a.at)) + '</span>' : a.decision === 'object' ? '<span class="q-hold">Objected, ' + esc(shortDate(a.at)) + '</span>' : '<span class="muted">Waiting</span>') + '</div></li>';
      // Step 2: codes
      const codeRow = (p, person) => { const x = party(p); const word = h.status === 'completed' || (x && x.confirmed) ? 'Confirmed' + (x && x.confirmed_by === 'mysociety' ? ' by MySociety' : '') : h.status === 'awaiting_codes' ? (x ? 'Waiting' : 'No working code') : 'Not issued yet'; return '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(person.name) + '</b><small>' + (p === 'outgoing' ? 'Outgoing ' : 'Incoming ') + esc(h.post_label) + '</small></div><div class="row-end"><span class="' + (/Confirmed/.test(word) ? 'q-ok' : 'muted') + '">' + esc(word) + '</span></div></li>'; };
      const step = (n, title, on, body) => '<li class="ho-step' + (on ? ' on' : '') + '"><h2><span class="num">' + n + '.</span> ' + esc(title) + '</h2>' + body + '</li>';
      let mine = '';
      if (my.role === 'approver' && h.status === 'awaiting_approvals' && !my.decision) {
        mine = '<section class="panel pad stack" style="margin-bottom:20px"><h2>Your approval</h2><p>Approve if ' + esc(h.to.name) + ' was elected ' + esc(h.post_label) + '. Object if something is wrong; MySociety then checks the election documents.</p>' +
          '<div class="cluster"><button class="btn btn-primary" data-act="ho-approve" data-id="' + h.id + '">' + I('check') + 'Approve</button><button class="btn btn-ghost" data-act="ho-object" data-id="' + h.id + '">Object</button></div></section>';
      } else if (my.role === 'approver' && my.decision) {
        mine = '<p class="faint" style="margin-bottom:16px">You ' + (my.decision === 'approve' ? 'approved' : 'objected to') + ' this handover.</p>';
      }
      const codes = (my.role === 'outgoing' || my.role === 'incoming') && h.status === 'awaiting_codes' ? codePanel(h, my) : '';
      return page(U.head(h.post_label + ' handover', sub, hChip(h.status), back) +
        U.note(status, h.status === 'escalated' ? 'warn' : h.status === 'completed' ? 'ok' : '', h.status === 'completed' ? 'check' : 'info') +
        codes + mine +
        '<ol class="ho-steps">' +
          step(1, 'Committee approvals, ' + done + ' of ' + appr.length, h.status === 'awaiting_approvals', appr.length ? '<ul class="rows">' + appr.map(apRow).join('') + '</ul>' : '<p class="faint">There are no other committee members, so no approvals are needed.</p>') +
          step(2, 'Both codes entered', h.status === 'awaiting_codes', '<ul class="rows">' + codeRow('outgoing', h.from) + codeRow('incoming', h.to) + '</ul>' + (h.status === 'awaiting_approvals' ? '<p class="faint">Codes are issued once every approval is in. Each person gets their own.</p>' : '')) +
          step(3, 'Post handed over', h.status === 'completed', '<p class="' + (h.status === 'completed' ? '' : 'faint') + '">' + (h.status === 'completed' ? esc(h.to.name) + ' is ' + esc(h.post_label) + ' from ' + esc(U.dateTime(h.completed_at)) + '.' : 'Not yet.') + '</p>') +
        '</ol>' +
        '<p class="faint" style="margin-top:16px">Every member can follow a handover. Only the committee approves, and only the two people in it enter codes. <a href="#log">See the society log</a>.</p>');
    }
  };

  // Screen 3: the code, shown once, then entered
  B.revealed = {}; B.codeMsg = {};
  function codePanel(h, my) {
    const shown = B.revealed[h.id], m = B.codeMsg[h.id];
    let body = '';
    if (my.code === 'confirmed') body = U.note('You have confirmed with your code. Waiting for ' + esc(my.role === 'outgoing' ? h.to.name : h.from.name) + '.', 'ok', 'check');
    else if (my.code === 'locked' || (m && m.locked)) body = U.note('Your code is locked after 5 wrong tries. Ask MySociety for a new code.', 'bad', 'lock');
    else if (my.code === 'expired') body = U.note('Your code has expired. Ask MySociety for a new code.', 'bad', 'info');
    else if (my.code === 'none') body = U.note('You have no working code. Ask MySociety for a new code.', 'bad', 'info');
    else {
      if (my.code === 'unopened' && !shown) body += '<p>Your code is ready. It is shown once, on this screen only.</p><button class="btn btn-primary" data-act="ho-reveal" data-id="' + h.id + '">' + I('eye') + 'Show my code</button>';
      if (shown) body += '<p class="ho-code num" aria-label="Your code: ' + esc(shown.split('').join(' ')) + '">' + esc(shown) + '</p>' + U.note('Write it down or keep this screen open. It won’t be shown again.', 'warn', 'info');
      if (shown || my.code === 'opened') body += '<form data-form="ho-code" data-id="' + h.id + '" class="stack" novalidate><label class="field"><span>Enter your code</span><input class="input ho-code-in num" name="code" data-code required maxlength="9" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" aria-describedby="ho-help"><small id="ho-help">8 letters and numbers. You can paste it.</small></label>' +
        (m && !m.ok ? '<p class="err-msg" role="alert">' + esc(m.message) + '</p>' : '') + '<button class="btn btn-primary" type="submit">Confirm the handover</button></form>';
    }
    return '<section class="panel pad stack" style="margin-block:20px"><h2>Your code</h2>' + body + '</section>';
  }
  // Codes are 8 characters grouped 4-4; letters only from the code alphabet, upper case
  document.addEventListener('input', e => {
    const el = e.target; if (!el.dataset || el.dataset.code == null) return;
    const raw = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    el.value = raw.length > 4 ? raw.slice(0, 4) + '-' + raw.slice(4) : raw;
  });
  ACT['ho-reveal'] = async el => {
    const done = busy(el, 'Opening…');
    try { B.revealed[el.dataset.id] = await B.rpc('reveal_my_code', { p_handover: el.dataset.id }); }
    catch (e) { U.toast(B.msg(e), 'info'); done(); }
    B.drop('ho:' + el.dataset.id); MS.render();
  };
  FORM['ho-code'] = async f => {
    const id = f.dataset.id, code = f.elements.code.value;
    if (code.replace(/[^A-Z0-9]/gi, '').length !== 8) { B.codeMsg[id] = { ok: false, message: 'The code has 8 characters.' }; MS.render(); return; }
    busy(f.querySelector('button[type="submit"]'), 'Checking…');
    try {
      const r = await B.rpc('confirm_handover', { p_handover: id, p_code: code });
      B.codeMsg[id] = r;
      if (r.ok) { delete B.revealed[id]; U.toast(r.message, 'check'); }
    } catch (e) { B.codeMsg[id] = { ok: false, message: B.msg(e) }; }
    B.drop('ho:' + id); try { await B.refresh(); } catch (e) { /* noted */ } MS.render({ shell: true });
  };
  ACT['ho-approve'] = el => { const id = el.dataset.id; busy(el, 'Approving…'); B.drop('ho:' + id); run(() => B.rpc('decide_handover', { p_handover: id, p_approve: true, p_reason: null }), r => r === 'awaiting_codes' ? 'Approved. That was the last approval, so both codes are issued now.' : 'Approved. Your approval is recorded.'); };
  ACT['ho-object'] = el => reasonForm('Object to this handover', 'Say what is wrong. Your reason goes to MySociety and the committee.', 'Object', 'ho-object', el.dataset.id);
  FORM['ho-object'] = f => {
    const id = f.dataset.id, r = f.elements.reason.value.trim();
    if (r.length < 8) { f.querySelector('.err-msg').hidden = false; f.elements.reason.focus(); return; }
    U.closeSheet(); B.drop('ho:' + id);
    run(() => B.rpc('decide_handover', { p_handover: id, p_approve: false, p_reason: r }), 'Objection recorded. The handover is now with MySociety.');
  };
  function reasonForm(title, intro, btn, form, id, extra) {
    U.sheet(title, '<form data-form="' + form + '" data-id="' + esc(id) + '" class="stack" novalidate><p class="muted">' + esc(intro) + '</p>' + (extra || '') +
      '<label class="field"><span>Reason</span><textarea class="textarea" name="reason" required maxlength="400"></textarea></label><p class="err-msg" hidden>Write at least a few words.</p><button class="btn btn-primary btn-block" type="submit">' + esc(btn) + '</button></form>');
  }

  // Screen 4: start a handover (record the election first if nobody has)
  R['handover-start'] = {
    title: () => 'Start a handover',
    render() {
      const mineNow = myElected();
      if (mineNow.length) {
        const e = mineNow[0].e;
        return page(U.head('Start a handover', 'Election held on ' + esc(U.date(e.held_on)) + '.', '', U.back('handovers')) +
          '<section class="panel"><ul class="rows">' + mineNow.map(x => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(x.label) + '</b><small>' + (x.holds ? 'You already hold this post' : x.handover ? 'Handover ' + esc((H_STATE[x.handover.status] || [x.handover.status])[0].toLowerCase()) : 'Not started') + '</small></div><div class="row-end">' +
            (x.handover ? '<a class="btn btn-ghost btn-sm" href="#handover-' + x.handover.id + '">Open</a>' : x.holds ? '' : '<button class="btn btn-primary btn-sm" data-act="ho-start" data-e="' + x.e.id + '" data-p="' + esc(x.post) + '">Start handover</button>') + '</div></li>').join('') + '</ul></section>' +
          '<p class="faint" style="margin-top:16px">Starting asks every other committee member to approve within 7 days. Then you and the person handing over each get a one-time code.</p>' +
          electionResults(e));
      }
      return page(U.head('Record the election', 'Only someone newly elected can record it. The result document is kept in the society’s files.', '', U.back('handovers')) + electionForm());
    }
  };
  const electionResults = (e) => '<section class="panel pad" style="margin-top:20px"><h2 style="margin-bottom:10px">Result as recorded</h2><dl class="kv">' + (e.election_results || []).map(r => '<dt>' + esc(B.postName(r.post)) + '</dt><dd>' + esc((r.profiles && r.profiles.full_name) || '') + '</dd>').join('') + '</dl></section>';
  ACT['ho-start'] = el => { busy(el, 'Starting…'); run(() => B.rpc('start_handover', { p_election: el.dataset.e, p_post: el.dataset.p }), 'Started. The committee has been asked to approve.', id => { if (id) location.hash = 'handover-' + id; }); };

  const POSTS = ['president', 'vice_president', 'secretary', 'joint_secretary', 'treasurer'];
  function electionForm() {
    // The elected people must be owners. society_owners() gives any member their names and flats, no phone numbers.
    const st = B.get('owners', async () => {
      const rows = await B.rpc('society_owners', { p_society: S.soc().id });
      const seen = {}; return (rows || []).filter(o => !seen[o.profile_id] && (seen[o.profile_id] = 1)).map(o => ({ id: o.profile_id, name: o.full_name, flat: o.flat_no })).sort((a, b) => a.name.localeCompare(b.name));
    });
    if (st.state === 'loading') return loading('Loading the owner list…');
    if (st.state === 'error') return failed(st.error, 'owners');
    const owners = st.data;
    if (!owners.length) return U.note('No owners are on record for this society yet, so nobody can be picked. Ask MySociety.', 'warn', 'info');
    const opt = (sel) => '<option value="">Not filled</option>' + owners.map(o => '<option value="' + o.id + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.name) + (o.flat ? ', ' + esc(o.flat) : '') + '</option>').join('');
    return '<form data-form="election" class="panel pad stack" novalidate><label class="field"><span>Date of the election</span><input class="input" type="date" name="held" required max="' + new Date().toISOString().slice(0, 10) + '"></label>' +
      '<label class="field"><span>Result document</span><input class="input" type="file" name="doc" accept="application/pdf,image/*"><small>The signed result or minutes. PDF or photo.</small></label>' +
      POSTS.map(p => '<label class="field"><span>' + esc(B.postName(p)) + '</span><select class="select" name="p_' + p + '">' + opt(p === 'president' ? '' : '') + '</select></label>').join('') +
      '<p class="err-msg" hidden id="el-err"></p><button class="btn btn-primary" type="submit">Record the election</button></form>';
  }
  FORM.election = async f => {
    const err = f.querySelector('#el-err'), held = f.elements.held.value;
    const results = POSTS.map(p => ({ post: p, profile_id: f.elements['p_' + p].value })).filter(r => r.profile_id);
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    if (!held) return fail('Add the date of the election.');
    if (!results.length) return fail('Pick who was elected to at least one post.');
    const done = busy(f.querySelector('button[type="submit"]'), 'Recording…');
    let path = null;
    try {
      const file = f.elements.doc.files && f.elements.doc.files[0];
      if (file) {
        path = S.soc().id + '/elections/' + held + '-' + Date.now() + '-' + file.name.replace(/[^\w.-]+/g, '-').slice(-60);
        const { error } = await B.client.storage.from('society-docs').upload(path, file, { upsert: false });
        if (error) throw error;
      }
      await B.rpc('record_election', { p_society: S.soc().id, p_held_on: held, p_results: results, p_doc_path: path });
      U.toast('Election recorded. Now start the handover for your post.', 'check');
      await B.refresh(); MS.render({ shell: true });
    } catch (e) { done(); fail(B.msg(e)); }
  };

  /* ======================================================================
     5. MYSOCIETY TEAM: handovers with MySociety, requests to ask and approve
     ====================================================================== */
  const KIND = { new_code: 'Issue a new code', resolve_escalation: 'Resolve: the election is valid, issue codes', confirm_for_party: 'Confirm for a person who can’t enter their code', cancel_handover: 'Cancel the handover' };
  R.team = {
    title: () => 'Handovers and requests',
    render() {
      if (!has('team')) return page(U.head('Handovers and requests') + U.note('Only the MySociety team uses this screen.', '', 'lock'));
      const st = B.get('requests', async () => {
        const { data, error } = await B.client.from('staff_requests').select('*, person:profiles!staff_requests_profile_id_fkey(full_name), asker:profiles!staff_requests_requested_by_fkey(full_name), approver:profiles!staff_requests_approved_by_fkey(full_name)').order('created_at', { ascending: false }).limit(50);
        if (error) throw error; return data || [];
      });
      const hs = S.handovers(), withUs = hs.filter(h => h.status === 'escalated'), open = hs.filter(h => ['awaiting_approvals', 'awaiting_codes', 'escalated'].includes(h.status));
      const hRow = (h) => '<li><a class="row" href="#handover-' + h.id + '"><div class="row-main"><b>' + esc(h.label) + ': ' + esc(h.fromName) + ' to ' + esc(h.toName) + '</b><small>' + esc(h.escalation_reason || 'Started ' + U.date(h.created_at)) + '</small></div><div class="row-end">' + hChip(h.status) + '</div>' + I('chev', 'chev') + '</a></li>';
      let reqs;
      if (st.state === 'loading') reqs = loading('Loading requests…');
      else if (st.state === 'error') reqs = failed(st.error, 'requests');
      else {
        const pending = st.data.filter(q => q.status === 'pending'), past = st.data.filter(q => q.status !== 'pending').slice(0, 8);
        const hName = (id) => { const h = hs.find(x => x.id === id); return h ? h.label + ', ' + h.fromName + ' to ' + h.toName : 'Handover'; };
        const pRow = (q) => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b>' + esc(KIND[q.kind] || q.kind) + (q.person ? ' for ' + esc(q.person.full_name) : '') + '</b><small>' + esc(hName(q.handover_id)) + '. Asked by ' + esc(q.asker ? q.asker.full_name : '') + ', ' + esc(U.dateTime(q.created_at)) + '</small><p style="margin-top:4px">“' + esc(q.reason) + '”</p>' +
          (q.requested_by === me() ? '<p class="faint" style="margin-top:6px">A second team member must approve this.</p>' : '<div class="cluster" style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="sr-yes" data-id="' + q.id + '">Approve</button><button class="btn btn-ghost btn-sm" data-act="sr-no" data-id="' + q.id + '">Reject</button></div>') + '</div></li>';
        const doneRow = (q) => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(KIND[q.kind] || q.kind) + (q.person ? ' for ' + esc(q.person.full_name) : '') + '</b><small>' + (q.status === 'done' ? 'Done' : 'Rejected') + ' by ' + esc(q.approver ? q.approver.full_name : '') + ', ' + esc(q.decided_at ? U.dateTime(q.decided_at) : '') + '. Asked by ' + esc(q.asker ? q.asker.full_name : '') + '</small></div></li>';
        reqs = '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>Waiting for a second person, ' + pending.length + '</h2></div>' + (pending.length ? '<ul class="rows">' + pending.map(pRow).join('') + '</ul>' : U.empty('check', 'Nothing waiting', 'Requests from a team member appear here for someone else to approve.')) + '</section>' +
          (past.length ? '<section class="panel"><div class="panel-h"><h2>Decided</h2></div><ul class="rows">' + past.map(doneRow).join('') + '</ul></section>' : '');
      }
      const ask = open.length ? '<form data-form="sr-ask" class="panel pad stack" novalidate><h2>Ask for an action</h2><p class="faint">One team member asks; a different one approves. The whole committee is told.</p>' +
        '<label class="field"><span>Handover and person</span><select class="select" name="who" required>' + open.map(h => ['from', 'to'].map(k => '<option value="' + h.id + '|' + h[k + '_profile'] + '">' + esc(h.label) + ': ' + esc(h[k + 'Name']) + (k === 'from' ? ' (outgoing)' : ' (incoming)') + '</option>').join('')).join('') + '</select></label>' +
        '<label class="field"><span>Action</span><select class="select" name="kind">' + Object.keys(KIND).map(k => '<option value="' + k + '">' + esc(KIND[k]) + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>Reason</span><textarea class="textarea" name="reason" required maxlength="400" placeholder="For example: phone lost, confirmed by video call with the secretary present"></textarea></label><p class="err-msg" hidden>Write the reason; the committee sees it.</p><button class="btn btn-primary" type="submit">Ask a second team member</button></form>' : '';
      return page(U.head('Handovers and requests', 'Handovers sent to MySociety, and requests that need a second team member.') +
        '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>With MySociety, ' + withUs.length + '</h2></div>' + (withUs.length ? '<ul class="rows">' + withUs.map(hRow).join('') + '</ul>' : U.empty('check', 'None right now', 'An objection or 7 days without an answer sends a handover here.')) + '</section>' +
        '<div class="home-grid" style="margin-top:0"><div class="stack">' + reqs + '</div><div class="stack">' + ask +
        (open.length ? '<section class="panel"><div class="panel-h"><h2>All open handovers</h2></div><ul class="rows">' + open.map(hRow).join('') + '</ul></section>' : '') + '</div></div>');
    }
  };
  FORM['sr-ask'] = f => {
    const [hid, pid] = f.elements.who.value.split('|'), kind = f.elements.kind.value, reason = f.elements.reason.value.trim();
    if (reason.length < 8) { f.querySelector('.err-msg').hidden = false; f.elements.reason.focus(); return; }
    busy(f.querySelector('button[type="submit"]'), 'Sending…'); B.drop('requests'); B.drop('ho:' + hid);
    run(() => B.rpc('staff_request', { p_kind: kind, p_handover: hid, p_profile: ['resolve_escalation', 'cancel_handover'].includes(kind) ? null : pid, p_reason: reason }), 'Asked. A second team member must approve it.');
  };
  ACT['sr-yes'] = el => { busy(el, 'Approving…'); B.drop('requests'); B.drop('ho:'); run(() => B.rpc('staff_decide', { p_request: el.dataset.id, p_approve: true, p_note: null }), 'Done. The committee has been told.'); };
  ACT['sr-no'] = el => reasonForm('Reject this request', 'The team member who asked sees your note.', 'Reject', 'sr-no', el.dataset.id);
  FORM['sr-no'] = f => { const n = f.elements.reason.value.trim(); if (n.length < 8) { f.querySelector('.err-msg').hidden = false; return; } U.closeSheet(); B.drop('requests'); run(() => B.rpc('staff_decide', { p_request: f.dataset.id, p_approve: false, p_note: n }), 'Rejected, with your note.'); };

  /* ======================================================================
     6. PAY MAINTENANCE BY UPI (from the flat statement)
     ====================================================================== */
  const payOf = (dueId) => S.payments().filter(p => p.due_id === dueId).sort((a, b) => String(b.created_at).localeCompare(a.created_at));
  const dueState = (d) => { const ps = payOf(d.id); return ps.find(p => p.status === 'matched') || ps.find(p => p.status === 'awaiting_match') || ps.find(p => p.status === 'rejected') || ps[0] || null; };
  const baseStatement = R.statement;
  R.statement = {
    title: baseStatement.title,
    render() {
      const soc = S.soc(), f = S.myFlat(soc);
      if (!f) return baseStatement.render();
      const dues = S.dues().filter(d => d.flat_id === f.flatId).sort((a, b) => b.period_start.localeCompare(a.period_start));
      const owing = dues.filter(d => { const p = dueState(d); return !p || !['matched', 'awaiting_match'].includes(p.status); }).reduce((a, d) => a + d.amount, 0);
      const row = (d) => {
        const p = dueState(d); let end, line;
        if (p && p.status === 'matched') { end = '<span class="q-ok">Paid</span>'; line = 'Receipt ' + esc(p.receipt_no || '') + ', ' + esc(U.date(p.matched_at)) + '. <button class="link-btn" data-act="pay-info" data-id="' + p.id + '">See payment</button>'; }
        else if (p && p.status === 'awaiting_match') { end = '<span class="muted">Waiting for the bank</span>'; line = 'Paid ' + esc(U.date(p.utr_at)) + ', UTR ' + esc(p.utr) + '. The accountant matches it to the bank statement.'; }
        else { end = f.kind === 'family' ? '' : '<button class="btn btn-primary btn-sm" data-act="pay-due" data-id="' + d.id + '">Pay ' + U.inr(d.amount) + '</button>'; line = (p && p.status === 'rejected' ? '<span style="color:var(--bad)">Last payment not accepted: ' + esc(p.reject_reason || '') + '.</span> ' : '') + 'Due ' + esc(U.date(d.due_on)) + '. ' + esc(d.ref); }
        return '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-ico">' + I(p && p.status === 'matched' ? 'check' : 'bill') + '</div><div class="row-main"><b>' + esc(d.label) + ', ' + U.inr(d.amount) + '</b><small>' + line + '</small></div><div class="row-end">' + end + '</div></li>';
      };
      return page(U.head(t('nav.statement'), esc(t('home.flat', { f: f.flat })) + '. ' + esc(t('stmt.rate', { a: (f.sqft || 0).toLocaleString('en-IN'), r: soc.rate.toFixed(2) })), '', U.back('more')) +
        '<div class="panel pad" style="margin-bottom:20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div style="flex:1"><span class="faint">' + esc(t('stmt.dues')) + '</span><p style="font-family:var(--font-display);font-size:var(--fs-num)" class="num">' + U.inr(owing) + '</p></div>' + (owing <= 0 ? '<span class="chip ok settled">' + esc(t('stmt.none')) + '</span>' : '') + '</div>' +
        '<section class="panel">' + (dues.length ? '<ul class="rows">' + dues.map(row).join('') + '</ul>' : U.empty('bill', 'No bills yet', 'Maintenance bills for your flat appear here when the society issues them.')) + '</section>' +
        '<p class="faint" style="margin-top:16px">You pay the society’s own UPI ID. The money goes straight to the society’s bank account; MySociety never holds it.</p>');
    }
  };
  B.pay = {};   // dueId -> { start, status, err }
  ACT['pay-due'] = async el => {
    const d = S.dues().find(x => x.id === el.dataset.id); if (!d) return;
    const done = busy(el, 'Opening…');
    try { B.pay[d.id] = { start: await B.rpc('start_upi_payment', { p_due: d.id }) }; paySheet(d); }
    catch (e) { U.toast(B.msg(e), 'info'); }
    done();
  };
  const upiLink = (s) => 'upi://pay?pa=' + encodeURIComponent(s.vpa || '') + '&pn=' + encodeURIComponent(s.payee || '') + '&am=' + encodeURIComponent(s.amount + '.00') + '&cu=INR&tn=' + encodeURIComponent(s.note || '') + '&tr=' + encodeURIComponent(s.ref || '');
  const qrSvg = (text) => { if (!window.qrcode) return ''; const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true, alt: 'UPI QR code', title: 'Scan with any UPI app' }); };
  function paySheet(d) {
    const st = B.pay[d.id], s = st.start, phone = matchMedia('(pointer: coarse)').matches;
    const demo = /@demo$/i.test(s.vpa || '');
    let body = '<dl class="kv"><dt>Amount</dt><dd class="num"><b>' + U.inr(s.amount) + '</b></dd><dt>For</dt><dd>' + esc(s.note) + '</dd><dt>Pay to</dt><dd>' + esc(s.payee || '') + '<br><span class="num">' + esc(s.vpa || 'No UPI ID on record') + '</span></dd><dt>Reference</dt><dd class="num">' + esc(s.ref) + '</dd></dl>';
    if (st.status === 'awaiting_match') body += U.note('Paid. Waiting for the bank match. You’ll get a receipt number once the accountant matches it to the bank statement.', 'ok', 'check');
    else if (st.status === 'matched') body += U.note('Paid and matched to the bank. Your receipt is on the statement.', 'ok', 'check');
    else {
      if (!s.vpa) body += U.note('The society hasn’t added its UPI ID yet. Ask the treasurer.', 'warn', 'info');
      else {
        body += phone ? '<a class="btn btn-primary btn-block" href="' + esc(upiLink(s)) + '">Open UPI app</a>'
          : '<figure class="upi-qr">' + qrSvg(upiLink(s)) + '<figcaption class="faint">Scan with any UPI app on your phone</figcaption></figure>';
        if (demo) body += U.note('Demo UPI ID: it ends in @demo, which no UPI app accepts, so no money can move. To try the next step, type any 12 digits as the UTR.', '', 'info');
      }
      body += '<form data-form="pay-utr" data-id="' + d.id + '" class="stack" novalidate><label class="field"><span>Enter the 12-digit UTR from your UPI app</span><input class="input num" name="utr" inputmode="numeric" autocomplete="off" maxlength="14" required aria-describedby="utr-help"><small id="utr-help">In your UPI app, open the payment’s details. It may be called UTR, UPI reference or transaction ID.</small></label>' +
        (st.err ? '<p class="err-msg" role="alert">' + esc(st.err) + '</p>' : '') + '<button class="btn btn-primary btn-block" type="submit">I’ve paid</button></form>';
    }
    U.sheet('Pay maintenance', '<div class="stack">' + body + '</div>');
  }
  FORM['pay-utr'] = async f => {
    const d = S.dues().find(x => x.id === f.dataset.id), st = B.pay[f.dataset.id];
    const utr = f.elements.utr.value.replace(/\D/g, '');
    if (utr.length !== 12) { st.err = 'The UTR has 12 digits.'; paySheet(d); return; }
    busy(f.querySelector('button[type="submit"]'), 'Recording…');
    try { const r = await B.rpc('submit_utr', { p_payment: st.start.payment_id, p_utr: utr }); st.status = r.status; st.err = ''; }
    catch (e) { st.err = B.msg(e); }
    paySheet(d);
    try { await B.reloadMoney(); } catch (e) { /* noted */ }
    MS.render();
  };
  ACT['pay-info'] = el => {
    const p = S.payments().find(x => x.id === el.dataset.id); if (!p) return;
    const line = S.bankLines().find(l => l.payment_id === p.id) || S.bankLines().find(l => p.utr && l.utr === p.utr);
    U.sheet('Payment ' + p.ref, '<dl class="kv"><dt>Flat</dt><dd>' + esc(p.flat) + '</dd><dt>Amount</dt><dd class="num">' + U.inr(p.amount) + '</dd><dt>Status</dt><dd>' + esc({ started: 'Started, no UTR yet', awaiting_match: 'Waiting for the bank', matched: 'Matched to the bank', rejected: 'Not accepted' }[p.status] || p.status) + '</dd>' +
      (p.utr ? '<dt>UTR</dt><dd class="num">' + esc(p.utr) + '</dd>' : '') + (p.utr_at ? '<dt>Paid on</dt><dd>' + esc(U.dateTime(p.utr_at)) + '</dd>' : '') + (p.receipt_no ? '<dt>Receipt</dt><dd class="num">' + esc(p.receipt_no) + '</dd>' : '') + (p.reject_reason ? '<dt>Reason</dt><dd>' + esc(p.reject_reason) + '</dd>' : '') +
      (line ? '<dt>Bank line</dt><dd><button class="link-btn" data-act="bank-info" data-id="' + line.id + '">' + esc(U.date(line.value_date)) + ', ' + U.inr(line.amount) + '</button></dd>' : '') + '</dl>');
  };
  ACT['bank-info'] = el => {
    const l = S.bankLines().find(x => x.id === el.dataset.id); if (!l) return;
    const p = l.payment_id && S.payments().find(x => x.id === l.payment_id);
    U.sheet('Bank line', '<dl class="kv"><dt>Date</dt><dd>' + esc(U.date(l.value_date)) + '</dd><dt>Amount</dt><dd class="num">' + U.inr(l.amount) + '</dd>' + (l.utr ? '<dt>UTR</dt><dd class="num">' + esc(l.utr) + '</dd>' : '') + '<dt>Narration</dt><dd>' + esc(l.narration || '') + '</dd><dt>Imported</dt><dd>' + esc(U.dateTime(l.imported_at)) + '</dd><dt>Matched to</dt><dd>' + (p ? '<button class="link-btn" data-act="pay-info" data-id="' + p.id + '">Payment ' + esc(p.ref) + ', ' + esc(p.flat) + '</button>' : 'Nothing yet') + '</dd></dl>');
  };

  /* ======================================================================
     7. COLLECTIONS (treasurer and accountant)
     ====================================================================== */
  R.collections = {
    title: () => 'Collections',
    render() {
      if (!finance()) return page(U.head('Collections') + U.note('Collections are for the treasurer and the accountant. Every owner sees the totals on the Money page.', '', 'lock'));
      const dues = S.dues(), pays = S.payments(), lines = S.bankLines();
      const dueIds = new Set(dues.map(d => d.id));
      const cur = pays.filter(p => dueIds.has(p.due_id));
      const matched = cur.filter(p => p.status === 'matched'), waiting = pays.filter(p => p.status === 'awaiting_match');
      const settled = new Set(cur.filter(p => ['matched', 'awaiting_match'].includes(p.status)).map(p => p.due_id));
      const unpaid = dues.filter(d => !settled.has(d.id));
      const sum = (l) => l.reduce((a, p) => a + p.amount, 0);
      const period = dues[0] ? esc(dues[0].label) : 'this period';
      const src = (k, v) => '<button class="src" data-act="col-list" data-k="' + k + '">' + v + '</button>';
      const r = B.importResult;
      const row = (p) => {
        const line = lines.find(l => l.utr && l.utr === p.utr && !l.payment_id), differs = line && line.amount !== p.amount;
        return '<tr' + (differs ? ' class="q-flag"' : '') + '><td data-label="Flat"><b>' + esc(p.flat) + '</b></td><td data-label="Amount" class="num r"><button class="src" data-act="pay-info" data-id="' + p.id + '">' + U.inr(p.amount) + '</button>' + (differs ? '<small class="q-bad">Bank shows <button class="link-btn" data-act="bank-info" data-id="' + line.id + '">' + U.inr(line.amount) + '</button></small>' : '') + '</td>' +
          '<td data-label="UTR" class="num">' + esc(p.utr || '') + '</td><td data-label="Waiting" class="num r">' + daysSince(p.utr_at || p.created_at) + ' day' + (daysSince(p.utr_at || p.created_at) === 1 ? '' : 's') + '</td>' +
          '<td data-label="" class="q-dec"><div class="q-acts"><button class="btn btn-ghost btn-sm" data-act="col-reject" data-id="' + p.id + '">Reject</button><button class="btn btn-primary btn-sm" data-act="col-match" data-id="' + p.id + '">Match</button></div></td></tr>';
      };
      const free = lines.filter(l => !l.payment_id);
      return page('<div class="pg-head"><h1>Collections</h1><p class="lede">' + period + '. ' + src('matched', U.inr(sum(matched))) + ' matched, ' + src('waiting', U.inr(sum(waiting))) + ' waiting for the bank, ' + src('unpaid', unpaid.length.toLocaleString('en-IN')) + ' flat' + (unpaid.length === 1 ? '' : 's') + ' not yet paid.</p></div>' +
        '<section class="panel pad stack" style="margin-bottom:20px"><h2>Import the bank statement</h2><p class="faint">A CSV from the society’s bank with date, amount, UTR and narration. Lines already imported are skipped. Payments whose UTR and amount match are matched straight away.</p>' +
        '<div class="cluster"><label class="btn btn-primary">' + I('upload') + 'Choose a CSV file<input type="file" accept=".csv,text/csv" data-col-csv hidden></label><button class="btn btn-ghost" data-act="col-demo">Use the demo statement</button></div>' +
        (r ? U.note(esc(r.imported + ' line' + (r.imported === 1 ? '' : 's') + ' imported' + (r.skipped ? ', ' + r.skipped + ' already there' : '') + '. ' + r.matched + ' payment' + (r.matched === 1 ? '' : 's') + ' matched.' + (r.amount_differs ? ' ' + r.amount_differs + ' payment' + (r.amount_differs === 1 ? '’s amount differs' : 's’ amounts differ') + ' from the bank: check below.' : '')), r.amount_differs ? 'warn' : 'ok', 'check') : '') + '</section>' +
        '<section class="panel q-panel" style="margin-bottom:20px"><div class="panel-h"><h2>Waiting for the bank, ' + waiting.length + '</h2></div>' +
        (waiting.length ? '<table class="q-table"><thead><tr><th>Flat</th><th class="r">Amount</th><th>UTR</th><th class="r">Waiting</th><th></th></tr></thead><tbody>' + waiting.map(row).join('') + '</tbody></table>' : U.empty('check', 'Nothing waiting', 'Payments appear here when a resident enters their UTR.')) + '</section>' +
        (free.length ? '<section class="panel"><div class="panel-h"><h2>Bank lines not matched to a payment, ' + free.length + '</h2></div><ul class="rows">' + free.map(l => '<li><button class="row" data-act="bank-info" data-id="' + l.id + '"><div class="row-main"><b>' + esc(l.narration || 'Bank credit') + '</b><small>' + esc(U.date(l.value_date)) + (l.utr ? '. UTR ' + esc(l.utr) : '') + '</small></div><div class="row-end num">' + U.inr(l.amount) + '</div></button></li>').join('') + '</ul></section>' : ''));
    }
  };
  ACT['col-list'] = el => {
    const k = el.dataset.k, dueIds = new Set(S.dues().map(d => d.id));
    const pays = S.payments().filter(p => k === 'waiting' ? p.status === 'awaiting_match' : dueIds.has(p.due_id) && p.status === 'matched');
    if (k === 'unpaid') {
      const settled = new Set(S.payments().filter(p => ['matched', 'awaiting_match'].includes(p.status)).map(p => p.due_id));
      const list = S.dues().filter(d => !settled.has(d.id)).sort((a, b) => a.flat.localeCompare(b.flat, 'en', { numeric: true }));
      U.sheet('Not yet paid, ' + list.length, '<p class="faint" style="margin-bottom:10px">' + U.inr(list.reduce((a, d) => a + d.amount, 0)) + ' in all.</p><ul class="rows" style="margin:0 -24px">' + list.map(d => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(d.flat) + '</b><small>' + esc(d.ref) + '</small></div><div class="row-end num">' + U.inr(d.amount) + '</div></li>').join('') + '</ul>');
      return;
    }
    U.sheet(k === 'waiting' ? 'Waiting for the bank' : 'Matched', '<ul class="rows" style="margin:0 -24px">' + pays.map(p => '<li><button class="row" data-act="pay-info" data-id="' + p.id + '"><div class="row-main"><b>' + esc(p.flat) + '</b><small>' + (p.receipt_no ? 'Receipt ' + esc(p.receipt_no) : 'UTR ' + esc(p.utr || '')) + '</small></div><div class="row-end num">' + U.inr(p.amount) + '</div></button></li>').join('') + '</ul>');
  };
  // Bank CSV: date, amount, utr, narration (headers in any order)
  function importCsv(text) {
    const rows = U.parseCsv(text); if (rows.length < 2) { U.toast('That file has no rows.', 'info'); return; }
    const head = rows[0].map(h => h.trim().toLowerCase());
    const col = (re) => head.findIndex(h => re.test(h));
    const ci = { date: col(/date/), amount: col(/amount|credit/), utr: col(/utr|ref/), narration: col(/narration|description|particular/) };
    if (ci.date < 0 || ci.amount < 0) { U.toast('The file needs a date and an amount column.', 'info'); return; }
    const lines = rows.slice(1).map(r => ({ date: (r[ci.date] || '').trim(), amount: +String(r[ci.amount] || '').replace(/[^\d.]/g, ''), utr: ci.utr >= 0 ? (r[ci.utr] || '').trim() : '', narration: ci.narration >= 0 ? (r[ci.narration] || '').trim() : '' })).filter(l => l.date && l.amount > 0);
    const total = lines.reduce((a, l) => a + l.amount, 0);
    U.sheet('Import the bank statement', '<div class="stack"><p>' + lines.length + ' credit line' + (lines.length === 1 ? '' : 's') + ', ' + U.inr(total) + ' in all, ' + lines.filter(l => l.utr).length + ' with a UTR.</p><table class="q-table"><tbody>' + lines.map(l => '<tr><td>' + esc(U.date(l.date, { day: 'numeric', month: 'short' })) + '</td><td>' + esc(l.narration) + '</td><td class="num r">' + U.inr(l.amount) + '</td></tr>').join('') + '</tbody></table><button class="btn btn-primary btn-block" data-act="col-import">Import ' + lines.length + ' line' + (lines.length === 1 ? '' : 's') + '</button></div>');
    B.pendingImport = lines;
  }
  document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.colCsv != null && el.files && el.files[0]) { el.files[0].text().then(importCsv); el.value = ''; } });
  ACT['col-demo'] = el => { const done = busy(el, 'Loading…'); fetch('demo/bank-statement-dec-2026.csv', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('The demo statement is missing.'); return r.text(); }).then(importCsv, e => U.toast(B.msg(e), 'info')).then(done); };
  ACT['col-import'] = el => { busy(el, 'Importing…'); const lines = B.pendingImport || []; run(() => B.rpc('import_bank_lines', { p_society: S.soc().id, p_lines: lines }), null, r => { B.importResult = r; B.pendingImport = null; U.closeSheet(); }); };
  ACT['col-match'] = el => {
    const p = S.payments().find(x => x.id === el.dataset.id), free = S.bankLines().filter(l => !l.payment_id).sort((a, b) => (b.utr === p.utr) - (a.utr === p.utr) || Math.abs(a.amount - p.amount) - Math.abs(b.amount - p.amount));
    U.sheet('Match ' + p.flat + ', ' + U.inr(p.amount), '<p class="muted" style="margin-bottom:12px">Pick the bank line for this payment. UTR ' + esc(p.utr) + '.</p>' + (free.length ? '<ul class="rows" style="margin:0 -24px">' + free.map(l => '<li><button class="row" data-act="col-match-go" data-p="' + p.id + '" data-l="' + l.id + '"><div class="row-main"><b>' + esc(l.narration || 'Bank credit') + '</b><small>' + esc(U.date(l.value_date)) + (l.utr ? '. UTR ' + esc(l.utr) + (l.utr === p.utr ? ', same UTR' : '') : '') + '</small></div><div class="row-end num"' + (l.amount !== p.amount ? ' style="color:var(--bad)"' : '') + '>' + U.inr(l.amount) + '</div></button></li>').join('') + '</ul>' : U.empty('file', 'No bank lines to match', 'Import the bank statement first.')));
  };
  ACT['col-match-go'] = el => { U.closeSheet(); run(() => B.rpc('match_payment', { p_payment: el.dataset.p, p_line: el.dataset.l }), 'Matched. The receipt is issued and the books are updated.'); };
  ACT['col-reject'] = el => reasonForm('Reject this payment', 'The resident sees your reason, so say what they should do, for example pay the ₹50 difference.', 'Reject the payment', 'col-reject', el.dataset.id);
  FORM['col-reject'] = f => { const r = f.elements.reason.value.trim(); if (r.length < 8) { f.querySelector('.err-msg').hidden = false; return; } U.closeSheet(); run(() => B.rpc('reject_payment', { p_payment: f.dataset.id, p_reason: r }), 'Rejected. The resident has been told why.'); };

  /* ======================================================================
     8. LOG CHECK (Society page, every member)
     ====================================================================== */
  // How a MySociety request reads in the log: as an ask ("asked to …") and once done ("MySociety …")
  const ASK = { new_code: 'issue a new code', resolve_escalation: 'resolve the objection and issue codes', confirm_for_party: 'confirm the handover', cancel_handover: 'cancel the handover' };
  const DONE = { new_code: 'issued a new code', resolve_escalation: 'resolved the objection and issued codes', confirm_for_party: 'confirmed the handover', cancel_handover: 'cancelled the handover' };
  const say = (e) => {
    const d = e.details || {}, who = e.actor_name || 'MySociety';
    const inr = (n) => n != null ? U.inr(n) : '';
    switch (e.action) {
      case 'election.recorded': return who + ' recorded the election held on ' + (d.held_on ? U.date(d.held_on) : '') + '.';
      case 'handover.started': return who + ' started the ' + B.postName(d.post) + ' handover, ' + (d.from || '') + ' to ' + (d.to || '') + '.';
      case 'handover.approved': case 'handover.approve': return who + ' approved the handover.';
      case 'handover.objected': case 'handover.object': return who + ' objected to the handover' + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'handover.codes_issued': return 'Both handover codes were issued.';
      case 'handover.code_opened': return who + ' opened their handover code.';
      case 'handover.code_wrong': return who + ' entered a wrong code. ' + (d.tries_left == null ? '' : d.tries_left <= 0 ? 'The code is now locked.' : d.tries_left + (d.tries_left === 1 ? ' try left.' : ' tries left.'));
      case 'handover.confirmed': return who + ' confirmed the handover with their code.';
      case 'handover.completed': return 'The ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover completed' + (d.to ? ': ' + d.to + ' now holds the post.' : '.');
      case 'handover.escalated': return 'The handover went to MySociety' + (d.reason ? ' (' + d.reason + ').' : '.');
      case 'mysociety.requested': return who + ' (MySociety) asked to ' + (ASK[d.kind] || String(d.kind || '').replace(/_/g, ' ')) + (d.for ? ' for ' + d.for : '') + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'mysociety.rejected': return who + ' (MySociety) turned down a request to ' + (ASK[d.kind] || String(d.kind || '').replace(/_/g, ' ')) + (d.note ? ': “' + d.note + '”' : '.');
      case 'ledger.reversed': return who + ' reversed a ledger entry of ' + inr(d.amount) + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'payment.started': return who + ' started a UPI payment of ' + inr(d.amount) + '.';
      case 'payment.utr_submitted': return who + ' entered the UTR for ' + inr(d.amount) + '.';
      case 'payment.matched': return 'A payment of ' + inr(d.amount) + ' was matched to the bank' + (d.receipt ? ', receipt ' + d.receipt : '') + '.';
      case 'payment.rejected': return who + ' rejected a payment' + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'bank.imported': return who + ' imported ' + (d.lines || 0) + ' bank lines; ' + (d.matched || 0) + ' payments matched.';
      case 'bill.approve': return who + ' approved ' + (d.vendor || 'a bill') + ', ' + inr(d.amount) + '.';
      case 'bill.hold': return who + ' held ' + (d.vendor || 'a bill') + ', ' + inr(d.amount) + (d.note ? ': “' + d.note + '”' : '.');
      default:
        if (/^mysociety\./.test(e.action)) return 'MySociety ' + (DONE[e.action.slice(10)] || e.action.slice(10).replace(/_/g, ' ')) + (d.for ? ' for ' + d.for : '') + '. Asked by ' + (d.asked_by || '?') + ', approved by ' + (d.approved_by || '?') + '.';
        return who + ': ' + e.action.replace(/[._]/g, ' ') + '.';
    }
  };
  R.log = {
    title: () => 'Society log',
    render() {
      const soc = S.soc();
      const chain = B.get('chain', () => B.rpc('verify_audit_chain', { p_society: soc.id }));
      const last = B.get('auditlog', async () => {
        const { data, error } = await B.client.from('audit_log').select('id, at, actor_name, action, entity, entity_id, details, hash').eq('society_id', soc.id).order('id', { ascending: false }).limit(20);
        if (error) throw error; return data || [];
      });
      let top;
      if (chain.state === 'loading') top = loading('Checking every entry…');
      else if (chain.state === 'error') top = failed(chain.error, 'chain');
      else {
        const c = chain.data, fp = c.latest_fingerprint || '';
        top = c.ok
          ? '<section class="hero-card money-sentence ok"><p class="sentence">' + I('check') + 'Society log: ' + c.checked.toLocaleString('en-IN') + ' entr' + (c.checked === 1 ? 'y' : 'ies') + ', unbroken.</p><p class="sub">Latest fingerprint <span class="num" title="' + esc(fp) + '">' + esc(fp.slice(0, 4) + '…' + fp.slice(-4)) + '</span>. Each entry carries the fingerprint of the one before it, so changing, removing or reordering any entry breaks the chain.</p></section>'
          : U.note('The log is broken at entry ' + esc(c.broken_at) + (c.action ? ' (' + esc(c.action) + ', ' + esc(U.dateTime(c.broken_entry_time)) + ')' : '') + '. Entries from there on can’t be trusted until MySociety checks them. ' + c.checked + ' entries before it are intact.', 'bad', 'info');
      }
      const rows = last.state === 'ok' ? (last.data.length ? '<ul class="rows">' + last.data.map(e => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b style="font-weight:500">' + esc(say(e)) + '</b><small>' + esc(U.dateTime(e.at)) + '. Entry ' + e.id + ', fingerprint <span class="num">' + esc((e.hash || '').slice(0, 8)) + '</span></small></div></li>').join('') + '</ul>' : U.empty('log', 'No entries yet', 'Every action in the app adds an entry here.'))
        : last.state === 'error' ? failed(last.error, 'auditlog') : loading('Loading the latest entries…');
      return page(U.head('Society log', 'Every action in ' + esc(soc.name) + ' is written here, in order. Anyone in the society can check that nothing was changed.', '', U.back('society')) +
        '<div style="margin-bottom:12px">' + top + '</div><div class="cluster" style="margin-bottom:24px"><button class="btn btn-ghost" data-act="log-check">' + I('reset') + 'Check again</button></div>' +
        '<section class="panel"><div class="panel-h"><h2>Latest 20 entries</h2></div>' + rows + '</section>');
    }
  };
  ACT['log-check'] = () => { B.drop('chain'); B.drop('auditlog'); MS.render(); };

  /* ---------- the ledger from the database: money in, money out, running balance, who checked ---------- */
  const offlineLedger = MS.ledger;
  MS.ledger = (soc, m) => {
    const all = S.ledgerEntries(); if (!all.length) return offlineLedger(soc, m);
    const months = all.map(e => e.entry_date.slice(0, 7)), mo = months.includes(m) ? m : months[months.length - 1];
    let bal = all.filter(e => e.entry_date.slice(0, 7) < mo && e.account === 'maintenance').reduce((a, e) => a + (e.direction === 'in' ? 1 : -1) * Number(e.amount), 0);
    const open = bal, list = all.filter(e => e.entry_date.slice(0, 7) === mo);
    let tin = 0, tout = 0;
    const part = (e) => {
      const txt = (e.reverses ? 'Reversal: ' : '') + e.memo + (e.account === 'sinking' ? ' (sinking fund)' : '');
      if (e.source_type === 'bill' && e.source_id) return '<a href="#bill-' + esc(e.source_id) + '">' + esc(txt) + '</a>';
      if (e.source_type === 'payment' && e.source_id && S.payments().some(p => p.id === e.source_id)) return '<button class="src" data-act="pay-info" data-id="' + esc(e.source_id) + '">' + esc(txt) + '</button>';
      return esc(txt);
    };
    const tr = list.map(e => {
      const amt = Number(e.amount), inn = e.direction === 'in' ? amt : 0, out = e.direction === 'out' ? amt : 0;
      if (e.account === 'maintenance') bal += inn - out;
      tin += inn; tout += out;
      return '<tr><td class="l-date">' + esc(shortDate(e.entry_date)) + '</td><td class="l-part">' + part(e) + (e.sub ? '<small>' + esc(e.sub) + '</small>' : '') + '</td><td class="num r">' + (inn ? U.inr(inn) : '') + '</td><td class="num r">' + (out ? U.inr(out) : '') + '</td><td class="num r l-bal' + (bal < 0 ? ' neg' : '') + '">' + (bal < 0 ? '−' : '') + U.inr(Math.abs(bal)) + '</td><td class="l-chk">' + (e.checked_by ? '<span class="tick">✓</span> ' + esc(e.checked_by) : '') + '</td></tr>';
    }).join('');
    return '<section class="panel ledger"><div class="panel-h"><h2>' + esc(t('led.title', { m: U.monthName(mo) })) + '</h2></div><p class="panel-note">From the society’s books in the database. Entries are never edited; a correction is a reversal entry. <a href="#log">Check the log</a>.</p>' +
      '<div class="ledger-scroll"><table class="ledger-t"><thead><tr><th class="l-date">' + esc(t('led.date')) + '</th><th>' + esc(t('led.part')) + '</th><th class="r">' + esc(t('led.in')) + '</th><th class="r">' + esc(t('led.out')) + '</th><th class="r">' + esc(t('led.bal')) + '</th><th class="l-chk">' + esc(t('led.chk')) + '</th></tr></thead><tbody>' +
      (open ? '<tr><td class="l-date"></td><td class="l-part">Brought forward</td><td></td><td></td><td class="num r l-bal">' + U.inr(open) + '</td><td></td></tr>' : '') + tr +
      '</tbody><tfoot><tr><td class="l-date"></td><td>' + esc(t('led.total')) + '</td><td class="num r">' + U.inr(tin) + '</td><td class="num r">' + U.inr(tout) + '</td><td class="num r l-bal' + (bal < 0 ? ' neg' : '') + '">' + (bal < 0 ? '−' : '') + U.inr(Math.abs(bal)) + '</td><td class="l-chk"></td></tr></tfoot></table></div></section>';
  };

  /* ---------- where people find the new screens ---------- */
  // Society page: links to handovers and the log
  const baseSociety = R['society-'].render;
  R['society-'].render = (id) => baseSociety(id).replace('<div class="bill-grid">', '<section class="panel" style="margin-bottom:24px"><ul class="rows"><li><a class="row" href="#handovers"><div class="row-ico">' + I('shield') + '</div><div class="row-main"><b>Committee handovers</b><small>' + S.handovers().filter(h => !['completed', 'cancelled'].includes(h.status)).length + ' in progress</small></div>' + I('chev', 'chev') + '</a></li><li><a class="row" href="#log"><div class="row-ico">' + I('log') + '</div><div class="row-main"><b>Society log</b><small>Check that no record was changed</small></div>' + I('chev', 'chev') + '</a></li></ul></section><div class="bill-grid">');
  // Owner home: handover steps waiting on me go first in "What needs you"
  const baseHome2 = R.home.render;
  R.home.render = (p) => {
    const html = baseHome2(p), todo = B.handoverTodo();
    if (!todo.length) return html;
    return html.replace('<nav class="needs">', '<nav class="needs">' + todo.map(x => '<a href="#' + x.href + '" class="attn"><b>' + esc(x.title) + '</b><small>' + esc(x.sub) + '</small><span class="go" aria-hidden="true">' + I('chev') + '</span></a>').join(''));
  };
  // Today (committee roles): the same, as urgent to-dos
  const baseToday = R.today.render;
  R.today.render = (p) => {
    const html = baseToday(p), todo = B.handoverTodo();
    if (!todo.length) return html;
    const list = todo.map(x => '<a class="todo urgent" href="#' + x.href + '"><span class="when">Now</span><span class="what"><b>' + esc(x.title) + '</b><small>' + esc(x.sub) + '</small></span><span class="go" aria-hidden="true">' + I('chev') + '</span></a>').join('');
    return html.includes('<nav class="todos">') ? html.replace('<nav class="todos">', '<nav class="todos">' + list) : html.replace(/<div class="empty">[\s\S]*?<\/div><\/section>/, '<nav class="todos">' + list + '</nav></section>');
  };
})();
