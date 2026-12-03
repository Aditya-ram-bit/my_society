/* Screens that need the live database (docs/backend-v1.md, section 8): phone sign-in, committee handover
   (tracker with the one-press Hand over, start), MySociety desk with settings, fingerprint card on More, payment page, UPI payment, collections, and the log check.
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
  const LIVE = { handovers: 'Committee handovers', 'handover-': 'Handover', 'handover-start': 'Start a handover', team: 'MySociety desk', collections: 'Collections', log: 'Society log', 'payment-': 'Payment' };

  /* Offline: the new screens say plainly that they read the live database */
  if (!B.online) {
    Object.keys(LIVE).forEach(k => { R[k] = { title: () => LIVE[k], render: () => page(U.head(LIVE[k]) + U.note('This screen reads the live database. Turn it on in More, under Demo controls.', '', 'info')) }; });
    return;
  }

  /* ---------- navigation: the screens each role needs ---------- */
  Object.assign(MS.NAV_LABEL, { handovers: ['Handovers', 'shield'], collections: ['Collections', 'money'], log: ['Society log', 'log'], team: ['Desk', 'shield'] });
  const N = MS.NAV;
  N.committee = { tabs: ['today', 'handovers', 'money', 'log', 'more'], side: [['', ['today', 'handovers', 'money', 'bills', 'assistant']], ['Society', ['society', 'log', 'proposals', 'meetings', 'notices']]] };
  N.accountant = { tabs: ['collections', 'money', 'bills', 'log', 'more'], side: [['', ['collections', 'money', 'bills', 'documents', 'assistant']], ['Society', ['society', 'log']]] };
  N.treasurer = { tabs: ['bills', 'collections', 'money', 'decisions', 'more'], side: [['', ['bills', 'collections', 'today', 'decisions', 'money', 'documents', 'assistant']], ['Society', ['society', 'handovers', 'log', 'proposals', 'meetings', 'notices']]] };
  N.team = { tabs: ['team', 'platform', 'more'], side: [['', ['team', 'platform']]] };   // the MySociety desk is always there
  N.owner.side[0][1].splice(1, 0, 'handovers');
  N.owner.side[2][1] = ['society', 'neighbourhood', 'log'];
  ['chair', 'secretary'].forEach(r => { const g = N[r].side[1][1]; if (!g.includes('log')) g.splice(1, 0, 'log'); });
  // Handovers sits second in the main group, where people look first
  ['owner', 'chair', 'secretary', 'treasurer'].forEach(r => {
    N[r].side.forEach(g => { const i = g[1].indexOf('handovers'); if (i >= 0) g[1].splice(i, 1); });
    N[r].side[0][1].splice(1, 0, 'handovers');
  });
  // Handovers shows to committee members always (they record the election: step 0), and to every member while
  // posts are changing hands (an open handover, or an election in the last 60 days not yet handed over).
  // On a phone it takes the second tab; the tab it pushes out is listed on the More page (see moreSections).
  const sitting = () => ['chair', 'secretary', 'treasurer', 'committee'].some(r => B.roles().includes(r));
  const hoShown = () => B.phase() || sitting();
  const inPhase = (k) => k !== 'handovers' || hoShown();
  Object.keys(N).filter(r => r !== 'team').forEach(r => {
    const base = N[r], hasHo = () => base.side.some(g => g[1].includes('handovers'));
    N[r] = {
      get tabs() {
        const t = base.tabs.filter(inPhase);
        if (!hoShown() || !hasHo() || t.includes('handovers')) return t;
        t.splice(1, 0, 'handovers');
        if (t.length > 5) t.splice(t.length - 2, 1);
        return t;
      },
      get side() { return base.side.map(g => [g[0], g[1].filter(inPhase)]).filter(g => g[1].length); }
    };
  });
  // Phone: every sidebar section that isn't a bottom tab, so nothing is out of reach (hidden on a laptop)
  const moreSections = () => {
    const n = MS.NAV[MS.session.role] || MS.NAV.owner, tabs = n.tabs, seen = new Set();
    const keys = n.side.flatMap(g => g[1]).filter(k => !tabs.includes(k) && MS.NAV_LABEL[k] && !seen.has(k) && seen.add(k));
    if (!keys.length) return '';
    return '<section class="panel more-sections"><h2 class="sr-only">Sections</h2><div class="rows">' + keys.map(k => '<a class="row" href="#' + k + '"><div class="row-ico">' + I(MS.NAV_LABEL[k][1]) + '</div><div class="row-main"><b>' + esc(MS.navLabel(k)) + '</b></div>' + I('chev', 'chev') + '</a>').join('') + '</div></section>';
  };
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
  // Step 0: after an election, a sitting committee member records the result. The Handovers page then shows
  // while posts change hands. Step 1: the outgoing member of each post that changes starts its handover, and
  // every other committee member is asked to vote. Step 2: once every vote is in, the outgoing member opens the
  // result. All approved: check the person, then the fingerprint. Not approved: fix it and start a new round.
  const H_STATE = {
    awaiting_approvals: ['Committee voting', ''], ready: ['Approved, to hand over', ''], rejected: ['Not approved', 'warn'], escalated: ['With MySociety', 'warn'],
    completed: ['Complete', 'ok'], cancelled: ['Cancelled', '']
  };
  const hChip = (s) => '<span class="chip ' + (H_STATE[s] || ['', ''])[1] + (s === 'completed' || s === 'cancelled' ? ' settled' : '') + '">' + esc((H_STATE[s] || [s])[0]) + '</span>';
  // The latest election, each post in it, and who may start which handover: the database decides
  const plan = () => B.get('plan', () => B.rpc('handover_plan', { p_society: S.soc().id }));
  const myVote = (h) => (B.data.approvals || []).find(x => x.handover_id === h.id && x.approver_id === me());
  const voteBtns = (id) => '<div class="cluster"><button class="btn btn-primary btn-sm" data-act="ho-approve" data-id="' + id + '">' + I('check') + 'Approve</button><button class="btn btn-ghost btn-sm" data-act="ho-object" data-id="' + id + '">Reject</button></div>';
  // Things waiting on me: a vote, a vote result to act on, or a handover to start
  B.handoverTodo = () => {
    const out = [];
    S.handovers().forEach(h => {
      const a = myVote(h);
      if (h.status === 'awaiting_approvals' && a && !a.decision) out.push({ href: 'handover-' + h.id, title: 'Vote on the ' + h.label + ' handover', sub: h.fromName + ' to ' + h.toName + '. Approve or reject by ' + shortDate(h.deadline_at) + '.', urgent: true });
      if (h.status === 'ready' && h.from_profile === me()) out.push({ href: 'handover-' + h.id, title: 'The committee approved your ' + h.label + ' handover', sub: 'See the result, then hand over to ' + h.toName + ' with your fingerprint.', urgent: true });
      if (h.status === 'rejected' && h.from_profile === me()) out.push({ href: 'handover-' + h.id, title: 'Your ' + h.label + ' handover was not approved', sub: 'See why, fix it, then start a new round or change the person.', urgent: true });
      if (h.status === 'ready' && h.to_profile === me()) out.push({ href: 'handover-' + h.id, title: 'Everyone approved your ' + h.label + ' handover', sub: h.fromName + ' hands the post over next.', urgent: false });
    });
    if (B.phase()) {
      const p = plan();
      if (p.state === 'ok' && p.data.election) (p.data.posts || []).filter(x => x.can_start).forEach(x => out.push({ href: 'handovers', title: 'Start the ' + x.label + ' handover', sub: 'To ' + x.elected.name + ', elected on ' + shortDate(p.data.election.held_on) + '.', urgent: true }));
    }
    return out;
  };

  // The posts in the latest election: who hands over to whom, and where each handover stands
  const planRows = (d) => (d.posts || []).filter(x => x.changes || x.handover).map(x => {
    const h = x.handover, who = '<b>' + esc(x.label) + ': ' + (x.holder ? esc(x.holder.name) : 'nobody') + ' to ' + esc(x.elected.name) + '</b>';
    if (h && !x.can_start) return '<li><a class="row" href="#handover-' + h.id + '"><div class="row-main">' + who + '<small>' + (h.round > 1 ? 'Round ' + h.round : 'Open it to follow each step') + '</small></div><div class="row-end">' + hChip(h.status) + '</div>' + I('chev', 'chev') + '</a></li>';
    const sub = x.can_start ? 'You start it. Then the rest of the committee votes.' : !x.holder ? 'Nobody holds this post now. Ask MySociety to assign it.'
      : x.holder.on_app ? esc(x.holder.name) + ', the outgoing ' + esc(x.label) + ', starts it.' : esc(x.holder.name) + ' isn’t on the app, so ' + esc(x.elected.name) + ' starts it.';
    return '<li class="row" style="cursor:default"><div class="row-main">' + who + '<small>' + sub + '</small></div><div class="row-end">' +
      (x.can_start ? '<button class="btn btn-primary btn-sm" data-act="ho-start" data-e="' + esc(d.election.id) + '" data-p="' + esc(x.post) + '">Start handover</button>' : '<span class="muted">Not started</span>') + '</div></li>';
  }).join('');
  const electionPanel = (d, title) => {
    const e = d.election, rows = planRows(d), same = (d.posts || []).filter(x => !x.changes && !x.handover);
    return '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>' + esc(title || 'Election of ' + U.date(e.held_on)) + '</h2></div>' +
      '<p class="panel-note">Held on ' + esc(U.date(e.held_on)) + '. Recorded by ' + esc(e.recorded_by || 'a committee member') + ' on ' + esc(U.date(e.recorded_at)) + '. ' +
      (e.doc_path ? '<button class="link-btn" data-act="ho-doc" data-path="' + esc(e.doc_path) + '">Open the result document</button>' : 'No result document was added.') + '</p>' +
      (rows ? '<ul class="rows">' + rows + '</ul>' : '<p class="panel-note">Every post stays with the same person, so nothing is handed over.</p>') +
      (same.length ? '<p class="panel-note">Staying the same: ' + same.map(x => esc(x.label) + ' (' + esc(x.elected.name) + ')').join(', ') + '.</p>' : '') + '</section>';
  };

  R.handovers = {
    title: () => 'Committee handovers',
    render() {
      const list = S.handovers(), p = plan();
      const toVote = list.filter(h => { const a = myVote(h); return h.status === 'awaiting_approvals' && a && !a.decision; });
      const row = (h) => '<li><a class="row" href="#handover-' + h.id + '"><div class="row-main"><b>' + esc(h.label) + ': ' + esc(h.fromName) + ' to ' + esc(h.toName) + '</b><small>Started ' + esc(U.date(h.created_at)) + (h.round > 1 ? '. Round ' + h.round : '') + (h.status === 'awaiting_approvals' ? '. Votes by ' + esc(shortDate(h.deadline_at)) : '') + '</small></div><div class="row-end">' + hChip(h.status) + '</div>' + I('chev', 'chev') + '</a></li>';
      const voteRow = (h) => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b>' + esc(h.label) + ': ' + esc(h.fromName) + ' to ' + esc(h.toName) + '</b><small>' + (h.round > 1 ? 'Round ' + h.round + '. ' : '') + 'Vote by ' + esc(U.dateTime(h.deadline_at)) + '. <a href="#handover-' + h.id + '">See the details</a></small>' +
        (h.round_note ? '<p style="margin-top:4px">What changed: ' + esc(h.round_note) + '</p>' : '') + '<div style="margin-top:10px">' + voteBtns(h.id) + '</div></div></li>';
      let mid = '';
      if (p.state === 'loading') mid = loading('Loading the election…');
      else if (p.state === 'error') mid = failed(p.error, 'plan');
      else {
        const d = p.data, e = d.election, open = e && e.recent && (d.posts || []).some(x => x.changes);
        if (e && e.recent) mid += electionPanel(d);
        if (d.can_record && !open) mid += e && e.recent
          ? '<section class="panel pad stack" style="margin-bottom:20px"><h2>Wrong people or date?</h2><p>The result recorded last is the one that counts. Record it again with the posts that changed hands; the new record replaces this one, and both stay in the society log.</p><div class="cluster"><a class="btn btn-ghost" href="#handover-start">Record the result again</a></div></section>'
          : '<section class="panel pad stack" style="margin-bottom:20px"><h2>After an election</h2><p>Record the result first: the date, the signed result and who was elected. Then the outgoing member of each post that changes starts its handover, and the rest of the committee votes.</p><div class="cluster"><a class="btn btn-primary" href="#handover-start">Record the election result</a></div></section>';
      }
      return page(U.head('Committee handovers', 'After an election, each post that changes hands moves here. The outgoing member starts it, the rest of the committee votes, and once all approve it is handed over with a fingerprint. Every member can follow each step.') +
        (toVote.length ? '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>Your vote is needed, ' + toVote.length + '</h2></div><ul class="rows">' + toVote.map(voteRow).join('') + '</ul></section>' : '') + mid +
        '<section class="panel"><div class="panel-h"><h2>All handovers</h2></div>' + (list.length ? '<ul class="rows">' + list.map(row).join('') + '</ul>' : U.empty('shield', 'No handovers yet', 'After an election, the outgoing member of each post that changes starts its handover here.')) + '</section>');
    }
  };

  const roundLine = (r) => { if (!r) return ''; const ok = (r.approved || []).length, no = (r.rejected || []).length, miss = (r.missing || []).length; return ok + ' of ' + (ok + no + miss) + ' approved' + (no ? ', ' + no + ' rejected' : '') + (miss ? ', ' + miss + ' did not vote by the deadline' : ''); };
  R['handover-'] = {
    title: () => 'Handover',
    render(id) {
      const st = B.get('ho:' + id, () => B.rpc('handover_status', { p_handover: id }));
      const back = U.back(has('team') ? 'team' : 'handovers');
      if (st.state === 'loading') return page(U.head('Handover', '', '', back) + loading('Loading the handover…'));
      if (st.state === 'error') return page(U.head('Handover', '', '', back) + failed(st.error, 'ho:' + id));
      const h = st.data, my = h.me || {}, appr = h.approvals || [], lr = h.last_round;
      const yes = appr.filter(a => a.decision === 'approve').length, no = appr.filter(a => a.decision === 'object').length;
      const sub = esc(h.from.name) + ' to ' + esc(h.to.name) + '. Started ' + esc(U.date(h.started_at)) + (h.round > 1 ? '. Round ' + h.round : '') + '.';
      const how = () => h.completed_by === 'mysociety' ? 'Handed over by two MySociety team members for ' + esc(h.from.name) + '.'
        : h.confirmed_with === 'fingerprint' ? esc(h.from.name) + ' handed over and confirmed with their fingerprint.' : esc(h.from.name) + ' handed over.';
      // Only the sentence for the current state is built: the others may refer to dates that don't exist yet
      const status = ({
        awaiting_approvals: () => (h.round > 1 ? 'Round ' + h.round + '. ' : '') + 'Every other committee member votes by ' + esc(U.dateTime(h.deadline_at)) + ': approve, or reject with a reason. If anyone rejects, or someone doesn’t vote by then, it goes back to ' + esc(h.from.name) + ' to fix.',
        ready: () => (!appr.length ? 'No other committee member needs to vote' : yes === appr.length ? 'All ' + appr.length + ' committee members approved' : 'MySociety resolved it') + (h.ready_at ? ' on ' + esc(U.date(h.ready_at)) : '') + '. ' + (my.role === 'outgoing' ? 'You hand the post over next.' : esc(h.from.name) + ' hands the post over next, confirming with their fingerprint.'),
        rejected: () => 'Not approved in round ' + esc(lr ? lr.round : h.round) + (lr ? ': ' + esc(roundLine(lr)) : '') + '. It’s back with ' + esc(h.from.name) + ' to fix, then the committee votes again. Nothing moves until a round is approved. MySociety has been told.',
        escalated: () => 'With MySociety. ' + (h.escalation_reason ? 'Reason: ' + esc(h.escalation_reason.replace(/[.\s]+$/, '')) + '. ' : '') + 'They check the election documents, then resolve or cancel it.',
        completed: () => 'Complete on ' + esc(U.date(h.completed_at)) + '. ' + esc(h.to.name) + ' now holds the post, and the app’s permissions moved with it. ' + how(),
        cancelled: () => 'Cancelled by MySociety. Nobody’s post changed.'
      }[h.status] || (() => ''))();
      const apRow = (a) => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(a.name) + '</b><small>' + esc(a.post || 'Committee') + (a.on_app ? '' : '. Not on the app') + '</small>' + (a.decision === 'object' && a.reason ? '<p style="margin-top:4px">“' + esc(a.reason) + '”</p>' : '') + '</div><div class="row-end">' +
        (a.decision === 'approve' ? '<span class="q-ok">Approved, ' + esc(shortDate(a.at)) + '</span>' : a.decision === 'object' ? '<span class="q-hold">Rejected, ' + esc(shortDate(a.at)) + '</span>' : '<span class="muted">' + (h.status === 'awaiting_approvals' ? 'Waiting' : 'Didn’t vote') + '</span>') + '</div></li>';
      const step = (n, title, on, body) => '<li class="ho-step' + (on ? ' on' : '') + '"><h2><span class="num">' + n + '.</span> ' + esc(title) + '</h2>' + body + '</li>';
      let mine = '';
      if (my.role === 'approver' && h.status === 'awaiting_approvals' && !my.decision) {
        mine = '<section class="panel pad stack" style="margin-bottom:20px"><h2>Your vote</h2><p>Approve if ' + esc(h.to.name) + ' was elected ' + esc(h.post_label) + ' and the result is in order. Reject if something is wrong, and say what: ' + esc(h.from.name) + ' sees your reason and fixes it before the committee votes again.</p>' +
          (h.round_note ? U.note('What changed since the last round: ' + esc(h.round_note), '', 'info') : '') + voteBtns(h.id) + '</section>';
      } else if (my.role === 'approver' && my.decision) {
        mine = '<p class="faint" style="margin-bottom:16px">You ' + (my.decision === 'approve' ? 'approved' : 'rejected') + ' this handover' + (h.round > 1 ? ' in round ' + h.round : '') + '.</p>';
      }
      const offline = appr.filter(a => !a.on_app && !a.decision);
      const demo = my.role === 'mysociety' && h.demo && h.status === 'awaiting_approvals' && offline.length
        ? '<section class="panel pad stack" style="margin-bottom:20px"><h2>Demo: votes of members not on the app</h2><p class="faint">' + esc(offline.map(a => a.name).join(', ')) + (offline.length === 1 ? ' isn’t' : ' aren’t') + ' on the app, so can’t vote in the demo. Enter their votes to move the demo on. The log marks each one as a demo vote entered by you. This works only in the demo society.</p>' +
          '<div class="cluster"><button class="btn btn-primary btn-sm" data-act="ho-demo-votes" data-id="' + h.id + '" data-r="0">They approve</button><button class="btn btn-ghost btn-sm" data-act="ho-demo-votes" data-id="' + h.id + '" data-r="1">One of them rejects</button></div></section>' : '';
      return page(U.head(h.post_label + ' handover', sub, hChip(h.status), back) +
        U.note(status, ['escalated', 'rejected'].includes(h.status) ? 'warn' : h.status === 'completed' ? 'ok' : '', h.status === 'completed' ? 'check' : 'info') +
        handPanel(h, my) + mine + demo +
        '<ol class="ho-steps">' +
          step(1, 'Committee vote' + (h.round > 1 ? ', round ' + h.round : '') + ': ' + yes + ' of ' + appr.length + ' approved' + (no ? ', ' + no + ' rejected' : ''), ['awaiting_approvals', 'rejected'].includes(h.status),
            (h.round_note && !mine.includes('What changed') ? '<p class="faint" style="margin-bottom:8px">What changed for this round: ' + esc(h.round_note) + '</p>' : '') +
            (appr.length ? '<ul class="rows">' + appr.map(apRow).join('') + '</ul>' : '<p class="faint">There are no other committee members, so no vote is needed.</p>')) +
          step(2, 'Handed over by ' + h.from.name, h.status === 'ready', '<p class="' + (h.status === 'completed' ? '' : 'faint') + '">' +
            (h.status === 'completed' ? esc(h.to.name) + ' is ' + esc(h.post_label) + ' from ' + esc(U.dateTime(h.completed_at)) + '. ' + how()
              : h.status === 'ready' ? 'Waiting for ' + esc(h.from.name) + '. They open the result, check the person and confirm with a fingerprint; the post moves at once.'
              : 'Once a round is approved by every committee member, ' + esc(h.from.name) + ' opens the result, checks the person and confirms with a fingerprint.') + '</p>') +
        '</ol>' +
        '<p class="faint" style="margin-top:16px">Every member can follow a handover. Only the committee votes, and only the outgoing member hands over; if they can’t, two MySociety team members can. <a href="#log">See the society log</a>.</p>');
    }
  };

  // The outgoing member's button once the vote is complete. It opens the result: all approved goes on to the
  // person check and the fingerprint; not approved offers a new round or a different person.
  B.hoMsg = {};
  function handPanel(h, my) {
    if (h.status === 'ready') {
      if (my.role === 'incoming') return U.note('You’ll be told the moment ' + esc(h.from.name) + ' hands over. Your ' + esc(h.post_label) + ' screens open then.', '', 'info');
      if (my.role === 'mysociety') return '<p class="faint" style="margin-bottom:16px">If ' + esc(h.from.name) + ' can’t hand over, two team members can do it for them from <a href="#team">the desk</a>.</p>';
      if (!my.can_hand_over) return '';
      const fp = my.fingerprint || {}, m = B.hoMsg[h.id];
      if (B.fp.supported() && !fp.usable_from) B.get('hp:' + h.id, () => B.rpc('handover_person', { p_handover: h.id }));   // ready before the press, so the check opens at once
      return '<section class="panel pad stack" style="margin-block:20px"><h2>The committee approved it</h2>' +
        '<p>Open the result, check who gets the post, then confirm with your fingerprint. ' + esc(h.to.name) + ' becomes ' + esc(h.post_label) + ' at once and your access as ' + esc(h.post_label) + ' ends. Your flat access stays. This can’t be undone.</p>' +
        (m ? '<p class="err-msg" role="alert">' + esc(m) + '</p>' : '') +
        '<div class="cluster"><button class="btn btn-primary" data-act="ho-result" data-id="' + h.id + '">' + I('shield') + 'Hand over: see the result</button></div>' +
        (fp.set_up ? '' : '<p class="faint">The first time, the fingerprint step asks twice: once to set it up on this device, once to confirm.</p>') + '</section>';
    }
    if (h.status === 'rejected' && (my.can_restart || my.can_change)) {
      return '<section class="panel pad stack" style="margin-block:20px"><h2>Not approved: back to you</h2><p>See every reason, fix what is wrong, then start a new round. If the person is wrong, change the person. Either way the committee votes again.</p>' +
        '<div class="cluster"><button class="btn btn-primary" data-act="ho-result" data-id="' + h.id + '">' + I('shield') + 'Handover: see the result</button></div></section>';
    }
    if (h.status === 'rejected' && my.role === 'mysociety') return '<p class="faint" style="margin-bottom:16px">If it can’t be fixed, two team members can resolve or cancel it from <a href="#team">the desk</a>.</p>';
    return '';
  }

  // The pop-up: the vote result first, then (if approved) who gets the post and the fingerprint.
  // Wrong person? The outgoing member picks the right owner there: the database corrects the recorded result,
  // and the committee votes again for the new person before anyone can hand over.
  const HO = {};
  const hpLoad = async (id) => {
    const c = B.cache['hp:' + id];
    if (c && c.state === 'ok') return c.data;
    const d = await B.rpc('handover_person', { p_handover: id });
    B.cache['hp:' + id] = { state: 'ok', data: d };
    return d;
  };
  const KIND_WORD = { owner: 'owner', tenant: 'tenant', family: 'family member' };
  const personCard = (p, role) => {
    const fl = p.flats || [], certs = fl.filter(f => f.cert_no).map(f => 'No. ' + esc(f.cert_no) + (fl.length > 1 ? ' (' + esc(f.flat) + ')' : ''));
    return '<div class="ho-person"><span class="ava" aria-hidden="true">' + esc(U.initials(p.name)) + '</span><div><b>' + esc(p.name) + '</b><small>' + esc(role) + '</small></div></div>' +
      '<dl class="kv">' +
      '<dt>Flat</dt><dd>' + (fl.length ? fl.map(f => esc(f.flat) + ', ' + esc(KIND_WORD[f.kind] || f.kind) + (f.since ? ' since ' + esc(U.date(f.since)) : '') + (f.status === 'active' ? '' : ' (' + esc(f.status) + ')')).join('<br>') : 'None on record') + '</dd>' +
      '<dt>Share certificate</dt><dd class="num">' + (certs.join(', ') || 'None on record') + '</dd>' +
      '<dt>Mobile</dt><dd class="num">' + (p.phone_last4 ? 'Ends in ' + esc(p.phone_last4) : 'None on record') + '</dd>' +
      '<dt>On MySociety</dt><dd>' + (p.signed_up ? 'Signed up' : 'Not signed up yet') + '</dd>' +
      '<dt>Committee now</dt><dd>' + ((p.posts || []).length ? p.posts.map(x => esc(x.post) + (x.since ? ' since ' + esc(U.date(x.since)) : '')).join(', ') : 'No post') + '</dd>' +
      '<dt>Recorded result</dt><dd>' + ((p.elected || []).length ? 'Elected ' + esc(p.elected.join(' and ')) : 'Not named') + '</dd>' +
      '</dl>';
  };
  const electionLine = (e) => '<p class="faint ho-election">Election held on ' + esc(U.date(e.held_on)) + '. Result recorded by ' + esc(e.recorded_by || 'a committee member') + ' on ' + esc(U.date(e.recorded_at)) + '.' +
    (e.doc_path ? ' <button class="link-btn" data-act="ho-doc" data-path="' + esc(e.doc_path) + '">Open the result document</button>' : ' No result document was added.') + '</p>';
  const hoErrLine = (s) => '<p class="err-msg" role="alert" id="ho-err"' + (s.err ? '' : ' hidden') + '>' + esc(s.err || '') + '</p>';
  const hoErr = (id, m) => { if (HO[id]) HO[id].err = m; const p = document.getElementById('ho-err'); if (p) { p.textContent = m; p.hidden = !m; } };
  const voterList = (appr) => '<ul class="rows ho-cands">' + appr.map(a => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(a.name) + '</b><small>' + esc(a.post || 'Committee') + '</small></div><div class="row-end">' +
    (a.decision === 'approve' ? '<span class="q-ok">Approved</span>' : '<span class="muted">' + (a.decision === 'object' ? 'Rejected' : 'Didn’t vote') + '</span>') + '</div></li>').join('') + '</ul>';
  function hoSheet(id) {
    const s = HO[id], p = s.p, h = s.h, my = h.me || {};
    let title, body, foot;
    if (s.mode === 'result' && h.status === 'ready') {
      const appr = h.approvals || [], yes = appr.filter(a => a.decision === 'approve').length, fp = my.fingerprint || {};
      const blocked = !B.fp.supported() ? B.fp.why() : fp.usable_from ? 'Your fingerprint was set up recently. For safety you can hand over from ' + U.dateTime(fp.usable_from) + '.' : '';
      title = !appr.length ? 'No vote needed' : yes === appr.length ? 'All ' + appr.length + ' approved' : 'Resolved by MySociety';
      body = '<p class="muted" style="margin-bottom:12px">The ' + esc(h.post_label) + ' handover, ' + esc(h.from.name) + ' to ' + esc(h.to.name) + (h.round > 1 ? ', round ' + h.round : '') + '.</p>' +
        (appr.length ? voterList(appr) : '') +
        '<p style="margin-top:16px">Next, check who gets the post, then confirm with your fingerprint. The post moves at once.</p>' +
        (blocked ? U.note(esc(blocked), 'warn', 'lock') : '') + hoErrLine(s);
      foot = '<button class="btn btn-primary" data-act="ho-continue" data-id="' + esc(id) + '"' + (blocked ? ' disabled' : '') + '>Continue</button>';
    } else if (s.mode === 'result') {
      const r = h.last_round || {}, rej = r.rejected || [], miss = r.missing || [], ok = r.approved || [];
      title = 'Not approved';
      body = '<p class="muted" style="margin-bottom:12px">Round ' + esc(r.round || h.round) + ' of the ' + esc(h.post_label) + ' handover, ' + esc(h.from.name) + ' to ' + esc(h.to.name) + ', closed' + (r.closed_at ? ' on ' + esc(U.dateTime(r.closed_at)) : '') + '. ' + esc(roundLine(r)) + '.</p>' +
        (rej.length ? '<h3 class="ho-sub">Rejected</h3><ul class="rows ho-cands">' + rej.map(x => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b>' + esc(x.name) + '</b>' + (x.reason ? '<p style="margin-top:4px">“' + esc(x.reason) + '”</p>' : '') + '</div></li>').join('') + '</ul>' : '') +
        (miss.length ? '<p style="margin-top:12px">Didn’t vote by the deadline: ' + esc(miss.join(', ')) + '.</p>' : '') +
        (ok.length ? '<p class="faint" style="margin-top:12px">Approved: ' + esc(ok.join(', ')) + '.</p>' : '') +
        '<p style="margin-top:16px">Nothing moves until a round is approved. Fix what is wrong, then start a new round: everyone votes again. If the person is wrong, change the person instead. MySociety has been told and can step in.</p>' + hoErrLine(s);
      foot = (my.can_restart ? '<button class="btn btn-primary" data-act="ho-restart-open" data-id="' + esc(id) + '">Start a new round</button>' : '') +
        (my.can_change ? '<button class="btn btn-ghost" data-act="ho-change" data-id="' + esc(id) + '">Change the person</button>' : '');
    } else if (s.mode === 'restart') {
      title = 'Start a new round';
      body = '<form data-form="ho-restart" id="ho-restart-f" data-id="' + esc(id) + '" class="stack" novalidate><p class="muted">Every committee member votes again, with a fresh deadline of ' + esc(String((h.settings || {}).approval_days || 7)) + ' days. Say what you fixed, so they know what changed.</p>' +
        '<label class="field"><span>What did you fix?</span><textarea class="textarea" name="note" required minlength="10" maxlength="400" placeholder="For example: shared the signed result sheet with the committee."></textarea><small>The committee sees this with the vote, and it goes in the society log.</small></label>' + hoErrLine(s) + '</form>';
      foot = '<button class="btn btn-primary" type="submit" form="ho-restart-f" id="ho-restart-go">Start round ' + (h.round + 1) + '</button><button class="btn btn-ghost" data-act="ho-back" data-id="' + esc(id) + '">Back</button>';
    } else if (s.mode === 'confirm') {
      title = 'Is this the right person?';
      body = '<p class="muted" style="margin-bottom:16px">Check this is who the society elected ' + esc(h.post_label) + '. When you hand over, they get the post at once. This can’t be undone.</p>' +
        personCard(p, 'Gets the ' + h.post_label + ' post') +
        (p.signed_up ? '' : U.note(esc(p.name) + ' hasn’t signed up to MySociety yet. The ' + esc(h.post_label) + ' screens open for them once they sign in.', 'warn', 'info')) +
        electionLine(p.election) + hoErrLine(s);
      foot = '<button class="btn btn-primary" data-act="ho-go" data-id="' + esc(id) + '">' + I('shield') + 'Yes, hand over to ' + esc(p.name) + '</button>' +
        (p.candidates ? '<button class="btn btn-ghost" data-act="ho-change" data-id="' + esc(id) + '">No, change the person</button>' : '');
    } else {
      const c = p.candidates || [], pick = c.find(o => o.id === s.pick);
      title = 'Change the person';
      body = '<form data-form="ho-change" id="ho-change-f" data-id="' + esc(id) + '" class="stack" novalidate>' +
        '<p class="muted">Pick the owner the society elected ' + esc(h.post_label) + '. The recorded result is corrected, every committee member votes again for them, and everyone is told. You hand over after that.</p>' +
        (c.length > 6 ? '<input class="input" type="search" placeholder="Search by name or flat" aria-label="Search owners" data-filter=".ho-cand">' : '') +
        (c.length ? '<ul class="rows ho-cands">' + c.map(o => '<li class="ho-cand" data-text="' + esc((o.name + ' ' + o.flats).toLowerCase()) + '"><button type="button" class="row" data-act="ho-pick" data-id="' + esc(id) + '" data-p="' + esc(o.id) + '" aria-pressed="' + (s.pick === o.id) + '"><span class="ava" aria-hidden="true">' + esc(U.initials(o.name)) + '</span><div class="row-main"><b>' + esc(o.name) + '</b><small>' + esc(o.flats) + '</small></div><div class="row-end">' + (s.pick === o.id ? I('check') : '') + '</div></button></li>').join('') + '</ul>'
          : U.note('No other owner is on record, so there is nobody to pick. Ask MySociety.', 'warn', 'info')) +
        '<div id="ho-pick-detail"></div>' +
        '<label class="field"><span>Why is ' + esc(p.name) + ' the wrong person?</span><textarea class="textarea" name="reason" required minlength="10" maxlength="400" placeholder="For example: the signed result names a different owner."></textarea><small>The committee, both people and MySociety see this, and it goes in the society log.</small></label>' +
        hoErrLine(s) + '</form>';
      foot = '<button class="btn btn-primary" type="submit" form="ho-change-f" id="ho-change-go"' + (pick ? '' : ' disabled') + '>' + (pick ? 'Change to ' + esc(pick.name) : 'Pick a person first') + '</button>' +
        '<button class="btn btn-ghost" data-act="ho-back" data-id="' + esc(id) + '">Back</button>';
    }
    const open = document.querySelector('#sheet-root.open .sheet[data-ho="' + id + '"]');
    if (open) {   // move between the steps inside the open sheet
      open.querySelector('#sheet-title').textContent = title;
      const b = open.querySelector('.sheet-b'); b.innerHTML = body; b.scrollTop = 0;
      open.querySelector('.sheet-f').innerHTML = foot;
      const f = open.querySelector('.sheet-b input, .sheet-b textarea, .sheet-f .btn:not([disabled])'); if (f) f.focus({ preventScroll: true });
    } else {
      U.sheet(title, body, foot);
      document.querySelector('#sheet-root .sheet').dataset.ho = id;
    }
  }
  // The first time on this device or web address: set it up, then confirm. A fingerprint saved on another device,
  // or for an earlier address of the app, can't be used here, so a new one is set up (it is logged like any other).
  const fpMark = () => 'ms-fp:' + location.hostname + ':' + me();
  const fpConfirm = async (el) => {
    if (!localStorage.getItem(fpMark()) || !(await B.fp.factors()).length) {
      try { await B.fp.setUp(); el.textContent = 'Now confirm it…'; }
      catch (e) { if (!/credential_exists|InvalidState|previously registered/i.test(((e && (e.code || e.name)) || '') + ' ' + B.msg(e))) throw e; }
    }
    await B.fp.check();
    localStorage.setItem(fpMark(), '1');
  };
  const hoAfter = async (id) => {
    delete HO[id]; B.drop('ho:' + id); B.drop('hp:' + id); B.drop('factors'); B.drop('plan');
    try { await B.refresh(); } catch (e) { /* noted by backend */ }
    MS.render({ shell: true });
  };
  const hoGo = async (el, mode) => {   // a step that needs the person's details first
    const id = el.dataset.id, s = HO[id]; if (!s) return;
    if (!s.p) { const done = busy(el, 'Loading…'); try { s.p = await hpLoad(id); } catch (e) { done(); hoErr(id, B.msg(e)); return; } }
    s.from = s.mode; s.mode = mode; s.err = ''; hoSheet(id);
  };
  ACT['ho-result'] = el => {
    const id = el.dataset.id, st = B.cache['ho:' + id];
    if (!st || st.state !== 'ok') return;
    delete B.hoMsg[id];
    HO[id] = { mode: 'result', h: st.data, p: null, cand: {}, pick: null, err: '' };
    hoSheet(id);
  };
  ACT['ho-continue'] = el => hoGo(el, 'confirm');
  ACT['ho-change'] = el => hoGo(el, 'change');
  ACT['ho-restart-open'] = el => { const s = HO[el.dataset.id]; if (!s) return; s.from = s.mode; s.mode = 'restart'; s.err = ''; hoSheet(el.dataset.id); };
  ACT['ho-back'] = el => { const s = HO[el.dataset.id]; if (!s) return; s.mode = s.from || 'result'; s.from = 'result'; s.err = ''; hoSheet(el.dataset.id); };
  ACT['ho-pick'] = async el => {
    const id = el.dataset.id, pid = el.dataset.p, s = HO[id]; if (!s) return;
    const o = (s.p.candidates || []).find(c => c.id === pid); if (!o) return;
    s.pick = pid; hoErr(id, '');
    document.querySelectorAll('.ho-cand .row').forEach(b => { const on = b.dataset.p === pid; b.setAttribute('aria-pressed', on); b.querySelector('.row-end').innerHTML = on ? I('check') : ''; });
    const box = document.getElementById('ho-pick-detail'), go = document.getElementById('ho-change-go');
    go.disabled = true; go.textContent = 'Change to ' + o.name;
    box.innerHTML = '<p class="muted" aria-busy="true">Loading ' + esc(o.name) + '’s details…</p>';
    try {
      const d = s.cand[pid] || (s.cand[pid] = await B.rpc('handover_person', { p_handover: id, p_profile: pid }));
      if (s.pick !== pid) return;   // they picked someone else meanwhile
      const other = (d.elected || []).filter(x => x !== s.h.post_label);
      box.innerHTML = '<section class="panel pad ho-pick">' + personCard(d, 'Would get the ' + s.h.post_label + ' post') + '</section>' +
        (other.length ? U.note(esc(d.name) + ' is also in the recorded result as ' + esc(other.join(' and ')) + '. That stays as it is.', 'warn', 'info') : '');
      go.disabled = false;
      box.scrollIntoView({ block: 'nearest' });
    } catch (e) { if (s.pick === pid) box.innerHTML = '<p class="err-msg" role="alert">' + esc(B.msg(e)) + '</p>'; }
  };
  ACT['ho-go'] = async el => {
    const id = el.dataset.id; if (!HO[id]) return;
    hoErr(id, '');
    const done = busy(el, 'Waiting for your fingerprint…');
    try { await fpConfirm(el); } catch (e) { done(); hoErr(id, B.fp.msg(e)); return; }
    el.textContent = 'Handing over…';
    try { const r = await B.rpc('hand_over', { p_handover: id }); U.closeSheet(); U.toast(r.message, 'check'); }
    catch (e) { done(); hoErr(id, B.msg(e)); B.drop('ho:' + id); MS.render(); return; }
    await hoAfter(id);
  };
  FORM['ho-change'] = async f => {
    const id = f.dataset.id, s = HO[id]; if (!s) return;
    const why = f.elements.reason.value.trim(), go = document.getElementById('ho-change-go');
    if (!s.pick) { hoErr(id, 'Pick the person the society elected.'); return; }
    if (why.length < 10) { hoErr(id, 'Say why, in a few words.'); f.elements.reason.focus(); return; }
    hoErr(id, '');
    const done = busy(go, 'Waiting for your fingerprint…');
    try { await fpConfirm(go); } catch (e) { done(); hoErr(id, B.fp.msg(e)); return; }
    go.textContent = 'Changing…';
    try { const r = await B.rpc('correct_handover_recipient', { p_handover: id, p_profile: s.pick, p_reason: why }); U.closeSheet(); U.toast(r.message, 'check'); }
    catch (e) { done(); hoErr(id, B.msg(e)); return; }
    await hoAfter(id);
  };
  FORM['ho-restart'] = async f => {
    const id = f.dataset.id, s = HO[id]; if (!s) return;
    const note = f.elements.note.value.trim(), go = document.getElementById('ho-restart-go');
    if (note.length < 10) { hoErr(id, 'Say what you fixed, in a few words.'); f.elements.note.focus(); return; }
    hoErr(id, '');
    const done = busy(go, 'Starting…');
    try { const r = await B.rpc('restart_handover', { p_handover: id, p_note: note }); U.closeSheet(); U.toast(r.message, 'check'); }
    catch (e) { done(); hoErr(id, B.msg(e)); return; }
    await hoAfter(id);
  };
  ACT['ho-doc'] = async el => {
    const done = busy(el, 'Opening…');
    const { data, error } = await B.client.storage.from('society-docs').createSignedUrl(el.dataset.path, 120);
    done();
    if (error || !data) { U.toast('That document isn’t in the society’s files.', 'info'); return; }
    window.open(data.signedUrl, '_blank', 'noopener');
  };
  const voteSaid = (r) => r === 'ready' ? ' Every vote is in and all approved, so the outgoing member can hand over.' : r === 'rejected' ? ' Every vote is in, but not all approved, so it goes back to the outgoing member to fix.' : ' The result shows once every vote is in.';
  ACT['ho-approve'] = el => { const id = el.dataset.id; busy(el, 'Approving…'); B.drop('ho:' + id); run(() => B.rpc('decide_handover', { p_handover: id, p_approve: true, p_reason: null }), r => 'Approved.' + voteSaid(r)); };
  ACT['ho-object'] = el => reasonForm('Reject this handover', 'Say what is wrong. The outgoing member sees your reason and fixes it before the committee votes again. MySociety is told too.', 'Reject', 'ho-object', el.dataset.id);
  FORM['ho-object'] = f => {
    const id = f.dataset.id, r = f.elements.reason.value.trim();
    if (r.length < 8) { f.querySelector('.err-msg').hidden = false; f.elements.reason.focus(); return; }
    U.closeSheet(); B.drop('ho:' + id);
    run(() => B.rpc('decide_handover', { p_handover: id, p_approve: false, p_reason: r }), x => 'Rejected, with your reason.' + voteSaid(x));
  };
  ACT['ho-demo-votes'] = el => {
    const id = el.dataset.id; busy(el, 'Entering…'); B.drop('ho:' + id);
    run(() => B.rpc('demo_fill_votes', { p_handover: id, p_reject: el.dataset.r === '1' }), r => r.filled + ' demo vote' + (r.filled === 1 ? '' : 's') + ' entered.' + voteSaid(r.status));
  };
  function reasonForm(title, intro, btn, form, id, extra) {
    U.sheet(title, '<form data-form="' + form + '" data-id="' + esc(id) + '" class="stack" novalidate><p class="muted">' + esc(intro) + '</p>' + (extra || '') +
      '<label class="field"><span>Reason</span><textarea class="textarea" name="reason" required maxlength="400"></textarea></label><p class="err-msg" hidden>Write at least a few words.</p><button class="btn btn-primary btn-block" type="submit">' + esc(btn) + '</button></form>');
  }

  // Step 0, then step 1 on the same page: record the election; once it's recorded, start the handover
  R['handover-start'] = {
    title: () => 'Record the election',
    render() {
      const p = plan(), back = U.back('handovers');
      if (p.state === 'loading') return page(U.head('Record the election', '', '', back) + loading('Loading the election…'));
      if (p.state === 'error') return page(U.head('Record the election', '', '', back) + failed(p.error, 'plan'));
      const d = p.data, e = d.election, open = e && e.recent && (d.posts || []).some(x => x.changes);
      if (open) return page(U.head('Start the handover', 'The election of ' + esc(U.date(e.held_on)) + ' is recorded. The outgoing member of each post that changes starts its handover here.', '', back) +
        electionPanel(d, 'Posts that change hands') +
        '<p class="faint">Starting asks every other committee member to vote within ' + approvalDays() + ' days. Once all approve, the outgoing member hands over with their fingerprint. If anyone rejects, it comes back to the outgoing member to fix.</p>');
      if (!d.can_record) return page(U.head('Record the election', '', '', back) + U.note('Only a sitting committee member can record the election result, and only while no handover is open.', '', 'lock'));
      return page(U.head('Record the election', 'Step one after an election. The form starts with the committee as it is now: change the posts that changed hands.', '', back) +
        (e && e.recent ? U.note('This replaces the result recorded on ' + esc(U.date(e.recorded_at)) + ' (election of ' + esc(U.date(e.held_on)) + '). The result recorded last is the one that counts.', '', 'info') : '') + electionForm());
    }
  };
  const approvalDays = () => { const s = (B.data.settings || []).find(x => x.society_id === S.soc().id); return s ? s.approval_days : 7; };
  ACT['ho-start'] = el => { busy(el, 'Starting…'); run(() => B.rpc('start_handover', { p_election: el.dataset.e, p_post: el.dataset.p }), 'Started. Every other committee member has been asked to vote.', id => { if (id) location.hash = 'handover-' + id; }); };

  const POSTS = ['president', 'vice_president', 'secretary', 'joint_secretary', 'treasurer'];
  const formPosts = () => POSTS.concat((S.soc().posts || []).map(p => p.post).filter(p => /^member/.test(p)).sort()).filter((p, i, a) => a.indexOf(p) === i);
  function electionForm() {
    // The elected people must be owners. society_owners() gives any member their names and flats, no phone numbers.
    const st = B.get('owners', async () => {
      const rows = await B.rpc('society_owners', { p_society: S.soc().id });
      const seen = {}; return (rows || []).filter(o => !seen[o.profile_id] && (seen[o.profile_id] = 1)).map(o => ({ id: o.profile_id, name: o.full_name, flat: o.flat_no })).sort((a, b) => a.name.localeCompare(b.name));
    });
    if (st.state === 'loading') return loading('Loading the owner list…');
    if (st.state === 'error') return failed(st.error, 'owners');
    const owners = st.data, now = S.soc().posts || [];
    if (!owners.length) return U.note('No owners are on record for this society yet, so nobody can be picked. Ask MySociety.', 'warn', 'info');
    const today = new Date(), iso = (d) => d.toISOString().slice(0, 10);
    const opt = (sel) => '<option value="">Not filled</option>' + owners.map(o => '<option value="' + o.id + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.name) + (o.flat ? ', ' + esc(o.flat) : '') + '</option>').join('');
    return '<form data-form="election" class="panel pad stack" novalidate>' +
      '<label class="field"><span>Date of the election</span><input class="input" type="date" name="held" required max="' + iso(today) + '" min="' + iso(new Date(today - 60 * 864e5)) + '"><small>Within the last 60 days.</small></label>' +
      '<div class="field"><span>Result document</span><input class="input" type="file" name="doc" accept="application/pdf,image/*" aria-label="Result document"><small>The signed result or minutes, as a PDF or photo. <button type="button" class="link-btn" data-act="el-demo-doc">Use the sample result (demo)</button></small></div>' +
      formPosts().map(p => { const cur = now.find(x => x.post === p); return '<label class="field"><span>' + esc(B.postName(p)) + '</span><select class="select" name="p_' + p + '">' + opt(cur ? cur.profile : '') + '</select><small>' + (cur ? 'Now: ' + esc(cur.name) : 'Nobody holds it now') + '</small></label>'; }).join('') +
      '<p class="err-msg" hidden id="el-err"></p><button class="btn btn-primary" type="submit">Record the election result</button>' +
      '<p class="faint">The committee and everyone elected are told. Then the outgoing member of each post that changes starts its handover.</p></form>';
  }
  ACT['el-demo-doc'] = async el => {
    const f = el.closest('form'), inp = f && f.elements.doc; if (!inp) return;
    const done = busy(el, 'Adding…');
    try {
      const r = await fetch('demo/election-result-demo.pdf', { cache: 'no-store' });
      if (!r.ok) throw new Error('The sample result is missing.');
      const dt = new DataTransfer(); dt.items.add(new File([await r.blob()], 'election-result-demo.pdf', { type: 'application/pdf' }));
      inp.files = dt.files; done(); el.textContent = 'Sample result added'; el.disabled = true;
    } catch (e) { done(); U.toast(B.msg(e), 'info'); }
  };
  FORM.election = async f => {
    const err = f.querySelector('#el-err'), held = f.elements.held.value;
    const results = formPosts().map(p => ({ post: p, profile_id: f.elements['p_' + p].value })).filter(r => r.profile_id);
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    if (!held) return fail('Add the date of the election.');
    if (!results.length) return fail('Pick who was elected to at least one post.');
    // The form starts with today's committee, so recording it unchanged is usually a slip: ask once
    const now = S.soc().posts || [], same = results.every(r => { const c = now.find(x => x.post === r.post); return c && c.profile === r.profile_id; });
    if (same && f.dataset.same !== '1') { f.dataset.same = '1'; return fail('Nobody changes post in this result, so nothing will be handed over. Change the posts that changed hands, or press Record again to record it as it is.'); }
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
      U.toast('Election recorded. Now start the handover for each post that changes.', 'check');
      await B.refresh(); MS.render({ shell: true });
    } catch (e) { done(); fail(B.msg(e)); }
  };

  /* ======================================================================
     5. MYSOCIETY TEAM: handovers with MySociety, requests to ask and approve
     ====================================================================== */
  // Every MySociety power is asked by one team member and approved by a different one (the database enforces it).
  const KIND = { resolve_escalation: 'Resolve: the election is valid, the outgoing member can hand over now', hand_over_for_outgoing: 'Hand over for the outgoing member', cancel_handover: 'Cancel the handover', change_settings: 'Change handover settings' };
  const KIND_OK = { resolve_escalation: ['escalated', 'rejected'], hand_over_for_outgoing: ['ready'], cancel_handover: ['awaiting_approvals', 'ready', 'rejected', 'escalated'] };
  const setLine = (p) => p ? 'Approvals within ' + p.approval_days + ' days; a new fingerprint waits ' + p.new_factor_wait_hours + ' hours' : '';
  R.team = {
    title: () => 'MySociety desk',
    render() {
      if (!has('team')) return page(U.head('MySociety desk') + U.note('Only the MySociety team uses this screen.', '', 'lock'));
      const st = B.get('requests', async () => {
        const { data, error } = await B.client.from('staff_requests').select('*, person:profiles!staff_requests_profile_id_fkey(full_name), asker:profiles!staff_requests_requested_by_fkey(full_name), approver:profiles!staff_requests_approved_by_fkey(full_name)').order('created_at', { ascending: false }).limit(50);
        if (error) throw error; return data || [];
      });
      const hs = S.handovers(), withUs = hs.filter(h => ['escalated', 'rejected'].includes(h.status)), open = hs.filter(h => ['awaiting_approvals', 'ready', 'rejected', 'escalated'].includes(h.status));
      const hRow = (h) => '<li><a class="row" href="#handover-' + h.id + '"><div class="row-main"><b>' + esc(h.label) + ': ' + esc(h.fromName) + ' to ' + esc(h.toName) + '</b><small>' + esc(h.status === 'rejected' ? 'Not approved in round ' + (h.round || 1) + '. Back with ' + h.fromName + ' to fix' : h.escalation_reason || 'Started ' + U.date(h.created_at)) + '</small></div><div class="row-end">' + hChip(h.status) + '</div>' + I('chev', 'chev') + '</a></li>';
      const soc = S.soc(), set = (B.data.settings || []).find(x => x.society_id === soc.id) || { approval_days: 7, new_factor_wait_hours: 24 };
      let reqs;
      if (st.state === 'loading') reqs = loading('Loading requests…');
      else if (st.state === 'error') reqs = failed(st.error, 'requests');
      else {
        const pending = st.data.filter(q => q.status === 'pending'), past = st.data.filter(q => q.status !== 'pending').slice(0, 8);
        const what = (q) => { if (!q.handover_id) return soc.id === q.society_id ? soc.name : 'Society ' + q.society_id; const h = hs.find(x => x.id === q.handover_id); return h ? h.label + ', ' + h.fromName + ' to ' + h.toName : 'Handover'; };
        const title = (q) => esc(KIND[q.kind] || q.kind.replace(/_/g, ' ')) + (q.person ? ' (' + esc(q.person.full_name) + ')' : '');
        const pRow = (q) => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b>' + title(q) + '</b><small>' + esc(what(q)) + '. Asked by ' + esc(q.asker ? q.asker.full_name : '') + ', ' + esc(U.dateTime(q.created_at)) + '</small>' +
          (q.payload ? '<p style="margin-top:4px">' + esc(setLine(q.payload)) + '.</p>' : '') + '<p style="margin-top:4px">“' + esc(q.reason) + '”</p>' +
          (q.requested_by === me() ? '<p class="faint" style="margin-top:6px">A second team member must approve this.</p>' : '<div class="cluster" style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="sr-yes" data-id="' + q.id + '">Approve</button><button class="btn btn-ghost btn-sm" data-act="sr-no" data-id="' + q.id + '">Reject</button></div>') + '</div></li>';
        const doneRow = (q) => '<li class="row" style="cursor:default"><div class="row-main"><b>' + title(q) + '</b><small>' + esc(what(q)) + '. ' + (q.status === 'done' ? 'Done' : 'Rejected') + ' by ' + esc(q.approver ? q.approver.full_name : '') + ', ' + esc(q.decided_at ? U.dateTime(q.decided_at) : '') + '. Asked by ' + esc(q.asker ? q.asker.full_name : '') + '</small></div></li>';
        reqs = '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>Waiting for a second person, ' + pending.length + '</h2></div>' + (pending.length ? '<ul class="rows">' + pending.map(pRow).join('') + '</ul>' : U.empty('check', 'Nothing waiting', 'Requests from a team member appear here for someone else to approve.')) + '</section>' +
          (past.length ? '<section class="panel"><div class="panel-h"><h2>Decided</h2></div><ul class="rows">' + past.map(doneRow).join('') + '</ul></section>' : '');
      }
      const choices = [];
      open.forEach(h => Object.keys(KIND_OK).forEach(k => { if (KIND_OK[k].includes(h.status)) choices.push('<option value="' + h.id + '|' + k + '">' + esc(h.label) + ', ' + esc(h.fromName) + ' to ' + esc(h.toName) + ': ' + esc(KIND[k]) + '</option>'); }));
      const ask = choices.length ? '<form data-form="sr-ask" class="panel pad stack" novalidate><h2>Act on a handover</h2><p class="faint">One team member asks; a different one approves. The committee is told, with your reason.</p>' +
        '<label class="field"><span>Handover and action</span><select class="select" name="what" required>' + choices.join('') + '</select></label>' +
        '<label class="field"><span>Reason</span><textarea class="textarea" name="reason" required maxlength="400" placeholder="For example: Murthy is abroad; confirmed by video call with the secretary present"></textarea></label><p class="err-msg" hidden>Write the reason in a sentence; the committee sees it.</p><button class="btn btn-primary" type="submit">Ask a second team member</button></form>' : '';
      const settings = '<form data-form="sr-settings" class="panel pad stack" novalidate><h2>Handover settings for ' + esc(soc.name) + '</h2>' +
        '<p class="faint">Now: ' + esc(setLine(set)) + '.' + (set.updated_at ? ' Changed ' + esc(U.dateTime(set.updated_at)) + '.' : '') + '</p>' +
        '<label class="field"><span>Days the committee has to approve</span><input class="input num" type="number" name="days" min="1" max="30" step="1" required value="' + Number(set.approval_days) + '"><small>1 to 30. After this, the handover comes to the desk.</small></label>' +
        '<label class="field"><span>Hours a new fingerprint waits before it can hand over a post</span><input class="input num" type="number" name="hours" min="0" max="168" step="1" required value="' + Number(set.new_factor_wait_hours) + '"><small>0 to 168. Stops someone who just added their own fingerprint to a stolen account.</small></label>' +
        '<label class="field"><span>Reason</span><textarea class="textarea" name="reason" required maxlength="400" placeholder="For example: committee asked for 10 days because two members travel"></textarea></label><p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Ask a second team member</button></form>';
      return page(U.head('MySociety desk', 'Handovers sent to MySociety, actions only MySociety can take, and requests that need a second team member.') +
        '<section class="panel" style="margin-bottom:20px"><div class="panel-h"><h2>Not approved or with MySociety, ' + withUs.length + '</h2></div>' + (withUs.length ? '<ul class="rows">' + withUs.map(hRow).join('') + '</ul>' : U.empty('check', 'None right now', 'A handover the committee did not approve shows here. The outgoing member fixes it; two team members can resolve or cancel it.')) + '</section>' +
        '<div class="home-grid" style="margin-top:0"><div class="stack">' + reqs + '</div><div class="stack">' + ask +
        (open.length ? '<section class="panel"><div class="panel-h"><h2>All open handovers</h2></div><ul class="rows">' + open.map(hRow).join('') + '</ul></section>' : '') + settings + '</div></div>');
    }
  };
  FORM['sr-ask'] = f => {
    const [hid, kind] = f.elements.what.value.split('|'), reason = f.elements.reason.value.trim();
    if (reason.length < 10) { f.querySelector('.err-msg').hidden = false; f.elements.reason.focus(); return; }
    busy(f.querySelector('button[type="submit"]'), 'Sending…'); B.drop('requests'); B.drop('ho:' + hid);
    run(() => B.rpc('staff_request', { p_kind: kind, p_reason: reason, p_handover: hid }), 'Asked. A second team member must approve it.');
  };
  FORM['sr-settings'] = f => {
    const days = Number(f.elements.days.value), hours = Number(f.elements.hours.value), reason = f.elements.reason.value.trim(), err = f.querySelector('.err-msg');
    const fail = (m, el) => { err.textContent = m; err.hidden = false; el.focus(); };
    if (!Number.isInteger(days) || days < 1 || days > 30) return fail('Approval time must be 1 to 30 days.', f.elements.days);
    if (!Number.isInteger(hours) || hours < 0 || hours > 168) return fail('The wait must be 0 to 168 hours.', f.elements.hours);
    if (reason.length < 10) return fail('Write the reason in a sentence; the committee sees it.', f.elements.reason);
    busy(f.querySelector('button[type="submit"]'), 'Sending…'); B.drop('requests');
    run(() => B.rpc('staff_request', { p_kind: 'change_settings', p_reason: reason, p_society: S.soc().id, p_payload: { approval_days: days, new_factor_wait_hours: hours } }), 'Asked. A second team member must approve the change.');
  };
  ACT['sr-yes'] = el => { busy(el, 'Approving…'); B.drop('requests'); B.drop('ho:'); run(() => B.rpc('staff_decide', { p_request: el.dataset.id, p_approve: true, p_note: null }), 'Done. The committee has been told.'); };
  ACT['sr-no'] = el => reasonForm('Reject this request', 'The team member who asked sees your note.', 'Reject', 'sr-no', el.dataset.id);
  FORM['sr-no'] = f => { const n = f.elements.reason.value.trim(); if (n.length < 8) { f.querySelector('.err-msg').hidden = false; return; } U.closeSheet(); B.drop('requests'); run(() => B.rpc('staff_decide', { p_request: f.dataset.id, p_approve: false, p_note: n }), 'Rejected, with your note.'); };

  /* ======================================================================
     6. PAY MAINTENANCE (from the flat statement): choose UPI or bank transfer first
     ====================================================================== */
  // Both go straight to the society's own bank account. The resident enters the reference (UTR) from their
  // UPI app or bank; the accountant matches it to the bank statement. MySociety never holds the money.
  const METHOD = { upi: 'UPI', bank: 'Bank transfer', neft: 'NEFT', imps: 'IMPS', rtgs: 'RTGS' };
  const REF = {
    upi: ['UTR from your UPI app', 'In your UPI app, open the payment. It may be called UTR, UPI reference or transaction ID. 12 digits.', 12, 'numeric'],
    neft: ['NEFT reference (UTR)', 'In your bank’s app, open the transfer. 16 letters and digits, starting with the bank’s 4-letter code.', 16, 'text'],
    imps: ['IMPS reference', 'In your bank’s app, open the transfer. 12 digits; your bank may call it the reference number or RRN.', 12, 'numeric'],
    rtgs: ['RTGS reference (UTR)', 'In your bank’s app, open the transfer. 22 letters and digits, starting with the bank’s 4-letter code.', 22, 'text']
  };
  const refOk = (m, v) => ({ upi: /^\d{12}$/, imps: /^\d{12}$/, neft: /^[A-Z]{4}[A-Z0-9]{12}$/, rtgs: /^[A-Z]{4}[A-Z0-9]{18}$/ })[m].test(v);
  const digits = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b % 10).join('');
  const demoRef = (m) => m === 'neft' ? 'DEMON' + digits(11) : m === 'rtgs' ? 'DEMOR5' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + digits(8) : digits(12);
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
        if (p && p.status === 'matched') { end = '<span class="q-ok">Paid</span>'; line = 'Receipt ' + esc(p.receipt_no || '') + ', ' + esc(U.date(p.matched_at)) + ', by ' + esc(METHOD[p.method] || p.method) + '. <button class="link-btn" data-act="pay-info" data-id="' + p.id + '">See payment</button>'; }
        else if (p && p.status === 'awaiting_match') { end = '<span class="muted">Waiting for the bank</span>'; line = 'Paid ' + esc(U.date(p.utr_at)) + ' by ' + esc(METHOD[p.method] || p.method) + ', reference ' + esc(p.utr) + '. The accountant matches it to the bank statement.'; }
        else { end = f.kind === 'family' ? '' : '<button class="btn btn-primary btn-sm" data-act="pay-due" data-id="' + d.id + '">Pay ' + U.inr(d.amount) + '</button>'; line = (p && p.status === 'rejected' ? '<span style="color:var(--bad)">Last payment not accepted: ' + esc(p.reject_reason || '') + '.</span> ' : '') + 'Due ' + esc(U.date(d.due_on)) + '. ' + esc(d.ref); }
        return '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-ico">' + I(p && p.status === 'matched' ? 'check' : 'bill') + '</div><div class="row-main"><b>' + esc(d.label) + ', ' + U.inr(d.amount) + '</b><small>' + line + '</small></div><div class="row-end">' + end + '</div></li>';
      };
      return page(U.head(t('nav.statement'), esc(t('home.flat', { f: f.flat })) + '. ' + esc(t('stmt.rate', { a: (f.sqft || 0).toLocaleString('en-IN'), r: soc.rate.toFixed(2) })), '', U.back('more')) +
        '<div class="panel pad" style="margin-bottom:20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div style="flex:1"><span class="faint">' + esc(t('stmt.dues')) + '</span><p style="font-family:var(--font-display);font-size:var(--fs-num)" class="num">' + U.inr(owing) + '</p></div>' + (owing <= 0 ? '<span class="chip ok settled">' + esc(t('stmt.none')) + '</span>' : '') + '</div>' +
        '<section class="panel">' + (dues.length ? '<ul class="rows">' + dues.map(row).join('') + '</ul>' : U.empty('bill', 'No bills yet', 'Maintenance bills for your flat appear here when the society issues them.')) + '</section>' +
        '<p class="faint" style="margin-top:16px">Pay by UPI or bank transfer, straight into the society’s own bank account. MySociety never holds the money.</p>');
    }
  };

  // The pay sheet: 1. how to pay, 2. pay (QR or bank details), 3. enter the reference
  B.pay = {};   // dueId -> { step, start, kind, status, err }
  const copyBtn = (v, what) => '<button type="button" class="link-btn pay-copy" data-act="copy" data-v="' + esc(v) + '" aria-label="Copy ' + esc(what) + '">Copy</button>';
  ACT.copy = el => { const v = el.dataset.v; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => U.toast('Copied.', 'check'), () => U.toast(v, 'info')); };
  ACT['pay-due'] = el => { const id = el.dataset.id; B.pay[id] = { step: 'choose' }; paySheet(id); };
  ACT['pay-method'] = async el => {
    const id = el.dataset.id, m = el.dataset.m, st = B.pay[id] || (B.pay[id] = {});
    const done = busy(el);
    try { st.start = await B.rpc('start_payment', { p_due: id, p_method: m }); st.step = m; st.kind = m === 'upi' ? 'upi' : 'neft'; st.err = ''; }
    catch (e) { done(); U.toast(B.msg(e), 'info'); return; }
    paySheet(id);
  };
  ACT['pay-back'] = el => { const st = B.pay[el.dataset.id]; if (!st) return; st.step = 'choose'; st.err = ''; paySheet(el.dataset.id); };
  ACT['pay-demo-ref'] = el => { const f = el.closest('form'); if (!f) return; const k = (f.querySelector('[name="pay-kind"]:checked') || {}).value || 'upi'; f.elements.ref.value = demoRef(k); f.elements.ref.focus(); };
  const upiLink = (s) => 'upi://pay?pa=' + encodeURIComponent(s.upi.vpa || '') + '&pn=' + encodeURIComponent(s.upi.payee || '') + '&am=' + encodeURIComponent(s.amount + '.00') + '&cu=INR&tn=' + encodeURIComponent(s.note || '') + '&tr=' + encodeURIComponent(s.ref || '');
  const qrSvg = (text) => { if (!window.qrcode) return ''; const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true, alt: 'UPI QR code', title: 'Scan with any UPI app' }); };
  function paySheet(id) {
    const d = S.dues().find(x => x.id === id), st = B.pay[id]; if (!d || !st) return;
    const head = '<dl class="kv pay-sum"><dt>Amount</dt><dd class="num"><b>' + U.inr(d.amount) + '</b></dd><dt>For</dt><dd>' + esc(d.label) + '</dd></dl>';
    let body;
    if (st.status === 'awaiting_match' || st.status === 'matched') {
      body = head + U.note(st.status === 'matched' ? 'Paid and matched to the bank. Your receipt is on the statement.' : 'Paid. The accountant matches it to the bank statement, then you get a receipt number here and a notification.', 'ok', 'check');
    } else if (st.step === 'choose') {
      const opt = (m, title, sub) => '<button class="row pay-opt" data-act="pay-method" data-id="' + id + '" data-m="' + m + '"><div class="row-ico">' + I('money') + '</div><div class="row-main"><b>' + title + '</b><small>' + sub + '</small></div>' + I('chev', 'chev') + '</button>';
      body = head + '<p class="muted pay-ask">How do you want to pay?</p><div class="pay-opts">' +
        opt('upi', 'UPI', 'Any UPI app. Scan a QR code, or open your UPI app on this phone.') +
        opt('bank', 'Bank transfer', 'NEFT, IMPS or RTGS from your bank’s app or website.') + '</div>' +
        '<p class="faint">Either way the money goes straight to the society’s bank account.</p>';
    } else {
      const s = st.start, upi = st.step === 'upi', phone = matchMedia('(pointer: coarse)').matches, k = REF[st.kind];
      let pay;
      if (upi) {
        pay = (phone ? '<a class="btn btn-primary btn-block" href="' + esc(upiLink(s)) + '">Open UPI app</a>' : '<figure class="upi-qr">' + qrSvg(upiLink(s)) + '<figcaption class="faint">Scan with any UPI app on your phone</figcaption></figure>') +
          '<dl class="kv"><dt>Pay to</dt><dd>' + esc(s.upi.payee || '') + '<br><span class="num">' + esc(s.upi.vpa) + '</span> ' + copyBtn(s.upi.vpa, 'UPI ID') + '</dd></dl>';
      } else {
        const b = s.bank, line = (k2, v, what, num) => '<dt>' + k2 + '</dt><dd' + (num ? ' class="num"' : '') + '>' + esc(v) + ' ' + copyBtn(v, what) + '</dd>';
        pay = '<p class="muted">Add the society as a payee in your bank’s app, then send exactly ' + U.inr(s.amount) + '.</p><dl class="kv">' +
          line('Account name', b.account_name, 'account name') + line('Account number', b.account_no, 'account number', true) + line('IFSC', b.ifsc, 'IFSC', true) +
          '<dt>Bank</dt><dd>' + esc(b.bank_name) + (b.branch ? ', ' + esc(b.branch) : '') + '</dd>' + line('Remarks', s.ref, 'reference for the remarks', true) + '</dl>';
      }
      const demo = s.demo ? U.note(upi ? 'Demo UPI ID: it ends in @demo, which no UPI app accepts, so no money can move.' : 'Demo account: the IFSC starts with DEMO, which no bank accepts, so no money can move.', '', 'info') : '';
      const kinds = upi ? '<input type="hidden" name="pay-kind" value="upi">' : '<fieldset class="pay-kinds"><legend>How did you send it?</legend>' + ['neft', 'imps', 'rtgs'].map(m => '<label><input type="radio" name="pay-kind" value="' + m + '"' + (st.kind === m ? ' checked' : '') + '> ' + METHOD[m] + '</label>').join('') + '</fieldset>';
      body = head + pay + demo +
        '<form data-form="pay-ref" data-id="' + id + '" class="stack" novalidate><h3 class="ho-sub">After you pay</h3>' + kinds +
        '<label class="field"><span id="ref-label">' + esc(k[0]) + '</span><input class="input num" name="ref" inputmode="' + k[3] + '" autocapitalize="characters" autocomplete="off" maxlength="' + (k[2] + 4) + '" required aria-describedby="ref-help"><small id="ref-help">' + esc(k[1]) + (s.demo ? ' <button type="button" class="link-btn" data-act="pay-demo-ref">Fill a demo reference</button>' : '') + '</small></label>' +
        (st.err ? '<p class="err-msg" role="alert">' + esc(st.err) + '</p>' : '') + '<button class="btn btn-primary btn-block" type="submit">I’ve paid</button>' +
        '<button type="button" class="link-btn" data-act="pay-back" data-id="' + id + '">Pay another way</button></form>';
    }
    U.sheet(st.step === 'upi' ? 'Pay by UPI' : st.step === 'bank' ? 'Pay by bank transfer' : 'Pay maintenance', '<div class="stack">' + body + '</div>');
  }
  // Switching NEFT / IMPS / RTGS changes what the reference looks like
  document.addEventListener('change', e => {
    const el = e.target; if (!el || el.name !== 'pay-kind') return;
    const f = el.closest('form'), st = f && B.pay[f.dataset.id]; if (!st) return;
    st.kind = el.value; const k = REF[el.value];
    document.getElementById('ref-label').textContent = k[0];
    const help = document.getElementById('ref-help'); help.firstChild.textContent = k[1] + ' ';
    f.elements.ref.maxLength = k[2] + 4; f.elements.ref.inputMode = k[3];
  });
  FORM['pay-ref'] = async f => {
    const id = f.dataset.id, st = B.pay[id]; if (!st || !st.start) return;
    const kind = (f.querySelector('[name="pay-kind"]:checked') || f.querySelector('[name="pay-kind"]')).value;
    const ref = f.elements.ref.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    st.kind = kind;
    if (!refOk(kind, ref)) { st.err = 'That doesn’t look like ' + (kind === 'upi' ? 'a UPI UTR' : 'an ' + METHOD[kind] + ' reference') + ': ' + REF[kind][1].split('. ').slice(-1)[0]; paySheet(id); return; }
    busy(f.querySelector('button[type="submit"]'), 'Recording…');
    try { const r = await B.rpc('submit_payment_ref', { p_payment: st.start.payment_id, p_method: kind, p_ref: ref }); st.status = r.status; st.err = ''; }
    catch (e) { st.err = B.msg(e); }
    paySheet(id);
    try { await B.reloadMoney(); } catch (e) { /* noted */ }
    MS.render();
  };
  // One payment, as a sheet (from a list) or as a page (from a notification: #payment-<id>)
  const payDl = (p) => {
    const line = S.bankLines().find(l => l.payment_id === p.id) || S.bankLines().find(l => p.utr && l.utr === p.utr);
    return '<dl class="kv"><dt>Flat</dt><dd>' + esc(p.flat) + '</dd><dt>Amount</dt><dd class="num">' + U.inr(p.amount) + '</dd><dt>Paid by</dt><dd>' + esc(METHOD[p.method] || p.method) + '</dd><dt>Status</dt><dd>' + esc({ started: 'Started, no reference yet', awaiting_match: 'Waiting for the bank', matched: 'Matched to the bank', rejected: 'Not accepted' }[p.status] || p.status) + '</dd>' +
      (p.utr ? '<dt>Reference</dt><dd class="num">' + esc(p.utr) + '</dd>' : '') + (p.utr_at ? '<dt>Paid on</dt><dd>' + esc(U.dateTime(p.utr_at)) + '</dd>' : '') + (p.receipt_no ? '<dt>Receipt</dt><dd class="num">' + esc(p.receipt_no) + '</dd>' : '') + (p.reject_reason ? '<dt>Reason</dt><dd>' + esc(p.reject_reason) + '</dd>' : '') +
      (line ? '<dt>Bank line</dt><dd><button class="link-btn" data-act="bank-info" data-id="' + line.id + '">' + esc(U.date(line.value_date)) + ', ' + U.inr(line.amount) + '</button></dd>' : '') + '</dl>';
  };
  ACT['pay-info'] = el => {
    const p = S.payments().find(x => x.id === el.dataset.id); if (!p) return;
    U.sheet('Payment ' + p.ref, payDl(p));
  };
  R['payment-'] = {
    title: () => 'Payment',
    render(id) {
      const back = U.back(finance() ? 'collections' : 'statement');
      const p = S.payments().find(x => x.id === id);
      if (!p) return page(U.head('Payment', '', '', back) + U.note('This payment isn’t one you can see, or it was removed when the demo was reset.', '', 'info'));
      return page(U.head('Payment ' + p.ref, esc(p.flat) + ', ' + U.inr(p.amount), '', back) + '<section class="panel pad">' + payDl(p) + '</section>');
    }
  };
  ACT['bank-info'] = el => {
    const l = S.bankLines().find(x => x.id === el.dataset.id); if (!l) return;
    const p = l.payment_id && S.payments().find(x => x.id === l.payment_id);
    U.sheet('Bank line', '<dl class="kv"><dt>Date</dt><dd>' + esc(U.date(l.value_date)) + '</dd><dt>Amount</dt><dd class="num">' + U.inr(l.amount) + '</dd>' + (l.utr ? '<dt>Reference</dt><dd class="num">' + esc(l.utr) + '</dd>' : '') + '<dt>Narration</dt><dd>' + esc(l.narration || '') + '</dd><dt>Imported</dt><dd>' + esc(U.dateTime(l.imported_at)) + '</dd><dt>Matched to</dt><dd>' + (p ? '<button class="link-btn" data-act="pay-info" data-id="' + p.id + '">Payment ' + esc(p.ref) + ', ' + esc(p.flat) + '</button>' : 'Nothing yet') + '</dd></dl>');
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
          '<td data-label="Paid by">' + esc(METHOD[p.method] || p.method) + '</td><td data-label="Reference" class="num">' + esc(p.utr || '') + '</td><td data-label="Waiting" class="num r">' + daysSince(p.utr_at || p.created_at) + ' day' + (daysSince(p.utr_at || p.created_at) === 1 ? '' : 's') + '</td>' +
          '<td data-label="" class="q-dec"><div class="q-acts"><button class="btn btn-ghost btn-sm" data-act="col-reject" data-id="' + p.id + '">Reject</button><button class="btn btn-primary btn-sm" data-act="col-match" data-id="' + p.id + '">Match</button></div></td></tr>';
      };
      const free = lines.filter(l => !l.payment_id);
      return page('<div class="pg-head"><h1>Collections</h1><p class="lede">' + period + '. ' + src('matched', U.inr(sum(matched))) + ' matched, ' + src('waiting', U.inr(sum(waiting))) + ' waiting for the bank, ' + src('unpaid', unpaid.length.toLocaleString('en-IN')) + ' flat' + (unpaid.length === 1 ? '' : 's') + ' not yet paid.</p></div>' +
        '<section class="panel pad stack" style="margin-bottom:20px"><h2>Import the bank statement</h2><p class="faint">A CSV from the society’s bank: date, amount, reference (UTR) and narration. Lines already imported are skipped. A payment whose reference and amount match a line is matched at once, whether paid by UPI, NEFT, IMPS or RTGS.</p>' +
        '<div class="cluster"><label class="btn btn-primary">' + I('upload') + 'Choose a CSV file<input type="file" accept=".csv,text/csv" data-col-csv hidden></label><button class="btn btn-ghost" data-act="col-demo">Use the demo statement</button></div>' +
        (r ? U.note(esc(r.imported + ' line' + (r.imported === 1 ? '' : 's') + ' imported' + (r.skipped ? ', ' + r.skipped + ' already there' : '') + '. ' + r.matched + ' payment' + (r.matched === 1 ? '' : 's') + ' matched.' + (r.amount_differs ? ' ' + r.amount_differs + ' payment' + (r.amount_differs === 1 ? '’s amount differs' : 's’ amounts differ') + ' from the bank: check below.' : '')), r.amount_differs ? 'warn' : 'ok', 'check') : '') + '</section>' +
        '<section class="panel q-panel" style="margin-bottom:20px"><div class="panel-h"><h2>Waiting for the bank, ' + waiting.length + '</h2></div>' +
        (waiting.length ? '<table class="q-table"><thead><tr><th>Flat</th><th class="r">Amount</th><th>Paid by</th><th>Reference</th><th class="r">Waiting</th><th></th></tr></thead><tbody>' + waiting.map(row).join('') + '</tbody></table>' : U.empty('check', 'Nothing waiting', 'Payments appear here when a resident enters the reference from their UPI app or bank.')) + '</section>' +
        (free.length ? '<section class="panel"><div class="panel-h"><h2>Bank lines not matched to a payment, ' + free.length + '</h2></div><ul class="rows">' + free.map(l => '<li><button class="row" data-act="bank-info" data-id="' + l.id + '"><div class="row-main"><b>' + esc(l.narration || 'Bank credit') + '</b><small>' + esc(U.date(l.value_date)) + (l.utr ? '. Reference ' + esc(l.utr) : '') + '</small></div><div class="row-end num">' + U.inr(l.amount) + '</div></button></li>').join('') + '</ul></section>' : ''));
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
    U.sheet(k === 'waiting' ? 'Waiting for the bank' : 'Matched', '<ul class="rows" style="margin:0 -24px">' + pays.map(p => '<li><button class="row" data-act="pay-info" data-id="' + p.id + '"><div class="row-main"><b>' + esc(p.flat) + '</b><small>' + esc(METHOD[p.method] || p.method) + '. ' + (p.receipt_no ? 'Receipt ' + esc(p.receipt_no) : 'Reference ' + esc(p.utr || '')) + '</small></div><div class="row-end num">' + U.inr(p.amount) + '</div></button></li>').join('') + '</ul>');
  };
  // Bank CSV: date, amount, utr, narration (headers in any order)
  function importCsv(text, demoExtra) {
    const rows = U.parseCsv(text); if (rows.length < 2) { U.toast('That file has no rows.', 'info'); return; }
    const head = rows[0].map(h => h.trim().toLowerCase());
    const col = (re) => head.findIndex(h => re.test(h));
    const ci = { date: col(/date/), amount: col(/amount|credit/), utr: col(/utr|ref/), narration: col(/narration|description|particular/) };
    if (ci.date < 0 || ci.amount < 0) { U.toast('The file needs a date and an amount column.', 'info'); return; }
    const lines = rows.slice(1).map(r => ({ date: (r[ci.date] || '').trim(), amount: +String(r[ci.amount] || '').replace(/[^\d.]/g, ''), utr: ci.utr >= 0 ? (r[ci.utr] || '').trim() : '', narration: ci.narration >= 0 ? (r[ci.narration] || '').trim() : '' })).filter(l => l.date && l.amount > 0);
    const total = lines.reduce((a, l) => a + l.amount, 0);
    U.sheet('Import the bank statement', '<div class="stack"><p>' + lines.length + ' credit line' + (lines.length === 1 ? '' : 's') + ', ' + U.inr(total) + ' in all, ' + lines.filter(l => l.utr).length + ' with a reference.' + (demoExtra ? ' Demo: includes ' + demoExtra + ' credit' + (demoExtra === 1 ? '' : 's') + ' for payments entered in this demo, as the bank would show ' + (demoExtra === 1 ? 'it' : 'them') + '.' : '') + '</p><table class="q-table imp-prev"><tbody>' + lines.map(l => '<tr><td data-label="Line">' + esc(l.narration || 'No narration') + '<small>' + esc(U.date(l.date, { day: 'numeric', month: 'short' })) + '</small></td><td data-label="Amount" class="num r">' + U.inr(l.amount) + '</td></tr>').join('') + '</tbody></table><button class="btn btn-primary btn-block" data-act="col-import">Import ' + lines.length + ' line' + (lines.length === 1 ? '' : 's') + '</button></div>');
    B.pendingImport = lines;
  }
  document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.colCsv != null && el.files && el.files[0]) { el.files[0].text().then(importCsv); el.value = ''; } });
  // Demo statement: last month's lines, plus a credit for each payment entered in this demo, as the bank would show it
  const NARR = { upi: 'UPI/CR/', imps: 'IMPS/P2A/', neft: 'NEFT/', rtgs: 'RTGS/' };
  ACT['col-demo'] = el => {
    const done = busy(el, 'Loading…');
    fetch('demo/bank-statement-dec-2026.csv', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('The demo statement is missing.'); return r.text(); }).then(text => {
      const known = new Set(S.bankLines().map(l => l.utr).filter(Boolean)), today = new Date().toISOString().slice(0, 10);
      const extra = S.payments().filter(p => p.status === 'awaiting_match' && p.utr && !known.has(p.utr) && text.indexOf(p.utr) < 0)
        .map(p => [today, p.amount, p.utr, (NARR[p.method] || 'BANK/') + p.utr + '/FLAT ' + p.flat].join(','));
      importCsv(text.trim() + (extra.length ? '\n' + extra.join('\n') : ''), extra.length);
    }, e => U.toast(B.msg(e), 'info')).then(done);
  };
  ACT['col-import'] = el => { busy(el, 'Importing…'); const lines = B.pendingImport || []; run(() => B.rpc('import_bank_lines', { p_society: S.soc().id, p_lines: lines }), null, r => { B.importResult = r; B.pendingImport = null; U.closeSheet(); }); };
  ACT['col-match'] = el => {
    const p = S.payments().find(x => x.id === el.dataset.id), free = S.bankLines().filter(l => !l.payment_id).sort((a, b) => (b.utr === p.utr) - (a.utr === p.utr) || Math.abs(a.amount - p.amount) - Math.abs(b.amount - p.amount));
    U.sheet('Match ' + p.flat + ', ' + U.inr(p.amount), '<p class="muted" style="margin-bottom:12px">Pick the bank line for this payment: ' + esc(METHOD[p.method] || p.method) + ', reference ' + esc(p.utr) + '.</p>' + (free.length ? '<ul class="rows" style="margin:0 -24px">' + free.map(l => '<li><button class="row" data-act="col-match-go" data-p="' + p.id + '" data-l="' + l.id + '"><div class="row-main"><b>' + esc(l.narration || 'Bank credit') + '</b><small>' + esc(U.date(l.value_date)) + (l.utr ? '. Reference ' + esc(l.utr) + (l.utr === p.utr ? ', same reference' : '') : '') + '</small></div><div class="row-end num"' + (l.amount !== p.amount ? ' style="color:var(--bad)"' : '') + '>' + U.inr(l.amount) + '</div></button></li>').join('') + '</ul>' : U.empty('file', 'No bank lines to match', 'Import the bank statement first.')));
  };
  ACT['col-match-go'] = el => { U.closeSheet(); run(() => B.rpc('match_payment', { p_payment: el.dataset.p, p_line: el.dataset.l }), 'Matched. The receipt is issued and the books are updated.'); };
  ACT['col-reject'] = el => reasonForm('Reject this payment', 'The resident sees your reason, so say what they should do, for example pay the ₹50 difference.', 'Reject the payment', 'col-reject', el.dataset.id);
  FORM['col-reject'] = f => { const r = f.elements.reason.value.trim(); if (r.length < 8) { f.querySelector('.err-msg').hidden = false; return; } U.closeSheet(); run(() => B.rpc('reject_payment', { p_payment: f.dataset.id, p_reason: r }), 'Rejected. The resident has been told why.'); };

  /* ======================================================================
     7b. FINGERPRINT FOR HANDOVERS (on More, for everyone signed in)
     ====================================================================== */
  // The fingerprint, face or screen lock never leaves the device: the browser signs a challenge and the
  // database checks, from the sign-in token, that it happened in the last 5 minutes before a post moves.
  const baseMore = R.more;
  if (baseMore) R.more = {
    title: baseMore.title,
    render() {
      let html = baseMore.render();
      const cut = html.lastIndexOf('<button class="btn btn-ghost btn-block" data-act="signout">');
      if (cut >= 0) html = html.slice(0, cut) + fpCard() + html.slice(cut);
      const first = html.indexOf('</section>');   // after the profile card
      return first < 0 ? html : html.slice(0, first + 10) + moreSections() + html.slice(first + 10);
    }
  };
  B.fpMsg = '';
  function fpCard() {
    const head = '<section class="panel pad stack"><h2>Fingerprint for handovers</h2><p class="faint">Handing over a committee post is confirmed with your fingerprint, face or screen lock. It stays on your device; MySociety only checks that it matches.</p>';
    if (!B.fp.supported()) return head + U.note(esc(B.fp.why()), '', 'info') + '</section>';
    const st = B.get('factors', () => B.fp.factors());
    if (st.state === 'loading') return head + '<p class="muted">Checking…</p></section>';
    if (st.state === 'error') return head + failed(st.error, 'factors') + '</section>';
    const list = st.data;
    return head + (list.length ? '<ul class="rows fp-list">' + list.map(f => '<li class="row" style="cursor:default"><div class="row-ico">' + I('lock') + '</div><div class="row-main"><b>' + esc(f.friendly_name || 'Fingerprint') + '</b><small>Set up ' + esc(U.dateTime(f.created_at)) + '</small></div><div class="row-end"><button class="btn btn-ghost btn-sm" data-act="fp-remove" data-id="' + f.id + '">Remove</button></div></li>').join('') + '</ul>'
        : '<p>None set up yet. You can do it now, or the first time you hand over a post.</p>') +
      (B.fpMsg ? '<p class="err-msg" role="alert">' + esc(B.fpMsg) + '</p>' : '') +
      '<div class="cluster"><button class="btn btn-ghost" data-act="fp-setup">' + I('lock') + (list.length ? 'Set up on this device too' : 'Set up on this device') + '</button></div>' +
      '<p class="faint">Adding or removing one is written in the society log and you’re told, so nobody can add theirs quietly.</p></section>';
  }
  ACT['fp-setup'] = async el => {
    const done = busy(el, 'Waiting for your fingerprint…'); B.fpMsg = '';
    try { await B.fp.setUp(); localStorage.setItem(fpMark(), '1'); U.toast('Set up. You can use it to hand over a post.', 'check'); }
    catch (e) { B.fpMsg = B.fp.msg(e); done(); }
    B.drop('factors'); B.drop('ho:'); try { await B.refresh(); } catch (e) { /* noted */ } MS.render({ shell: true });
  };
  // Removing one needs a fresh check first (the sign-in service asks for it), so a borrowed phone can't strip it.
  ACT['fp-remove'] = async el => {
    const done = busy(el, 'Confirm with your fingerprint…'); B.fpMsg = '';
    try { await B.fp.check(); await B.fp.remove(el.dataset.id); U.toast('Removed.', 'check'); }
    catch (e) { B.fpMsg = B.fp.msg(e); done(); }
    B.drop('factors'); B.drop('ho:'); try { await B.refresh(); } catch (e) { /* noted */ } MS.render({ shell: true });
  };

  /* ======================================================================
     8. LOG CHECK (Society page, every member)
     ====================================================================== */
  // How a MySociety request reads in the log: as an ask ("asked to …") and once done ("MySociety …")
  // (new_code and confirm_for_party are from the earlier code-based handover; old log entries still use them)
  const ASK = { new_code: 'issue a new code', resolve_escalation: 'resolve the objection so the handover can go ahead', confirm_for_party: 'confirm the handover', cancel_handover: 'cancel the handover', hand_over_for_outgoing: 'hand over for the outgoing member', change_settings: 'change the handover settings' };
  const DONE = { new_code: 'issued a new code', resolve_escalation: 'resolved the objection, so the handover can go ahead', confirm_for_party: 'confirmed the handover', cancel_handover: 'cancelled the handover', hand_over_for_outgoing: 'handed over the post', change_settings: 'changed the handover settings' };
  const setWords = (s) => s ? s.approval_days + ' days to approve, ' + s.new_factor_wait_hours + ' hours wait for a new fingerprint' : '';
  const say = (e) => {
    const d = e.details || {}, who = e.actor_name || 'MySociety';
    const inr = (n) => n != null ? U.inr(n) : '';
    switch (e.action) {
      case 'election.recorded': return who + ' recorded the election held on ' + (d.held_on ? U.date(d.held_on) : '') + ((d.changing || []).length ? '. ' + d.changing.join(', ') + (d.changing.length === 1 ? ' changes' : ' change') + ' hands.' : '.');
      case 'handover.started': return who + ' started the ' + B.postName(d.post) + ' handover, ' + (d.from || '') + ' to ' + (d.to || '') + '. The committee votes.';
      case 'handover.approved': case 'handover.approve': return who + ' approved the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover' + (d.round > 1 ? ' in round ' + d.round : '') + (d.demo ? ' (demo vote, entered by ' + (d.entered_by || 'MySociety') + ')' : '') + '.';
      case 'handover.objected': case 'handover.object': return who + ' rejected the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover' + (d.round > 1 ? ' in round ' + d.round : '') + (d.demo ? ' (demo vote, entered by ' + (d.entered_by || 'MySociety') + ')' : '') + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'handover.round_rejected': return 'Round ' + (d.round || 1) + ' of the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover closed without approval: ' + (d.approved || 0) + ' approved, ' + (d.rejected || []).length + ' rejected' + ((d.missing || []).length ? ', ' + d.missing.length + ' did not vote' : '') + '. It went back to the outgoing member, and MySociety was told.';
      case 'handover.restarted': return who + ' started round ' + (d.round || 2) + ' of the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover' + (d.note ? ': “' + d.note + '”' : '.');
      case 'handover.codes_issued': return 'Both handover codes were issued.';
      case 'handover.code_opened': return who + ' opened their handover code.';
      case 'handover.code_wrong': return who + ' entered a wrong code. ' + (d.tries_left == null ? '' : d.tries_left <= 0 ? 'The code is now locked.' : d.tries_left + (d.tries_left === 1 ? ' try left.' : ' tries left.'));
      case 'handover.confirmed': return who + ' confirmed the handover with their code.';
      case 'handover.recipient_corrected': return who + ' changed who gets the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'post from ' + (d.from || '?') + ' to ' + (d.to || '?') + (d.method ? ', confirmed by ' + d.method : '') + (d.reason ? ': “' + d.reason + '”' : '') + '. The committee votes again.';
      case 'handover.ready': return (d.voters != null && d.approved < d.voters ? 'MySociety resolved the ' : 'The committee approved the ') + (d.post ? B.postName(d.post) + ' ' : '') + 'handover' + (d.voters && d.approved === d.voters ? ', ' + d.approved + ' of ' + d.voters : '') + '. ' + (d.from ? d.from + ' can hand over now.' : 'The outgoing member can hand over now.');
      case 'handover.completed': return (d.by === 'outgoing' ? (d.from || who) + ' handed over the ' + (d.post ? B.postName(d.post) + ' ' : '') + 'post' + (d.method ? ', confirmed by ' + d.method : '') : 'The ' + (d.post ? B.postName(d.post) + ' ' : '') + 'handover completed' + (d.by === 'mysociety' ? ' by two MySociety team members' : '')) + (d.to ? '. ' + d.to + ' now holds the post.' : '.');
      case 'security.fingerprint_added': return who + ' set up a fingerprint or screen lock' + (d.device ? ' (' + d.device + ')' : '') + '.';
      case 'security.fingerprint_removed': return who + ' removed a fingerprint or screen lock' + (d.device ? ' (' + d.device + ')' : '') + '.';
      case 'mysociety.change_settings': return 'MySociety changed the handover settings' + (d.before ? ' from ' + setWords(d.before) : '') + (d.after ? ' to ' + setWords(d.after) : '') + '. Asked by ' + (d.asked_by || '?') + ', approved by ' + (d.approved_by || '?') + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'handover.escalated': return 'The handover went to MySociety' + (d.reason ? ' (' + d.reason + ').' : '.');
      case 'mysociety.requested': return who + ' (MySociety) asked to ' + (ASK[d.kind] || String(d.kind || '').replace(/_/g, ' ')) + (d.for ? ' for ' + d.for : '') + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'mysociety.rejected': return who + ' (MySociety) turned down a request to ' + (ASK[d.kind] || String(d.kind || '').replace(/_/g, ' ')) + (d.note ? ': “' + d.note + '”' : '.');
      case 'ledger.reversed': return who + ' reversed a ledger entry of ' + inr(d.amount) + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'payment.started': return who + ' started paying ' + inr(d.amount) + ' by ' + (d.method === 'bank' ? 'bank transfer' : METHOD[d.method || 'upi'] || d.method) + '.';
      case 'payment.utr_submitted': return who + ' entered the ' + (METHOD[d.method || 'upi'] || 'payment') + ' reference for ' + (d.amount != null ? inr(d.amount) : 'a payment') + '.';
      case 'payment.matched': return 'A ' + (d.method ? METHOD[d.method] + ' ' : '') + 'payment of ' + inr(d.amount) + ' was matched to the bank' + (d.receipt ? ', receipt ' + d.receipt : '') + '.';
      case 'payment.rejected': return who + ' rejected a payment' + (d.reason ? ': “' + d.reason + '”' : '.');
      case 'bank.imported': return who + ' imported ' + (d.lines || 0) + ' bank lines; ' + (d.matched || 0) + ' payments matched.';
      case 'bill.approve': return who + ' approved ' + (d.vendor || 'a bill') + ', ' + inr(d.amount) + '.';
      case 'bill.hold': return who + ' held ' + (d.vendor || 'a bill') + ', ' + inr(d.amount) + (d.note ? ': “' + d.note + '”' : '.');
      default:
        if (/^mysociety\./.test(e.action)) return 'MySociety ' + (DONE[e.action.slice(10)] || e.action.slice(10).replace(/_/g, ' ')) + (d.for ? ' for ' + d.for : '') + '. Asked by ' + (d.asked_by || '?') + ', approved by ' + (d.approved_by || '?') + (d.reason ? ': “' + d.reason + '”' : '.');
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
  // Step 0: a sitting committee member records the election here; then the Handovers tab shows until all is handed over
  const hoSub = () => {
    const open = S.handovers().filter(h => !['completed', 'cancelled'].includes(h.status)).length;
    if (open) return open + ' in progress';
    return !B.phase() && ['chair', 'secretary', 'treasurer', 'committee'].some(has) ? 'Held an election? Record the result here to start the handovers.' : 'None in progress';
  };
  R['society-'].render = (id) => baseSociety(id).replace('<div class="bill-grid">', '<section class="panel" style="margin-bottom:24px"><ul class="rows"><li><a class="row" href="#handovers"><div class="row-ico">' + I('shield') + '</div><div class="row-main"><b>Committee handovers</b><small>' + hoSub() + '</small></div>' + I('chev', 'chev') + '</a></li><li><a class="row" href="#log"><div class="row-ico">' + I('log') + '</div><div class="row-main"><b>Society log</b><small>Check that no record was changed</small></div>' + I('chev', 'chev') + '</a></li></ul></section><div class="bill-grid">');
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
