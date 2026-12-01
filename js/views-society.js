/* Sign-in, societies (join, register, verify), assistant, More, and the demo tour. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, t = MS.t, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};

  MS.notFound = () => '<div class="page">' + U.empty('search', 'Nothing here', 'This page may have moved, or it belongs to another society.', '<a class="btn btn-primary" href="#' + MS.homeRoute() + '">' + esc(t('nav.home')) + '</a>') + '</div>';

  /* ---------- SIGN IN (mock DigiLocker) ---------- */
  MS.si = { step: 0, pan: '' };
  const PRODUCT = { name: 'MySociety', initials: 'MS' };
  MS.renderSignin = function () {
    const st = MS.si.step;
    const langs = MS.LANGS.map(l => '<button class="btn btn-ghost lang-btn" style="min-height:40px;padding:0 14px" data-act="lang" data-l="' + l.id + '" aria-pressed="' + (l.id === MS.lang) + '">' + esc(l.label) + '</button>').join('');
    let card = '';
    if (st === 0) {
      card = '<button class="btn btn-primary" data-act="si-next">' + 'Sign in with DigiLocker</button>' +
        '<div class="signin-alt"><button class="link-btn" data-act="si-alt" data-k="pan">No DigiLocker? Verify with your PAN</button><button class="link-btn" data-act="si-alt" data-k="manual">No PAN? Ask the secretary to approve you</button><button class="link-btn" data-act="si-alt" data-k="register">Registering a society? Start here</button></div>';
    } else if (st === 1) {
      card = '<div class="steps"><i class="on"></i><i></i><i></i></div><div class="dl-head"><div><b>DigiLocker</b><br><small class="faint">Demo screen. Nothing is sent.</small></div></div>' +
        '<form data-form="si-pan" class="stack"><label class="field"><span>PAN</span><input class="input" id="si-pan" name="pan" required autocomplete="off" maxlength="10" style="text-transform:uppercase;letter-spacing:.08em" placeholder="DEMOP1234D" value="' + esc(MS.si.pan) + '"><small>Demo only. Don’t enter a real PAN. Try DEMOP1234D.</small></label><p class="err-msg" id="si-err" hidden>Enter a PAN in the format ABCDE1234F.</p><button class="btn btn-primary" type="submit">Continue</button></form>';
    } else if (st === 2) {
      card = '<div class="steps"><i class="on"></i><i class="on"></i><i></i></div><div class="dl-head"><div><b>Enter the code</b><br><small class="faint">Sent to the mobile linked to your DigiLocker. Demo code: 123456</small></div></div>' +
        '<form data-form="si-otp" class="stack"><div class="otp" role="group" aria-label="One-time code">' + [0, 1, 2, 3, 4, 5].map(i => '<input class="input" inputmode="numeric" maxlength="1" aria-label="Digit ' + (i + 1) + '" data-otp="' + i + '" required>').join('') + '</div>' +
        '<label class="choice" style="align-items:flex-start"><input type="checkbox" required style="margin-top:2px"> <span style="font-size:var(--fs-sm)">Share my verified name with MySociety so it can be matched to my society’s owner register. My PAN is not stored.</span></label><button class="btn btn-primary" type="submit">Verify</button></form>';
    } else {
      const soc = S.soc('vv'), f = MS.db.me.flats[0];
      card = '<div class="steps"><i class="on"></i><i class="on"></i><i class="on"></i></div><div class="match-seal">' + U.seal() + '<h2>Welcome, ' + esc(MS.db.me.name) + '</h2><p class="muted">We found you in the owner register of <b>' + esc(soc.name) + '</b>, flat <b>' + esc(f.flat) + '</b>. Matched on your verified name and the phone the society holds for this flat.</p></div><button class="btn btn-primary" data-act="si-done">Go to my flat</button>';
    }
    return '<div class="signin enter"><div class="signin-top">' + langs + '</div><div class="signin-body">' +
      '<div class="si-intro">' + U.wordmark('h1') + '<p class="lede">Every rupee, decision and vote of your society, open to every owner. Don’t trust us, check the record.</p>' + MS.recordPeek() + '</div>' +
      '<div class="si-side"><div class="signin-card">' + card + '</div><p style="color:var(--band-ink-2);font-size:var(--fs-xs);max-width:40ch">Demo build with fictional data. Please don’t enter real phone numbers, Aadhaar or PAN.</p></div></div></div>';
  };

  // A real page of the record on the sign-in screen: last month's money and the largest approved payments
  MS.recordPeek = () => {
    const soc = S.soc('vv'); if (!soc) return '';
    const m = S.latestMonth(soc), mo = S.month(soc, m);
    const top = mo.bills.filter(b => b.status === 'approved').sort((x, y) => y.amount - x.amount).slice(0, 3);
    return '<figure class="si-record"><figcaption>From the record of ' + esc(soc.name) + ', a demo society</figcaption><p class="si-sentence">' +
      esc(t('home.sentence', { m: U.monthName(m), n: mo.paid, t: mo.flats, c: U.lakh(mo.collected), b: U.lakh(mo.total), r: U.lakh(mo.reserve) })) + '</p>' +
      '<table>' + top.map(b => '<tr><td>' + esc(U.cat(b.cat)) + ', ' + esc(b.vendor) + '</td><td class="num">' + U.inr(b.amount) + '</td><td class="tick">✓</td></tr>').join('') + '</table>' +
      '<p class="si-foot">Sign in and every line opens its bill.</p></figure>';
  };

  /* ---------- SOCIETIES ---------- */
  MS.joinPending = (soc) => {
    const req = MS.db.ownerQueue.find(q => q.soc === soc.id && q.mine);
    const steps = [['Request sent', req ? U.dateTime(req.at) : ''], ['Secretary checks the owner register', req && req.status === 'pending' ? 'In progress' : ''], ['Access to ' + soc.name, req && req.status === 'approved' ? 'Done' : '']];
    return '<div class="page">' + U.head(soc.name, esc(soc.city) + '. Your request to join is with the secretary.', '', U.back('societies', t('nav.societies'))) +
      '<section class="panel pad" style="max-width:640px"><ol style="list-style:none;margin:0;padding:0;display:grid;gap:18px">' + steps.map((s, i) => { const done = i === 0 || s[1] === 'Done', now = !done && s[1] === 'In progress'; return '<li style="display:flex;gap:14px;align-items:flex-start"><span class="row-ico" style="width:32px;height:32px;border-radius:50%;' + (done ? 'background:var(--gold);color:#fff' : now ? 'box-shadow:inset 0 0 0 2px var(--gold);background:none' : '') + '">' + (done ? I('check') : '') + '</span><div><b style="font-weight:500">' + esc(s[0]) + '</b><br><small class="faint">' + esc(s[1] || 'Next') + '</small></div></li>'; }).join('') + '</ol>' +
      (req ? '<p class="faint" style="margin-top:18px">Flat ' + esc(req.flat) + ', as ' + esc(req.claim.toLowerCase()) + '. Evidence: ' + esc(req.evidence) + '.</p>' : '') + '</section></div>';
  };

  R.societies = {
    title: () => t('nav.societies'),
    render() {
      const mine = S.myMemberships(), cur = MS.session.soc;
      return '<div class="page">' + U.head(t('nav.societies'), 'Switch between the societies where you own a flat, or add another.', '<a class="btn btn-primary" href="#join">' + I('plus') + esc(t('more.add')) + '</a>', U.back('more')) +
        '<div class="soc-cards">' + mine.map(x => '<button class="panel soc-card" data-act="soc-switch" data-id="' + x.soc.id + '">' + U.cover(x.soc) + U.crest(x.soc, 56, 'light') + '<div class="soc-body"><b>' + esc(x.soc.name) + '</b><span class="faint">' + esc(x.soc.city) + '. ' + (x.flat ? 'Flat ' + esc(x.flat.flat) : 'Flat ' + esc(x.req.flat)) + '</span><div class="cluster" style="margin-top:6px">' + (x.soc.id === cur ? '<span class="chip ok plain">Viewing now</span>' : x.flat ? '<span class="chip plain">Open</span>' : '<span class="chip warn">With the secretary</span>') + '</div></div></button>').join('') + '</div>' +
        '<a class="panel row" href="#register" style="margin-top:20px;border-radius:var(--r-md)"><div class="row-ico">' + I('building') + '</div><div class="row-main"><b>' + esc(t('more.register')) + '</b><small>For committees: add your society, its details and member list</small></div>' + I('chev', 'chev') + '</a></div>';
    }
  };

  R.join = {
    title: () => t('more.add'),
    render() {
      const socs = MS.db.societies.filter(s => s.status === 'verified');
      return '<div class="page">' + U.head(t('more.add'), 'Your identity is already verified. The secretary confirms the flat against the society’s owner register.', '', U.back('societies')) +
        '<form data-form="join" class="stack wiz"><label class="field"><span>Society</span><select class="select" id="j-soc" name="soc">' + socs.map(s => '<option value="' + s.id + '">' + esc(s.name) + ', ' + esc(s.city) + '</option>').join('') + '</select><small>Only societies verified by the MySociety team are listed.</small></label>' +
        '<div class="grid-2"><label class="field"><span>Flat number</span><input class="input" id="j-flat" name="flat" required maxlength="12" placeholder="N-702"></label><label class="field"><span>You are the</span><select class="select" id="j-claim" name="claim"><option>Owner</option><option>Joint owner</option><option>Family of the owner</option><option>Tenant</option></select></label></div>' +
        '<label class="field"><span>Proof of ownership</span><select class="select" id="j-ev" name="evidence"><option>e-Khata, digitally signed</option><option>Encumbrance certificate</option><option>Sale deed (scan)</option><option>I don’t have one yet</option></select><small>Mask Aadhaar numbers on any scan before uploading.</small></label>' +
        '<button class="btn btn-primary" type="submit">' + I('send') + 'Send request</button></form></div>';
    }
  };

  /* register wizard */
  MS.regSlot = () => (MS.reg.photos || []).map((r, i) => U.photo(r) + (i === 0 ? '' : '')).join('') + MS.pickBtn('reg:photos', (MS.reg.photos || []).length ? 'Add another' : 'Add a cover photo');
  MS.reg = { step: 0, photos: [], d: { name: '', city: '', state: 'Karnataka', law: 'Not sure yet', regNo: '', wings: 'A, B', flats: '', avgSqft: '', rate: '', billing: 'Quarterly', quorumPct: 33, langs: ['en', 'hi'], otherApp: 'MyGate', chair: '', secretary: '', treasurer: '' }, rows: null };
  const REG_STEPS = ['Society', 'Flats and money', 'Committee', 'Photos', 'Member list', 'Review'];
  R.register = {
    title: () => t('more.register'),
    render() {
      const r = MS.reg, d = r.d, st = r.step;
      const f = (id, label, val, attrs, hint) => '<label class="field"><span>' + label + '</span><input class="input" id="r-' + id + '" name="' + id + '" value="' + esc(val) + '" ' + (attrs || '') + '>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
      const sel = (id, label, val, opts, hint) => '<label class="field"><span>' + label + '</span><select class="select" id="r-' + id + '" name="' + id + '">' + opts.map(o => '<option' + (o === String(val) ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
      let body = '';
      if (st === 0) body = f('name', 'Society name', d.name, 'required maxlength="80" placeholder="Amaltas Residency"') + '<div class="grid-2">' + f('city', 'City', d.city, 'required maxlength="40" placeholder="Pune"') + f('state', 'State', d.state, 'required maxlength="40"') + '</div>' +
        sel('law', 'Registered under', d.law, ['Karnataka Apartment Ownership Act, 1972', 'Societies Registration Act', 'Co-operative Societies Act', 'Not sure yet'], 'We check this with your registration certificate.') + f('regNo', 'Registration number', d.regNo, 'maxlength="40" placeholder="Optional for now"');
      else if (st === 1) body = f('wings', 'Wings or blocks', d.wings, 'required maxlength="80"', 'Separate with commas') + '<div class="grid-2">' + f('flats', 'Number of flats', d.flats, 'required inputmode="numeric" pattern="[0-9]+" placeholder="240"') + f('avgSqft', 'Average flat area (sq ft)', d.avgSqft, 'required inputmode="numeric" pattern="[0-9]+" placeholder="1100"') + '</div>' +
        '<div class="grid-2">' + f('rate', 'Maintenance per sq ft (₹)', d.rate, 'required inputmode="decimal" pattern="[0-9.]+" placeholder="3.50"') + sel('billing', 'Billing cycle', d.billing, ['Monthly', 'Quarterly', 'Yearly']) + '</div>' +
        '<div class="grid-2">' + f('quorumPct', 'Quorum for general meetings (% of flats)', d.quorumPct, 'required inputmode="numeric" pattern="[0-9]+"', 'From your bye-laws') + sel('otherApp', 'Other society app in use', d.otherApp, ['MyGate', 'ADDA', 'NoBrokerHood', 'Other', 'None'], 'MySociety runs alongside it.') + '</div>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend style="font-weight:500;font-size:var(--fs-sm);margin-bottom:6px">Languages for owners</legend><div class="cluster">' + [['en', 'English'], ['hi', 'हिन्दी'], ['kn', 'ಕನ್ನಡ']].map(l => '<label class="choice" style="min-height:44px"><input type="checkbox" name="langs" value="' + l[0] + '"' + (d.langs.includes(l[0]) ? ' checked' : '') + '> ' + l[1] + '</label>').join('') + '</div></fieldset>';
      else if (st === 2) body = '<p class="muted">Names only. Each person verifies their own identity when they first sign in.</p>' + f('chair', 'President', d.chair, 'required maxlength="60"') + f('secretary', 'Secretary', d.secretary, 'required maxlength="60"') + f('treasurer', 'Treasurer', d.treasurer, 'required maxlength="60"');
      else if (st === 3) body = '<p class="muted">A cover photo appears at the top of every owner’s home screen. Add the entrance or the towers. You can add more later.</p><div class="slot" data-slot="reg:photos">' + MS.regSlot() + '</div><p class="faint">Optional. Avoid faces, vehicle numbers and flat numbers on doors.</p>';
      else if (st === 4) body = (r.rows ? U.note('<b>' + r.rows.length + ' rows ready.</b> Columns recognised: ' + esc(r.map.filter(c => c.to).map(c => c.from).join(', ')) + '.', '', 'check') + '<button type="button" class="btn btn-ghost" data-act="reg-csv-clear">Choose another file</button>'
        : '<label class="file-drop" for="reg-csv">' + I('file') + '<b>Upload your member list (CSV)</b><small>Flat, name, phone, type, certificate number, committee role. Any column names.</small><input id="reg-csv" type="file" accept=".csv,text/csv" class="sr" data-act-change="reg-csv"></label><button type="button" class="btn btn-ghost" data-act="reg-csv-sample">Use the sample file</button>') + '<p class="faint">You can skip this and upload later. Share certificates are not needed to sign up.</p>';
      else {
        const ini = (d.name || 'New Society').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
        const flats = +d.flats || 0, per = (+d.avgSqft || 0) * (+d.rate || 0);
        const draftSoc = { id: 'draft', name: d.name || 'New society', initials: ini, wings: d.wings.split(',').map(x => x.trim()).filter(Boolean), photos: { cover: (r.photos || [])[0] || null } };
        body = U.cover(draftSoc, { ratio: '21 / 9' }) + '<div class="cluster" style="gap:16px">' + U.crest({ name: d.name, initials: ini }, 64, 'light') + '<div><h2>' + esc(d.name) + '</h2><p class="muted">' + esc(d.city) + ', ' + esc(d.state) + '</p></div></div>' +
          '<dl class="kv"><dt>Registered under</dt><dd>' + esc(d.law) + '</dd><dt>Wings</dt><dd>' + esc(d.wings) + '</dd><dt>Flats</dt><dd>' + flats + '</dd><dt>Maintenance</dt><dd>₹' + esc(d.rate) + ' per sq ft, ' + esc(d.billing.toLowerCase()) + '</dd><dt>Expected each month</dt><dd>' + U.inr(flats * per) + ' (' + flats + ' flats × ' + esc(d.avgSqft) + ' sq ft × ₹' + esc(d.rate) + ')</dd><dt>Quorum</dt><dd>' + esc(d.quorumPct) + '% of flats</dd><dt>Committee</dt><dd>' + esc(d.chair) + ', ' + esc(d.secretary) + ', ' + esc(d.treasurer) + '</dd><dt>Photos</dt><dd>' + ((r.photos || []).length || 'Later') + '</dd><dt>Member list</dt><dd>' + (r.rows ? r.rows.length + ' rows' : 'Later') + '</dd></dl>' +
          U.note('Our team checks the registration before the society goes live. Owners can then sign in and are matched to this list.');
      }
      return '<div class="page">' + U.head(t('more.register'), 'Step ' + (st + 1) + ' of ' + REG_STEPS.length + ': ' + REG_STEPS[st], '', U.back(MS.session.signedIn ? 'societies' : 'more')) +
        '<div class="wiz"><div class="steps">' + REG_STEPS.map((x, i) => '<i class="' + (i <= st ? 'on' : '') + '"></i>').join('') + '</div><form data-form="reg" class="stack panel pad">' + body +
        '<div class="cluster" style="margin-top:8px">' + (st ? '<button type="button" class="btn btn-ghost" data-act="reg-back">' + I('back') + 'Back</button>' : '') + '<span class="spacer"></span><button class="btn btn-primary" type="submit">' + (st < REG_STEPS.length - 1 ? 'Continue' : I('send') + 'Submit for verification') + '</button></div></form></div></div>';
    }
  };

  R.platform = {
    title: () => 'Societies',
    render() {
      const all = MS.db.societies.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
      const chip = s => s.status === 'verified' ? '<span class="chip ok">Verified</span>' : s.status === 'pending' ? '<span class="chip warn">Waiting for checks</span>' : '<span class="chip bad">Sent back</span>';
      return '<div class="page">' + U.head('Societies', 'Every society is checked by the MySociety team before owners can join.') +
        '<section class="panel soc-list"><ul class="rows">' + all.map(s => '<li><div class="row" style="cursor:default;flex-wrap:wrap">' + U.cover(s, { cls: 'thumb' }) + '<div class="row-main"><b>' + esc(s.name) + '</b><small>' + esc(s.city) + '. ' + s.flats + ' flats. Registered under: ' + esc(s.law) + '</small></div>' + chip(s) +
          (s.status === 'pending' ? '<div class="cluster" style="width:100%;padding-left:84px"><button class="btn btn-primary" data-act="verify-soc" data-id="' + s.id + '" data-ok="1">' + I('check') + 'Mark verified</button><button class="btn btn-ghost" data-act="verify-soc" data-id="' + s.id + '" data-ok="0">Send back</button><a class="btn btn-ghost" href="#society-' + s.id + '">Details</a></div>' : '') + '</div></li>').join('') + '</ul></section></div>';
    }
  };

  MS.socPhotos = (s, canEdit) => {
    const g = (s.photos && s.photos.gallery) || [], cov = s.photos && s.photos.cover, key = r => r && (r.id || r.src);
    const tiles = g.map((r, i) => MS.media.has(r) ? '<div class="tile">' + U.photo(r, { act: 'photo-open' }) + U.credit(r) + (canEdit ? '<div class="tile-actions">' + (key(r) === key(cov) ? '<span class="chip ok plain">Cover</span>' : '<button class="link-btn" data-act="photo-cover" data-soc="' + s.id + '" data-i="' + i + '">Make cover</button>') + (s.photos.logo && key(r) === key(s.photos.logo) ? '<span class="chip ok plain">Logo</span>' : '<button class="link-btn" data-act="photo-logo" data-soc="' + s.id + '" data-i="' + i + '">Use as logo</button>') + '<button class="link-btn" data-act="photo-del" data-soc="' + s.id + '" data-i="' + i + '">Remove</button></div>' : '') + '</div>' : '').join('');
    if (!tiles && !canEdit) return '';
    return '<section class="panel pad" style="margin-bottom:20px"><div class="cluster" style="justify-content:space-between;margin-bottom:14px"><h2>Photos</h2>' + (canEdit ? MS.pickBtn('soc:' + s.id, 'Add a photo') : '') + '</div>' +
      (tiles ? '<div class="photo-grid">' + tiles + '</div>' : '<div class="cluster" style="gap:20px;align-items:center">' + '<div style="width:220px">' + U.cover(s, { ratio: '16 / 9' }) + '</div><p class="muted" style="flex:1 1 240px">Until you add a photo, owners see the society’s name here. A photo of the entrance or towers makes the app feel like your society, especially for owners who live elsewhere.</p></div>') +
      (canEdit ? '<p class="faint" style="margin-top:12px">Photos are resized on this device before upload. Avoid faces, vehicle numbers and flat numbers on doors.' + (MS.media.persistent ? '' : ' This browser can’t keep photos after a reload.') + '</p>' : '') + '</section>';
  };

  R['society-'] = {
    title: () => 'Society',
    render(id) {
      const s = S.soc(id); if (!s || s.id !== id) return MS.notFound();
      const canEdit = ['chair', 'secretary'].includes(MS.session.role) && s.id === MS.session.soc;
      const per = S.perFlat(s), reg = MS.db.register[s.id] || [];
      const m = S.latestMonth(s), mo = S.month(s, m), L = S.licences(s), nextL = L[0];
      const realised = mo.flats ? Math.round(mo.paid / mo.flats * 1000) / 10 : 0;
      const kpi = (icon, value, label, tag) => '<div class="kpi" style="cursor:default"><div class="kpi-top"><span class="kpi-ico">' + I(icon) + '</span>' + tag + '</div><b class="num">' + value + '</b><span>' + label + '</span></div>';
      const roles = { chair: 'President', secretary: 'Secretary', treasurer: 'Treasurer', office: 'Office manager' };
      const duty = { chair: 'Chairs meetings, opens proposals', secretary: 'Owner register, notices and minutes', treasurer: 'Approves or holds every bill', office: 'Uploads bills and documents' };
      return '<div class="page"><div class="pg-head">' + U.back('more') + '<span class="eyebrow">' + I('shield') + 'Estate and governance. Reg. no. ' + esc(s.regNo) + '</span><h1>Society overview</h1><p class="lede">' + esc(s.name) + ', ' + esc(s.city) + ', ' + esc(s.state) + '. On MySociety since ' + esc(U.date(s.since)) + '.</p></div>' +
        '<section class="panel pad" style="margin-bottom:24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.crest(s, 56, 'light') + '<div style="flex:1 1 220px"><b style="font-family:var(--font-display);font-size:var(--fs-lg);font-weight:600">' + esc(s.name) + '</b><div class="cluster" style="margin-top:8px">' + (s.status === 'verified' ? '<span class="tag ok">' + I('check') + 'Verified by MySociety</span>' : '<span class="tag gold">Waiting for checks</span>') + (s.otherApp && s.otherApp !== 'None' ? '<span class="tag">Runs alongside ' + esc(s.otherApp) + '</span>' : '') + '<span class="tag">' + esc(s.billing) + ' billing</span></div></div></section>' +
        '<div class="cluster" style="justify-content:space-between;margin-bottom:12px"><h2>Fiscal and estate health</h2><span class="faint">Worked out from the records today</span></div>' +
        '<div class="kpis four" style="margin-bottom:24px">' +
          kpi('building', s.flats + ' flats', 'Wings ' + esc(s.wings.join(', ')) + (s.residentOwners != null ? ', ' + Math.round(s.residentOwners / s.flats * 100) + '% resident owners' : ''), '<span class="tag">' + s.wings.length + ' wing' + (s.wings.length > 1 ? 's' : '') + '</span>') +
          kpi('money', U.lakh(s.reserves), 'Reserve sinking fund', '<span class="tag gold">Saving</span>') +
          kpi('check', realised + '%', 'Maintenance realised, ' + esc(U.monthName(m)), '<span class="tag">' + mo.paid + '/' + mo.flats + '</span>') +
          kpi('doc', L.length, nextL ? 'Licences. Next renewal in ' + nextL.days + ' days' : 'Licences on record', nextL && nextL.days < 60 ? '<span class="tag bad">Renewal due</span>' : '<span class="tag ok">In date</span>') +
        '</div>' +
        MS.socPhotos(s, canEdit) +
        (S.near(s) && s.id === MS.session.soc ? '<a class="panel row" href="#neighbourhood" style="border-radius:var(--r-md);margin-bottom:24px"><div class="row-ico">' + I('pin') + '</div><div class="row-main"><b>' + esc(t('nav.near')) + '</b><small>' + S.nearPlaces(s).length + ' places with walking times. ' + S.nearPlaces(s).filter(p => p.checkedBy).length + ' checked</small></div>' + I('chev', 'chev') + '</a>' : '') +
        '<div class="bill-grid"><div class="stack"><div class="cluster" style="justify-content:space-between"><h2>Committee portfolios</h2></div>' +
        '<section class="panel people"><ul class="rows">' + Object.keys(s.committee).map(k => '<li class="row" style="cursor:default"><span class="ava">' + esc(U.initials(s.committee[k])) + '</span><div class="row-main"><span class="tag dark" style="height:22px">' + esc(roles[k] || k) + '</span><b style="margin-top:4px">' + esc(s.committee[k]) + '</b><small>' + esc(duty[k] || '') + '</small></div></li>').join('') + '</ul></section></div>' +
        '<div class="stack"><section class="panel pad"><h2 style="margin-bottom:14px">Details</h2><dl class="kv"><dt>Registered under</dt><dd>' + esc(s.law) + '</dd><dt>Maintenance</dt><dd>₹' + s.rate.toFixed(2) + ' per sq ft, billed ' + esc(s.billing.toLowerCase()) + '</dd><dt>Average flat</dt><dd>' + s.avgSqft + ' sq ft, so ' + U.inr(per) + ' a month</dd><dt>Expected each month</dt><dd>' + U.inr(s.flats * per) + '</dd><dt>Quorum</dt><dd>' + s.quorumPct + '% of flats</dd><dt>Languages</dt><dd>' + esc(s.languages.map(l => (MS.LANGS.find(x => x.id === l) || { label: l }).label).join(', ')) + '</dd><dt>Owner register</dt><dd>' + reg.length + ' entries</dd></dl></section>' +
        (canEdit ? '<form data-form="soc-edit" class="panel pad stack"><h2>Change key figures</h2><p class="faint">Every figure in the app is worked out from these. The flat count is still being confirmed (460 or about 250).</p><div class="grid-2"><label class="field"><span>Flats</span><input class="input" id="se-flats" name="flats" inputmode="numeric" pattern="[0-9]+" value="' + s.flats + '"></label><label class="field"><span>Average area (sq ft)</span><input class="input" id="se-sqft" name="avgSqft" inputmode="numeric" pattern="[0-9]+" value="' + s.avgSqft + '"></label><label class="field"><span>Rate per sq ft (₹)</span><input class="input" id="se-rate" name="rate" inputmode="decimal" value="' + s.rate + '"></label><label class="field"><span>Quorum (%)</span><input class="input" id="se-q" name="quorumPct" inputmode="numeric" value="' + s.quorumPct + '"></label></div><button class="btn btn-primary" type="submit">Save</button></form>' : '') +
        '</div></div></div>';
    }
  };

  R.society = { title: () => 'Society', render() { return R['society-'].render(S.soc().id); } };

  /* ---------- ASSISTANT ---------- */
  MS.chats = {};
  R.assistant = {
    title: () => t('nav.assistant'),
    render() {
      const key = MS.session.soc + ':' + MS.session.role, log = MS.chats[key] || (MS.chats[key] = []);
      const soc = S.soc();
      const intro = '<div class="msg bot"><p>Ask me about ' + esc(soc.name) + '. I answer from the society’s records and show where each answer comes from. I can’t approve, hold or vote; people do that.</p><p class="how">Ask in English, ಕನ್ನಡ or हिन्दी. I can also explain the screen you came from, or show you where something is.</p></div>';
      return '<div class="chat"><div class="chat-log" id="chat-log" aria-live="polite">' + intro + log.map(MS.msgHtml).join('') + '</div>' +
        '<div class="chat-bar"><div class="chat-suggest" aria-label="Suggested questions">' + MS.assistantSuggest(MS.session.role).map(q => '<button data-act="suggest" data-q="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div><form data-form="chat"><label class="sr" for="chat-in">' + esc(t('ask.ph')) + '</label><input class="input" id="chat-in" name="q" autocomplete="off" maxlength="300" placeholder="' + esc(t('ask.ph')) + '"><button class="btn btn-primary" type="submit" aria-label="Send" style="padding:0 18px">' + I('send') + '</button></form><p class="chat-rule" style="margin-top:8px">' + esc(t('ask.rule')) + '</p></div></div>';
    }
  };
  MS.msgHtml = (m) => m.who === 'me' ? '<div class="msg me">' + esc(m.text) + '</div>'
    : m.typing ? '<div class="msg bot"><span class="typing"><i></i><i></i><i></i></span></div>'
    : '<div class="msg bot">' + m.html + (m.sources && m.sources.length ? '<div class="srcs">' + m.sources.map(s => '<a class="srcchip" href="' + esc(s.href) + '" data-act="sheet-close-go">' + I('doc') + esc(s.label) + '</a>').join('') + '</div>' : '') + '</div>';

  /* ---------- MORE ---------- */
  R.more = {
    title: () => t('nav.more'),
    render() {
      const r = MS.session.role, soc = S.soc(), f = S.myFlat(soc), sess = MS.session;
      const link = (href, icon, label, sub) => '<a class="row" href="#' + href + '"><div class="row-ico">' + I(icon) + '</div><div class="row-main"><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' + I('chev', 'chev') + '</a>';
      const seg = (act, val, opts) => '<div class="seg" role="group">' + opts.map(o => '<button aria-pressed="' + (o[0] === val) + '" data-act="' + act + '" data-v="' + o[0] + '">' + esc(o[1]) + '</button>').join('') + '</div>';
      const name = S.person(soc, r), online = !!(MS.backend && MS.backend.online), roles = online ? MS.roleChoices() : [];
      return '<div class="page">' + U.head(t('nav.more')) +
        '<div class="home-grid" style="margin-top:0"><div class="stack">' +
        '<section class="panel"><div class="row" style="cursor:default;padding-block:18px"><span class="ava">' + esc(U.initials(name)) + '</span><div class="row-main"><b>' + esc(name) + '</b><small>' + esc(MS.ROLES[r].label) + ', ' + esc(soc.name) + (f && r === 'owner' ? ', flat ' + esc(f.flat) : '') + '</small></div></div></section>' +
        (r === 'owner' ? '<section class="panel"><div class="rows">' + link('statement', 'bill', t('nav.statement'), f ? t('home.flat', { f: f.flat }) : '') + link('household', 'users', t('nav.household')) + link('viewed', 'eye', t('nav.viewed')) + link('requests', 'chat', t('nav.requests')) + '</div></section>' : '') +
        '<section class="panel"><div class="rows">' + (r !== 'tenant' ? link('documents', 'doc', t('nav.documents')) : '') + link('notices', 'megaphone', t('nav.notices')) + link('events', 'meet', t('nav.events')) + (r !== 'tenant' ? link('society-' + soc.id, 'building', 'Society details') : '') + (r === 'owner' ? link('societies', 'swap', t('nav.societies'), S.myMemberships().length + ' societies') : '') + (['treasurer', 'chair'].includes(r) ? link('decisions', 'log', 'Decision log') : '') + '</div></section>' +
        '</div><div class="stack"><section class="panel pad stack"><div class="field"><span>' + esc(t('more.lang')) + '</span>' + seg('lang', MS.lang, MS.LANGS.map(l => [l.id, l.label])) + '</div>' +
        '<div class="field"><span>' + esc(t('more.text')) + '</span>' + seg('text', sess.text, [['standard', t('more.std')], ['large', t('more.large')]]) + '</div>' +
        '<div class="field"><span>' + esc(t('more.look')) + '</span>' + seg('look', sess.look, [['system', t('more.system')], ['light', t('more.light')], ['dark', t('more.dark')]]) + '</div></section>' +
        (online
          ? '<section class="panel pad stack"><h2>Your roles</h2><p class="faint">Signed in as ' + esc(name) + '. You see only what your roles allow; the database checks every action.</p>' +
            (roles.length > 1 ? '<div class="field"><span>Acting as</span><select class="select" id="role-pick" data-act-change="role">' + roles.map(k => '<option value="' + k + '"' + (k === r ? ' selected' : '') + '>' + esc(MS.ROLES[k].label) + '</option>').join('') + '</select></div>' : '') +
            '<div class="field"><span>Data</span><p>Live database. <button class="link-btn" data-act="mode" data-v="offline">Switch to offline mode</button></p><small class="faint">Offline mode keeps a demo copy in this browser, for when the venue Wi-Fi fails.</small></div>' +
            (roles.includes('team') ? '<button class="btn btn-ghost" data-act="reset">' + I('reset') + 'Rebuild the demo scenario</button>' : '') + '</section>'
          : '<section class="panel pad stack"><h2>Demo controls</h2><p class="faint">For the pitch. Switch who you are viewing as; the data stays the same.</p><div class="field"><span>View as</span><select class="select" id="role-pick" data-act-change="role">' + Object.keys(MS.ROLES).filter(k => !['committee', 'accountant'].includes(k)).map(k => '<option value="' + k + '"' + (k === r ? ' selected' : '') + '>' + esc(MS.ROLES[k].label) + '</option>').join('') + '</select></div>' +
            '<div class="cluster"><button class="btn btn-gold" data-act="tour">' + I('route') + 'Demo tour</button><button class="btn btn-ghost" data-act="reset">' + I('reset') + 'Reset demo data</button></div>' +
            (window.supabase && MS.CONFIG ? '<p class="faint">Offline mode: this browser’s demo copy. <button class="link-btn" data-act="mode" data-v="online">Use the live database</button></p>' : '') + '</section>') +
        '<button class="btn btn-ghost btn-block" data-act="signout">' + esc(t('more.signout')) + '</button></div></div></div>';
    }
  };

  /* ---------- DEMO TOUR: the 3-minute story from the screens brief ---------- */
  MS.TOUR = [
    ['Sign in', 'An owner signs in with PAN through DigiLocker and lands on their flat.', { signout: true }],
    ['Treasurer’s bill queue', 'A pest control bill arrives at double the usual amount, flagged with the reason.', { role: 'treasurer', go: 'bills' }],
    ['Bill detail', 'The treasurer sees the comparison and the scanned bill, taps Hold and types a reason.', { role: 'treasurer', go: 'bill-pc-oct' }],
    ['Owner home', 'The owner sees October’s spending by category, including the bill on hold. Every figure opens its bills.', { role: 'owner', go: 'home' }],
    ['Proposal and vote', 'The owner reads why Wing B’s CCTV should be replaced, sees the data, and votes. The poll shows flats voted and needed.', { role: 'owner', go: 'proposal-cctv' }],
    ['Meeting console', 'Extra: the chair sees attendance and owners’ questions grouped by topic.', { role: 'chair', go: 'console-sgbm-dec' }],
    ['Owner approvals', 'Extra: the secretary checks a claim against the owner register.', { role: 'secretary', go: 'owners' }]
  ];
  MS.openTour = () => U.sheet('Demo tour', '<p class="muted" style="margin-bottom:12px">The demo story, about three minutes. Each step switches to the right person and screen.</p>' +
    MS.TOUR.map((s, i) => '<div class="tour-step"><span class="n">' + (i + 1) + '</span><div><b>' + esc(s[0]) + '</b><p>' + esc(s[1]) + '</p><button class="btn btn-ghost" style="min-height:40px" data-act="tour-go" data-i="' + i + '">Go to this step</button></div></div>').join(''));
})();
