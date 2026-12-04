/* Works (migration 16): a problem in the society, from report to the owners' choice of vendor.
   A resident reports it (typed or spoken, with a photo). The committee records the technician's visit with
   rough repair and replace costs; owners vote (one vote per flat). The committee invites vendors by one-time
   link; quotes stay sealed until all are in or the deadline passes. The committee shortlists 3, owners pick,
   the work goes to their choice. Emergency stopgap up to ₹25,000 without a vote, ratified by owners later.
   The database decides every rule; this file only shows the state and calls its actions.
   Also the signed-out vendor quote page (#quote-<token>) and MS.dictate (speak into any text field). */
window.MS = window.MS || {};
(function () {
  const B = MS.backend, U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};
  const page = (h) => '<div class="page">' + h + '</div>';

  /* ---------- speak into a text field (browser speech recognition; hidden where unsupported) ---------- */
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  MS.dictate = {
    supported: !!Rec,
    button: (target, label) => Rec ? '<button type="button" class="btn btn-ghost btn-sm voice-mic" data-wk="mic" data-t="' + esc(target) + '" aria-pressed="false" aria-label="' + esc(label || 'Speak instead of typing') + '">' + I('mic') + '</button>' : '',
    start(btn, onFinal) {
      if (!Rec) return;
      if (rec) { rec.stop(); return; }
      const el = document.getElementById(btn.dataset.t); if (!el) return;
      const base = el.value.trim() ? el.value.trim() + ' ' : '';
      rec = new Rec(); rec.lang = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' }[MS.lang] || 'en-IN'; rec.interimResults = true;
      rec.onresult = (e) => { el.value = base + Array.from(e.results).map(r => r[0].transcript).join(''); const last = e.results[e.results.length - 1]; if (last.isFinal && onFinal) onFinal(el); };
      rec.onerror = (e) => { if (e.error === 'not-allowed') U.toast('Microphone permission was refused. Type instead.', 'info'); };
      rec.onend = () => { rec = null; btn.classList.remove('listening'); btn.setAttribute('aria-pressed', 'false'); };
      btn.classList.add('listening'); btn.setAttribute('aria-pressed', 'true'); rec.start();
    }
  };

  const ACT = {}, FORM = {};
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-wk]'); if (!el) return;
    const fn = ACT[el.dataset.wk]; if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-wkform]'); if (!f || !FORM[f.dataset.wkform]) return;
    e.preventDefault(); FORM[f.dataset.wkform](f);
  });
  ACT.mic = el => MS.dictate.start(el);

  if (!B || !B.online) {
    ['works', 'work-', 'work-new', 'quote-'].forEach(k => { R[k] = { title: () => 'Works', render: () => page(U.head('Works') + U.note('Works read the live database. Turn it on in More, under Demo controls.', '', 'info')) }; });
    return;
  }

  /* ---------- navigation: Works for owners and the committee, third in the main group ---------- */
  MS.NAV_LABEL.works = ['Works', 'flag'];
  ['owner', 'chair', 'secretary', 'treasurer', 'committee'].forEach(r => {
    const n = MS.NAV[r]; if (!n) return;
    MS.NAV[r] = { get tabs() { return n.tabs; }, get side() { const s = n.side; if (s[0] && !s[0][1].includes('works')) s[0][1].splice(Math.min(2, s[0][1].length), 0, 'works'); return s; } };
  });

  /* ---------- shared bits ---------- */
  const SOC = () => S.soc().id;
  const list = () => B.get('wk:list', () => B.rpc('works_list', { p_society: SOC() }));
  const detail = (id) => B.get('wk:' + id, () => B.rpc('work_detail', { p_work: id }));
  const loading = (what) => '<section class="panel pad" aria-busy="true"><p class="muted">' + esc(what) + '</p></section>';
  const failed = (err, k) => U.note(esc(err) + ' <button class="link-btn" data-wk="retry" data-k="' + esc(k) + '">Try again</button>', 'bad', 'info');
  ACT.retry = el => { B.drop(el.dataset.k); MS.render(); };
  const busy = (el, label) => { if (!el) return () => {}; const html = el.innerHTML; el.disabled = true; el.setAttribute('aria-busy', 'true'); if (label) el.textContent = label; return () => { el.disabled = false; el.removeAttribute('aria-busy'); el.innerHTML = html; }; };
  // Call a database action; on success refresh works and say so; on refusal show the database's sentence
  const act = async (el, label, fn, ok) => {
    const done = busy(el, label);
    try {
      const r = await fn();
      if (ok) U.toast(typeof ok === 'function' ? ok(r) : ok, 'check');
      B.drop('wk:'); B.refresh().then(() => MS.render({ shell: true }), () => MS.render());
      return r;
    } catch (e) { done(); U.toast(B.msg(e), 'info'); return null; }
  };
  const ST = { reported: ['Reported', 'warn'], option_vote: ['Owners voting', 'brand'], quoting: ['Collecting quotes', ''], shortlisting: ['Shortlisting', ''],
    vendor_vote: ['Owners choosing vendor', 'brand'], awarded: ['Awarded', 'ok'], in_progress: ['In progress', ''], completed: ['Done, to pay', 'ok'],
    closed: ['Paid and closed', 'ok'], cancelled: ['Cancelled', ''] };
  const chip = (s) => '<span class="chip ' + (ST[s] || ['', ''])[1] + (['closed', 'cancelled'].includes(s) ? ' settled' : '') + '">' + esc((ST[s] || [s])[0]) + '</span>';
  const LAKH = 100000;

  /* ======================================================================
     1. LIST
     ====================================================================== */
  R.works = {
    title: () => 'Works',
    render() {
      const L = list();
      const head = U.head('Works', 'Problems in the society, from report to repair. Owners make the big choices: one vote per flat.',
        '<a class="btn btn-primary" href="#work-new">' + I('plus') + 'Report a problem</a>');
      const intro = MS.worksIntro ? MS.worksIntro() : '';
      if (L.state === 'loading') return page(head + intro + loading('Loading works…'));
      if (L.state === 'error') return page(head + intro + failed(L.error, 'wk:list'));
      const rows = L.data || [];
      if (!rows.length) return page(head + intro + U.empty('flag', 'Nothing reported', 'When something breaks, report it here with a photo. The committee takes it from there.'));
      return page(head + intro + '<section class="panel"><ul class="rows">' + rows.map(w => {
        const toVote = (w.polls || []).some(p => p.to_vote > 0);
        return '<li><a class="row" href="#work-' + w.id + '"><div class="row-main"><b>' + esc(w.title) + '</b><small>' + esc(w.reporter) + ', ' + esc(U.date(w.reported_at)) + (w.location ? '. ' + esc(w.location) : '') + '</small>' +
          (toVote ? '<small class="q-hold">Your flat has a vote to cast</small>' : '') + (w.emergency_amount ? '<small>Emergency fix ' + U.inr(w.emergency_amount) + '</small>' : '') +
          '</div><div class="row-end">' + chip(w.status) + '</div></a></li>';
      }).join('') + '</ul></section>');
    }
  };

  /* ======================================================================
     2. REPORT A PROBLEM: type or speak, add a photo
     ====================================================================== */
  R['work-new'] = {
    title: () => 'Report a problem',
    render() {
      const pre = MS.worksPrefill || {};   // the walkthrough fills in its sample problem
      return page(U.head('Report a problem', 'Say what is wrong. The committee is told at once and gets it checked.', '', U.back('works')) +
        '<form data-wkform="report" class="panel pad stack" novalidate>' +
        '<div class="field"><span>What is wrong</span><div class="cluster wk-say"><input class="input" id="wk-title" name="title" maxlength="120" required placeholder="For example: STP outlet pipe leaking" value="' + esc(pre.title || '') + '">' + MS.dictate.button('wk-title', 'Speak what is wrong') + '</div></div>' +
        '<div class="field"><span>Details</span><div class="cluster wk-say"><textarea class="input" id="wk-desc" name="desc" rows="4" maxlength="2000" placeholder="What you saw, since when">' + esc(pre.desc || '') + '</textarea>' + MS.dictate.button('wk-desc', 'Speak the details') + '</div>' +
        (MS.dictate.supported ? '<small>Press the microphone and speak in English, Hindi or Kannada.</small>' : '') + '</div>' +
        '<label class="field"><span>Where</span><input class="input" name="loc" maxlength="120" placeholder="For example: Basement, STP room" value="' + esc(pre.loc || '') + '"></label>' +
        '<label class="field"><span>Photo</span><input class="input" type="file" name="photo" accept="image/*" capture="environment"><small>Optional. Up to 8 MB.</small></label>' +
        '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Report it</button>' +
        '<p class="faint">Everyone in the society can follow it. The society log records each step.</p></form>');
    }
  };
  FORM.report = async f => {
    const err = f.querySelector('.err-msg'), fail = (m) => { err.textContent = m; err.hidden = false; };
    const title = f.elements.title.value.trim();
    if (title.length < 3) return fail('Say in a few words what is wrong.');
    const done = busy(f.querySelector('[type="submit"]'), 'Reporting…');
    try {
      let path = null;
      const file = f.elements.photo.files && f.elements.photo.files[0];
      if (file) {
        if (!/^image\//.test(file.type)) throw new Error('Choose a photo.');
        if (file.size > 8e6) throw new Error('The photo is over 8 MB. Choose a smaller one.');
        const ext = ((file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)) || 'jpg';
        path = SOC() + '/works/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        const { error } = await B.client.storage.from('society-docs').upload(path, file, { upsert: false, contentType: file.type });
        if (error) throw error;
      }
      const id = await B.rpc('report_issue', { p_society: SOC(), p_title: title, p_description: f.elements.desc.value, p_location: f.elements.loc.value, p_photo_path: path });
      if (MS.storyReported) MS.storyReported(id); B.drop('wk:');
      U.toast('Reported. The committee has been told.', 'check');
      location.hash = 'work-' + id;
    } catch (e) { done(); fail(B.msg(e)); }
  };

  /* ======================================================================
     3. ONE WORK: every step on one page
     ====================================================================== */
  B.wkPick = {}; B.wkLinks = {};
  const quoteUrl = (tok) => location.origin + location.pathname + '#quote-' + tok;
  const photo = (path) => {
    if (!path) return '';
    const s = B.get('wkimg:' + path, async () => { const { data, error } = await B.client.storage.from('society-docs').createSignedUrl(path, 600); if (error) throw error; return data.signedUrl; });
    return s.state === 'ok' ? '<img class="wk-photo" src="' + esc(s.data) + '" alt="Photo of the problem">' : '';
  };

  R['work-'] = {
    title: () => 'Work',
    render(id) {
      const st = detail(id), back = U.back('works');
      if (st.state === 'loading') return page(U.head('Work', '', '', back) + loading('Loading…'));
      if (st.state === 'error') return page(U.head('Work', '', '', back) + failed(st.error, 'wk:' + id));
      const d = st.data, w = d.work, can = d.can, com = can.committee;
      const last = (k) => d.polls.filter(p => p.kind === k).slice(-1)[0];
      const optP = last('option'), venP = last('vendor'), ratP = last('ratify');
      const est = w.chosen_option === 'repair' ? w.repair_est : w.chosen_option === 'replace' ? w.replace_est : null;
      const quotes = d.quotes || [];
      const ORDER = ['reported', 'option_vote', 'quoting', 'shortlisting', 'vendor_vote', 'awarded', 'in_progress', 'completed', 'closed'];
      const at = ORDER.indexOf(w.status), finished = ['completed', 'closed', 'cancelled'].includes(w.status);
      const stateOf = (from, to) => at < 0 ? 'done' : at < from ? 'todo' : at <= to ? 'on' : 'done';
      const step = (n, title, state, body, key) => '<li class="ho-step' + (state === 'on' ? ' on' : '') + (state === 'todo' ? ' todo' : '') + '" data-wkstep="' + key + '"><h2><span class="num">' + n + '.</span> ' + esc(title) + '</h2>' + body + '</li>';
      const label = (p, c) => p.kind === 'option' ? (c === 'repair' ? 'Repair' : 'Replace') + ', about ' + U.inr(c === 'repair' ? w.repair_est : w.replace_est)
        : p.kind === 'ratify' ? (c === 'ratify' ? 'Approve the fix' : 'Reject it')
        : ((q) => q ? q.vendor + ', ' + U.inr(q.amount) : 'Quote')(quotes.find(q => q.id === c));
      const pollCard = (p) => {
        if (!p) return '';
        const open = !p.closed_at;
        let h = '<p>' + p.turnout + ' of ' + p.eligible + ' flats have voted. It counts once ' + p.quorum + ' have (half of all flats).' +
          (open ? ' Open until ' + esc(U.dateTime(p.closes_at)) + '; it closes early once one choice has more than half of all flats.' : '') + '</p>' + U.meter(p.turnout / p.eligible * 100, '', 50);
        if (!open) {
          const next = { option: ' The committee records the visit again to hold a new vote.', vendor: ' The committee shortlists again to hold a new vote.', ratify: ' The emergency fix goes to the general body.' }[p.kind] || '';
          const res = p.result === 'no_quorum' ? 'No decision: fewer than half the flats voted.' + next : p.result === 'tie' ? 'No decision: the vote was tied.' + next
            : p.result === 'cancelled' ? 'Stopped: the work was cancelled.' : 'Owners chose: ' + label(p, p.result) + '.' + (p.kind === 'ratify' && p.result === 'reject' ? next : '');
          h += U.note(esc(res), ['no_quorum', 'tie', 'cancelled'].includes(p.result) ? 'warn' : 'ok', 'check');
          if (p.tally) h += '<ul class="rows">' + p.choices.map(c => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(label(p, c)) + '</b></div><div class="row-end num">' + (p.tally[c] || 0) + ' flats</div></li>').join('') + '</ul>';
          return h;
        }
        h += p.mine.map(m => {
          if (m.choice) return '<p class="q-ok">' + esc(m.flat) + ': you voted ' + esc(label(p, m.choice)) + '.</p>';
          const k = p.id + ':' + m.flat_id, pick = B.wkPick[k];
          if (pick) return '<div class="panel pad stack wk-ballot"><p>Vote <b>' + esc(label(p, pick)) + '</b> for ' + esc(m.flat) + '? A flat votes once; it can’t be changed.</p><div class="cluster">' +
            '<button class="btn btn-primary" data-wk="vote" data-p="' + p.id + '" data-f="' + m.flat_id + '" data-c="' + esc(pick) + '">Confirm my vote</button><button class="btn btn-ghost" data-wk="unpick" data-k="' + k + '">Back</button></div></div>';
          return '<div class="stack wk-ballot"><p><b>' + esc(m.flat) + '</b>, your vote:</p><div class="cluster">' + p.choices.map(c => '<button class="btn btn-ghost" data-wk="pick" data-k="' + k + '" data-c="' + esc(c) + '">' + esc(label(p, c)) + '</button>').join('') + '</div></div>';
        }).join('');
        if (!p.mine.length) h += '<p class="faint">One vote per flat, cast by its owner (or the owner the co-owners name). You have no vote in this one.</p>';
        if (com && can.demo) h += '<div class="wk-demo"><p class="faint">Demo: most flats’ owners aren’t on the app. Enter their votes to move the story on; the log marks them as demo votes entered by you.</p><div class="cluster">' +
          p.choices.map(c => '<button class="btn btn-ghost btn-sm" data-wk="demo-votes" data-p="' + p.id + '" data-c="' + esc(c) + '">Most vote: ' + esc(label(p, c)) + '</button>').join('') + '</div></div>';
        if (Date.now() >= Date.parse(p.closes_at)) h += '<button class="btn btn-primary btn-sm" data-wk="close-poll" data-p="' + p.id + '">Close the vote and count</button>';
        return h;
      };

      // 1. Reported
      const s1 = '<p>' + esc(w.description) + '</p>' + (w.location ? '<p class="faint">' + esc(w.location) + '</p>' : '') + photo(w.photo_path) +
        '<p class="faint">Reported by ' + esc(w.reporter) + ', ' + esc(U.dateTime(w.reported_at)) + '.</p>';
      // 2. Technician's visit
      let s2;
      if (w.inspected_at) s2 = '<p>' + esc(w.tech_name) + ': ' + esc(w.tech_report) + '</p><p class="faint">Rough cost: repair ' + U.inr(w.repair_est) + ', replace ' + U.inr(w.replace_est) + '. Recorded by ' + esc(w.inspector) + '.</p>';
      else if (w.status === 'reported' && com) s2 = inspectForm(w);
      else s2 = '<p class="faint">The committee calls a technician and records what they found, with rough costs to repair and to replace.</p>';
      if (w.status === 'reported' && w.inspected_at && com) s2 += '<p class="faint">The last vote didn’t decide. Record the visit again to hold a new vote.</p>' + inspectForm(w);
      // 3. Owners' vote: repair or replace
      const s3 = optP ? pollCard(optP) : '<p class="faint">Owners choose repair or replace. One vote per flat, open 7 days.</p>';
      // 4. Quotes
      let s4 = '';
      if (w.chosen_option) s4 += '<p>Owners chose to ' + esc(w.chosen_option) + ', about ' + U.inr(est) + '. ' + (w.quotes_required === 5 ? 'Above ₹1,00,000 the bylaws need 5 quotes; the committee shortlists 3 for the owners’ vote.' : 'Under ₹1,00,000 the bylaws need 3 quotes; all 3 go to the owners’ vote.') + '</p>';
      else s4 += '<p class="faint">Vendors quote through a one-time link: 5 quotes above ₹1,00,000, otherwise 3. Amounts stay sealed until all are in.</p>';
      if (w.status === 'quoting') {
        s4 += U.note(d.quotes_in + ' of ' + d.invited + ' invited vendors have quoted (' + w.quotes_required + ' needed). Amounts stay sealed until every invited vendor has answered' + (w.quotes_due_at ? ' or ' + esc(U.dateTime(w.quotes_due_at)) + ' passes' : '') + '.', '', 'lock');
        if (com) s4 += invitePanel(w, d);
      } else if (w.quotes_opened_at) s4 += '<p class="faint">' + quotes.length + ' quotes opened ' + esc(U.dateTime(w.quotes_opened_at)) + '. Every amount is in the society log.</p>';
      // 5. Shortlist
      let s5 = '<p class="faint">The committee compares price, warranty, time and past work, and sends 3 to the owners’ vote.</p>';
      if (quotes.length) s5 = compare(w, quotes, com && w.status === 'shortlisting');
      // 6. Owners' vote: vendor
      const s6 = venP ? pollCard(venP) : '<p class="faint">Owners choose the vendor from the shortlist. The work goes to their choice.</p>';
      // 7. The work
      const aw = quotes.find(q => q.id === w.awarded_quote_id);
      let s7 = aw ? '<p>Awarded to <b>' + esc(aw.vendor) + '</b> at ' + U.inr(aw.amount) + ', ' + aw.warranty_months + ' months warranty, about ' + aw.timeline_days + ' days.</p>' : '<p class="faint">The committee gives the work to the owners’ choice and updates progress here.</p>';
      if (w.status === 'in_progress' || w.status === 'completed' || w.status === 'closed') s7 += U.meter(w.progress_pct || 0) + '<p class="faint">' + (w.progress_pct || 0) + '% done' + (w.progress_note ? ': ' + esc(w.progress_note) : '') + '.</p>';
      if (com && w.status === 'awarded') s7 += '<button class="btn btn-primary" data-wk="progress" data-s="start" data-id="' + w.id + '">' + I('play') + 'Work has started</button>';
      if (com && w.status === 'in_progress') s7 += '<form data-wkform="progress" data-id="' + w.id + '" class="stack"><div class="cluster"><label class="field" style="flex:0 0 8rem"><span>Per cent done</span><input class="input num" type="number" name="pct" min="0" max="99" value="' + (w.progress_pct || 50) + '"></label>' +
        '<label class="field" style="flex:1"><span>Note</span><input class="input" name="note" maxlength="500" placeholder="For example: old pipe removed"></label></div>' +
        '<div class="cluster"><button class="btn btn-ghost" type="submit">Update progress</button><button class="btn btn-primary" type="button" data-wk="progress" data-s="complete" data-id="' + w.id + '">' + I('check') + 'Work is complete</button></div></form>';
      // 8. Payment
      const v = d.voucher;
      const s8 = v ? '<p>Voucher <a href="#log">' + esc(v.no) + '</a>: ' + U.inr(v.amount) + ' to ' + esc(v.payee) + '. Prepared by ' + esc(v.prepared_by) + ', confirmed by ' + esc(v.approved_by) + ', ' + esc(U.dateTime(v.at)) + '.</p>'
        : w.status === 'closed' ? '<p>Paid and closed.</p>' : '<p class="faint">The accountant prepares the payment voucher in the e-office; the treasurer confirms it. The society log keeps both.</p>';

      const emergency = emergencyPanel(w, ratP, pollCard, com, finished);
      const nextLine = ({
        reported: com ? 'Next: get a technician to check it, then record the visit below. That opens the owners’ vote.' : 'The committee has been told and is getting it checked.',
        option_vote: optP && optP.mine.some(m => !m.choice) ? 'Your flat’s vote is open below: repair or replace.' : 'Owners are voting: repair or replace.',
        quoting: com ? 'Next: invite vendors and send each their link.' : 'The committee is collecting sealed quotes from vendors.',
        shortlisting: com ? 'Quotes are open. Next: shortlist 3 for the owners’ vote.' : 'The committee is shortlisting 3 quotes for your vote.',
        vendor_vote: venP && venP.mine.some(m => !m.choice) ? 'Your flat’s vote is open below: choose the vendor.' : 'Owners are choosing the vendor.',
        awarded: 'The work goes to the owners’ choice. ' + (com ? 'Mark it started when the vendor begins.' : 'It starts soon.'),
        in_progress: 'Work in progress.', completed: 'Work done. The accounts team prepares the payment.', closed: 'Paid and closed.',
        cancelled: 'Cancelled: ' + (w.cancel_reason || '')
      })[w.status] || '';
      return page(U.head(w.title, esc(w.reporter) + ', ' + esc(U.date(w.reported_at)) + (w.location ? '. ' + esc(w.location) : '') + '.', chip(w.status), back) +
        U.note(esc(nextLine), w.status === 'cancelled' ? 'warn' : '', 'info') + (MS.worksStory ? MS.worksStory(d) : '') + emergency +
        '<ol class="ho-steps wk-steps">' +
          step(1, 'Reported', 'done', s1, 'reported') +
          step(2, 'Technician’s visit', stateOf(0, 0), s2, 'inspect') +
          step(3, 'Owners’ vote: repair or replace', stateOf(1, 1), s3, 'option') +
          step(4, 'Sealed quotes', stateOf(2, 2), s4, 'quotes') +
          step(5, 'Shortlist of 3', stateOf(3, 3), s5, 'shortlist') +
          step(6, 'Owners’ vote: the vendor', stateOf(4, 4), s6, 'vendor') +
          step(7, 'The work', stateOf(5, 6), s7, 'work') +
          step(8, 'Payment', stateOf(7, 7), s8, 'pay') +
        '</ol>' +
        (com && !finished ? '<p class="faint" style="margin-top:16px"><button class="link-btn" data-wk="cancel" data-id="' + w.id + '">Cancel this work</button></p>' : '') +
        '<p class="faint" style="margin-top:8px">Every step is in <a href="#log">the society log</a>.</p>');
    }
  };

  function inspectForm(w) {
    const pre = MS.worksPrefill || {};
    return '<form data-wkform="inspect" data-id="' + w.id + '" class="stack" novalidate>' +
      '<label class="field"><span>Technician</span><input class="input" name="tech" maxlength="80" placeholder="Name and firm" value="' + esc(pre.tech || '') + '"></label>' +
      '<div class="field"><span>What they found</span><div class="cluster wk-say"><textarea class="input" id="wk-tech-' + w.id + '" name="report" rows="3" maxlength="2000">' + esc(pre.report || '') + '</textarea>' + MS.dictate.button('wk-tech-' + w.id, 'Speak what they found') + '</div></div>' +
      '<div class="cluster"><label class="field" style="flex:1"><span>Rough cost to repair (₹)</span><input class="input num" type="number" name="repair" min="1" step="1" value="' + esc(pre.repair || '') + '"></label>' +
      '<label class="field" style="flex:1"><span>Rough cost to replace (₹)</span><input class="input num" type="number" name="replace" min="1" step="1" value="' + esc(pre.replace || '') + '"></label></div>' +
      '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Record the visit and open the owners’ vote</button>' +
      '<p class="faint">Above ₹1,00,000 the chosen option needs 5 quotes; under it, 3.</p></form>';
  }
  FORM.inspect = async f => {
    const err = f.querySelector('.err-msg'), e = f.elements;
    const done = busy(f.querySelector('[type="submit"]'), 'Recording…');
    try {
      await B.rpc('record_inspection', { p_work: f.dataset.id, p_tech_name: e.tech.value, p_report: e.report.value, p_repair_est: Math.round(+e.repair.value) || null, p_replace_est: Math.round(+e.replace.value) || null });
      U.toast('Recorded. Owners have been asked to vote: repair or replace.', 'check');
      B.drop('wk:'); MS.render();
    } catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };

  function invitePanel(w, d) {
    const inv = d.invites || [], links = B.wkLinks[w.id] || [];
    let h = '';
    if (links.length) {
      h += '<div class="panel pad stack wk-links"><h3>Send each vendor their link</h3><p class="faint">Each link works once, for that vendor only, until the deadline. It is shown only now: copy or send it before leaving this page.</p><ul class="rows">' +
        links.map(l => {
          const url = quoteUrl(l.token), text = 'Please quote for: ' + w.title + '. Use this link (works once): ' + url;
          return '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(l.name) + '</b><small class="wk-url">' + esc(url) + '</small></div><div class="row-end cluster">' +
            '<button class="btn btn-ghost btn-sm" data-wk="copy" data-v="' + esc(url) + '">Copy</button>' +
            (l.phone ? '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(l.phone.replace(/\D/g, '')) + '?text=' + encodeURIComponent(text) + '">WhatsApp</a>' : '') +
            '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(url) + '">Open</a></div></li>';
        }).join('') + '</ul></div>';
    }
    if (inv.length) h += '<ul class="rows">' + inv.map(i => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(i.name) + '</b><small>Invited ' + esc(U.date(i.invited_at)) + (i.phone ? ', ' + esc(i.phone) : '') + '</small></div><div class="row-end">' +
      (i.answered ? '<span class="q-ok">Sealed quote in</span>' : '<span class="muted">Waiting</span> <button class="link-btn" data-wk="reissue" data-id="' + i.id + '" data-w="' + w.id + '">New link</button>') + '</div></li>').join('') + '</ul>';
    const pre = MS.worksPrefill || {};
    if (inv.length < 10) h += '<form data-wkform="invite" data-id="' + w.id + '" class="stack" novalidate><label class="field"><span>Invite vendors</span><textarea class="input" name="vendors" rows="' + Math.max(3, w.quotes_required) + '" placeholder="One per line: name, phone (phone optional)">' + esc(pre.vendors || '') + '</textarea>' +
      '<small>' + (inv.length < w.quotes_required ? 'Invite at least ' + (w.quotes_required - inv.length) + ' more. ' : '') + 'Each gets a one-time link to quote.</small></label>' +
      '<label class="field" style="max-width:14rem"><span>Days to quote</span><input class="input num" type="number" name="days" min="1" max="30" value="7"></label>' +
      '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Create their links</button></form>';
    const all = inv.length && inv.every(i => i.answered), due = w.quotes_due_at && Date.now() >= Date.parse(w.quotes_due_at);
    if (d.quotes_in >= w.quotes_required && (all || due)) h += '<button class="btn btn-primary" data-wk="open-quotes" data-id="' + w.id + '">' + I('eye') + 'Open the sealed quotes</button>';
    if (d.can.demo && inv.some(i => !i.answered) && inv.length >= w.quotes_required) h += '<div class="wk-demo"><p class="faint">Demo: the vendors aren’t real. Enter sample sealed quotes for them, or open a link above to quote as a vendor.</p><button class="btn btn-ghost btn-sm" data-wk="demo-quotes" data-id="' + w.id + '">Enter sample quotes</button></div>';
    return h;
  }
  FORM.invite = async f => {
    const err = f.querySelector('.err-msg'), id = f.dataset.id;
    const vendors = f.elements.vendors.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [name, phone] = l.split(/\s*[,;]\s*/); return { name: name || '', phone: phone || '' }; });
    if (!vendors.length) { err.textContent = 'Add at least one vendor, one per line.'; err.hidden = false; return; }
    const done = busy(f.querySelector('[type="submit"]'), 'Creating links…');
    try {
      const r = await B.rpc('invite_vendors', { p_work: id, p_vendors: vendors, p_days: Math.round(+f.elements.days.value) || 7 });
      B.wkLinks[id] = (B.wkLinks[id] || []).concat(r.links);
      U.toast(r.links.length + (r.links.length === 1 ? ' link' : ' links') + ' ready. Send each vendor theirs.', 'check');
      B.drop('wk:'); MS.render();
    } catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };

  function compare(w, quotes, pick) {
    const sel = pick ? (B.wkSel = B.wkSel && B.wkSel.w === w.id ? B.wkSel : { w: w.id, ids: w.quotes_required === 3 ? quotes.map(q => q.id) : quotes.slice(0, 3).map(q => q.id) }) : null;
    const cheapest = Math.min.apply(null, quotes.map(q => q.amount));
    let h = '<div class="wk-table"><table class="q-table"><thead><tr>' + (pick ? '<th><span class="sr-only">Pick</span></th>' : '') + '<th>Vendor</th><th class="num">Amount</th><th class="num">Warranty</th><th class="num">Days</th><th>Past work</th></tr></thead><tbody>' +
      quotes.map(q => '<tr' + (q.shortlisted ? ' class="wk-short"' : '') + '>' + (pick ? '<td><input type="checkbox" data-wk="sel" data-q="' + q.id + '" aria-label="Shortlist ' + esc(q.vendor) + '"' + (sel.ids.includes(q.id) ? ' checked' : '') + '></td>' : '') +
        '<td><b>' + esc(q.vendor) + '</b>' + (q.shortlisted ? ' <span class="chip brand">Shortlisted</span>' : '') + (q.note ? '<br><small class="faint">' + esc(q.note) + '</small>' : '') + '</td>' +
        '<td class="num">' + U.inr(q.amount) + (q.amount === cheapest ? '<br><small class="faint">lowest</small>' : '') + '</td><td class="num">' + q.warranty_months + ' mo</td><td class="num">' + q.timeline_days + '</td><td><small>' + esc(q.past_work || '') + '</small></td></tr>').join('') +
      '</tbody></table></div>';
    if (pick) h += '<form data-wkform="shortlist" data-id="' + w.id + '" class="stack" novalidate>' + (quotes.length > 3 ? '<label class="field"><span>Why these three</span><input class="input" name="reason" maxlength="500" placeholder="For example: lowest prices with at least 12 months warranty"></label>' : '') +
      '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Send these 3 to the owners’ vote</button></form>';
    return h;
  }
  ACT.sel = el => { const ids = B.wkSel.ids, q = el.dataset.q; if (el.checked) { if (!ids.includes(q)) ids.push(q); } else B.wkSel.ids = ids.filter(x => x !== q); };
  FORM.shortlist = async f => {
    const err = f.querySelector('.err-msg');
    if (!B.wkSel || B.wkSel.ids.length !== 3) { err.textContent = 'Tick exactly 3 quotes.'; err.hidden = false; return; }
    const done = busy(f.querySelector('[type="submit"]'), 'Sending…');
    try {
      await B.rpc('shortlist_quotes', { p_work: f.dataset.id, p_quote_ids: B.wkSel.ids, p_reason: f.elements.reason ? f.elements.reason.value : null });
      U.toast('Shortlisted. Owners have been asked to choose the vendor.', 'check'); B.wkSel = null; B.drop('wk:'); MS.render();
    } catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };

  function emergencyPanel(w, ratP, pollCard, com, finished) {
    if (w.emergency_at) return '<section class="panel pad stack wk-emergency"><h2>' + I('flag') + 'Emergency fix, ' + U.inr(w.emergency_amount) + '</h2><p>' + esc(w.emergency_vendor) + ': ' + esc(w.emergency_note) + '</p><p class="faint">Approved by ' + esc(w.emergency_by_name) + ' without a vote (limit ₹25,000), ' + esc(U.dateTime(w.emergency_at)) + '. Owners ratify it:</p>' + pollCard(ratP) + '</section>';
    if (!com || finished) return '';
    return '<p style="margin-bottom:16px"><button class="btn btn-ghost btn-sm" data-wk="emergency" data-id="' + w.id + '">' + I('flag') + 'Emergency fix now (up to ₹25,000)</button></p>';
  }
  ACT.emergency = el => {
    const pre = MS.worksPrefill || {};
    U.sheet('Emergency fix', '<form data-wkform="emergency" data-id="' + el.dataset.id + '" class="stack" novalidate><p>For a stopgap that can’t wait for a vote, such as a clamp on a leaking pipe. Up to ₹25,000. Owners ratify it afterwards; the log records it.</p>' +
      '<label class="field"><span>Amount (₹)</span><input class="input num" type="number" name="amount" min="1" max="25000" value="' + esc(pre.emAmount || '') + '"></label>' +
      '<label class="field"><span>Who does it</span><input class="input" name="vendor" maxlength="80" value="' + esc(pre.emVendor || '') + '"></label>' +
      '<label class="field"><span>What it is</span><input class="input" name="note" maxlength="500" value="' + esc(pre.emNote || '') + '"></label>' +
      '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Approve the emergency fix</button></form>');
  };
  FORM.emergency = async f => {
    const err = f.querySelector('.err-msg'), e = f.elements, done = busy(f.querySelector('[type="submit"]'), 'Approving…');
    try {
      await B.rpc('emergency_fix', { p_work: f.dataset.id, p_amount: Math.round(+e.amount.value) || null, p_vendor: e.vendor.value, p_note: e.note.value });
      U.closeSheet(); U.toast('Emergency fix approved. Owners have been asked to ratify it.', 'check'); B.drop('wk:'); MS.render();
    } catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };
  ACT.cancel = el => U.sheet('Cancel this work', '<form data-wkform="cancel" data-id="' + el.dataset.id + '" class="stack" novalidate><p>Any open vote stops. Owners are told why, and the log keeps it.</p><label class="field"><span>Why</span><input class="input" name="reason" maxlength="500"></label><p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Cancel the work</button></form>');
  FORM.cancel = async f => {
    const err = f.querySelector('.err-msg'), done = busy(f.querySelector('[type="submit"]'), 'Cancelling…');
    try { await B.rpc('cancel_work', { p_work: f.dataset.id, p_reason: f.elements.reason.value }); U.closeSheet(); U.toast('Cancelled. Owners have been told.', 'check'); B.drop('wk:'); MS.render(); }
    catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };
  FORM.progress = async f => {
    const done = busy(f.querySelector('[type="submit"]'), 'Saving…');
    try { await B.rpc('work_progress', { p_work: f.dataset.id, p_step: 'update', p_pct: Math.round(+f.elements.pct.value), p_note: f.elements.note.value }); U.toast('Progress saved.', 'check'); B.drop('wk:'); MS.render(); }
    catch (x) { done(); U.toast(B.msg(x), 'info'); }
  };

  ACT.pick = el => { B.wkPick[el.dataset.k] = el.dataset.c; MS.render(); };
  ACT.unpick = el => { delete B.wkPick[el.dataset.k]; MS.render(); };
  ACT.vote = el => act(el, 'Voting…', () => B.rpc('cast_flat_vote', { p_poll: el.dataset.p, p_flat: el.dataset.f, p_choice: el.dataset.c }),
    r => r && r.closed ? 'Vote recorded. That decided it: the vote has closed.' : 'Vote recorded. The tally shows when the vote closes.');
  ACT['demo-votes'] = el => act(el, 'Entering votes…', () => B.rpc('demo_fill_flat_votes', { p_poll: el.dataset.p, p_lean: el.dataset.c }),
    r => r.filled + ' flats’ votes entered.' + (r.closed ? ' The vote is decided and closed.' : ''));
  ACT['close-poll'] = el => act(el, 'Counting…', () => B.rpc('close_poll', { p_poll: el.dataset.p }), 'Vote closed and counted.');
  ACT['open-quotes'] = el => act(el, 'Opening…', () => B.rpc('open_quotes', { p_work: el.dataset.id }), r => r.status === 'vendor_vote' ? 'Quotes opened. All 3 went to the owners’ vote.' : 'Quotes opened. Shortlist 3 for the owners’ vote.');
  ACT['demo-quotes'] = el => act(el, 'Entering quotes…', () => B.rpc('demo_fill_quotes', { p_work: el.dataset.id }),
    r => r.filled + ' sample quotes entered.' + (r.status === 'shortlisting' ? ' All are in, so they opened.' : r.status === 'vendor_vote' ? ' All 3 opened and went to the owners’ vote.' : ''));
  ACT.reissue = async el => {
    const r = await act(el, 'Making…', () => B.rpc('reissue_vendor_link', { p_invite: el.dataset.id }), 'New link ready. The old one no longer works.');
    if (r) B.wkLinks[el.dataset.w] = (B.wkLinks[el.dataset.w] || []).filter(l => l.name !== r.name).concat([r]);
  };
  ACT.progress = el => act(el, 'Saving…', () => B.rpc('work_progress', { p_work: el.dataset.id, p_step: el.dataset.s }),
    el.dataset.s === 'start' ? 'Marked started. Owners have been told.' : 'Marked complete. Owners and the accounts team have been told.');
  ACT.copy = async el => { try { await navigator.clipboard.writeText(el.dataset.v); U.toast('Link copied.', 'check'); } catch (e) { U.toast('Copy didn’t work here. Press and hold the link to copy it.', 'info'); } };

  /* ======================================================================
     4. VENDOR QUOTE PAGE: signed out, opened from the one-time link
     ====================================================================== */
  const quotePage = (tok) => {
    const s = B.get('wkq:' + tok, () => B.rpc('quote_invite', { p_token: tok }));
    const head = '<header class="wk-q-head">' + U.wordmark('p') + '<p class="faint">Quotation request</p></header>';
    if (s.state === 'loading') return head + loading('Opening the request…');
    if (s.state === 'error') return head + U.note(esc(s.error), 'bad', 'info');
    const q = s.data, sent = B.wkSent && B.wkSent[tok];
    let h = head + '<h1>' + esc(q.title) + '</h1><p>' + esc(q.society) + (q.location ? ', ' + esc(q.location) : '') + '</p>' +
      '<section class="panel pad stack"><p>' + esc(q.description) + '</p>' + (q.tech_report ? '<p class="faint">Technician: ' + esc(q.tech_report) + '</p>' : '') +
      (q.option ? '<p>The owners voted to <b>' + esc(q.option) + '</b>.</p>' : '') + '</section>';
    if (q.submitted || sent) return h + U.note('Thank you, ' + esc(q.vendor) + '. Your sealed quote is in' + (q.submitted_at ? ' (' + esc(U.dateTime(q.submitted_at)) + ')' : '') + '. The committee opens all quotes together; owners choose the vendor.', 'ok', 'check');
    return h + '<form data-wkform="quote" data-t="' + esc(tok) + '" class="panel pad stack" novalidate><h2>Your quote, ' + esc(q.vendor) + '</h2>' +
      '<label class="field"><span>Total amount, all taxes included (₹)</span><input class="input num" type="number" name="amount" min="1" step="1" required></label>' +
      '<div class="cluster"><label class="field" style="flex:1"><span>Warranty (months)</span><input class="input num" type="number" name="warranty" min="0" max="120" value="12"></label>' +
      '<label class="field" style="flex:1"><span>Days to finish</span><input class="input num" type="number" name="days" min="1" max="365" value="7"></label></div>' +
      '<label class="field"><span>Similar work you have done</span><input class="input" name="past" maxlength="500"></label>' +
      '<label class="field"><span>Notes</span><textarea class="input" name="note" rows="3" maxlength="1000" placeholder="What is included, materials, brand"></textarea></label>' +
      '<p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Send sealed quote</button>' +
      '<p class="faint">Send it by ' + esc(U.dateTime(q.due)) + '. This link works once. Nobody sees your amount until every quote is in or the deadline passes; then all are opened together and logged.</p></form>';
  };
  FORM.quote = async f => {
    const err = f.querySelector('.err-msg'), e = f.elements, tok = f.dataset.t, done = busy(f.querySelector('[type="submit"]'), 'Sending…');
    try {
      await B.rpc('submit_quote', { p_token: tok, p_amount: Math.round(+e.amount.value) || null, p_warranty_months: Math.round(+e.warranty.value), p_timeline_days: Math.round(+e.days.value) || null, p_past_work: e.past.value, p_note: e.note.value });
      (B.wkSent = B.wkSent || {})[tok] = true; MS.render();
    } catch (x) { done(); err.textContent = B.msg(x); err.hidden = false; }
  };
  R['quote-'] = { title: () => 'Quotation request', render: (tok) => page(quotePage(tok)) };
  // Vendors aren't members: the link opens without signing in
  const baseSignin = MS.renderSignin;
  MS.renderSignin = function () {
    const m = location.hash.match(/^#quote-([0-9a-f]{64})$/);
    return m ? '<main class="wk-q page" id="view">' + quotePage(m[1]) + '</main>' : baseSignin.apply(this, arguments);
  };
})();
