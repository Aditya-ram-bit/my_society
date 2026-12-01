/* The assistant: one assistant whose abilities change with the role.
   Rule-based and local for the demo. Every answer is computed by code from the records and shows its source.
   It prepares and flags; it never approves, holds or votes. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, esc = U.esc;
  const has = (q, words) => words.some(w => q.includes(w));
  const src = (label, href) => ({ label, href });
  const committee = r => ['treasurer', 'secretary', 'chair', 'office'].includes(r);

  function calc(s) {
    let i = 0;
    const num = () => { const st = i; while (/[\d.]/.test(s[i] || '')) i++; return st === i ? NaN : parseFloat(s.slice(st, i)); };
    const factor = () => { if (s[i] === '(') { i++; const v = sum(); i++; return v; } if (s[i] === '-') { i++; return -factor(); } return num(); };
    const term = () => { let v = factor(); while (s[i] === '*' || s[i] === '/') { const o = s[i++]; const r = factor(); v = o === '*' ? v * r : v / r; } return v; };
    const sum = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
    const v = sum(); return i === s.length ? v : NaN;
  }
  const CATKEY = {
    housekeeping: ['housekeep', 'cleaning', 'ಸ್ವಚ್ಛ', 'हाउसकीपिंग', 'सफ़ाई'], security: ['security', 'guard', 'ಭದ್ರತೆ', 'सुरक्षा'],
    electricity: ['electric', 'power', 'bescom', 'ವಿದ್ಯುತ್', 'बिजली'], water: ['water', 'tanker', 'ನೀರು', 'पानी'],
    plumbing: ['plumb', 'ಕೊಳಾಯಿ', 'प्लंबिंग'], salaries: ['salar', 'staff', 'ವೇತನ', 'वेतन'], lift: ['lift', 'elevator', 'ಲಿಫ್ಟ್', 'लिफ़्ट', 'लिफ्ट'],
    garden: ['garden', 'ಉದ್ಯಾನ', 'बगीचा'], audit: ['audit', 'accountant'], admin: ['admin', 'stationery']
  };

  const SUGGEST = {
    owner: ['Where does my ₹3.75 per sq ft go?', 'Why is pest control on hold?', 'When is the next meeting?', 'Do I have any dues?', 'How is the CCTV vote going?'],
    tenant: ['Any notices this week?', 'What events are coming up?'],
    treasurer: ['Which bills are flagged?', 'Compare pest control with the last 3 months', 'How much is in reserves?', 'What did we spend in October?'],
    secretary: ['Who is waiting for owner approval?', 'Which licences are due for renewal?', 'What notice does a general body meeting need?'],
    chair: ['How is the CCTV vote going?', 'Which licences are due for renewal?', 'What did we spend in October?'],
    office: ['Which bills are waiting for the treasurer?', 'Which licences are due for renewal?'],
    team: ['Which societies are waiting for verification?']
  };
  MS.assistantSuggest = role => SUGGEST[role] || SUGGEST.owner;

  MS.calc = (s) => calc(s);   // the same tiny parser, for assistant-plus.js
  MS.answer = function (raw) {
    const role = MS.session.role, soc = S.soc(), q = raw.toLowerCase();
    const m = S.latestMonth(soc), mo = S.month(soc, m), mName = U.monthName(m);
    const sqftTotal = soc.flats * soc.avgSqft;

    // simple arithmetic, for quick checks (a tiny parser, no eval)
    const expr = raw.replace(/[₹,\s]/g, '').replace(/[x×]/g, '*');
    if (/^[\d.+\-*/()]+$/.test(expr) && /\d[+\-*/]\(?\d/.test(expr)) {
      const v = calc(expr);
      if (isFinite(v)) return { html: '<p><b class="num">' + esc(raw.trim()) + ' = ' + (Math.round(v * 100) / 100).toLocaleString('en-IN') + '</b></p><p class="how">Calculated on your device.</p>', sources: [] };
    }

    if (role === 'tenant' && !has(q, ['notice', 'event', 'ಸೂಚನೆ', 'सूचना', 'ಕಾರ್ಯಕ್ರಮ', 'कार्यक्रम', 'yoga', 'water shutdown'])) {
      return { html: '<p>Tenants can see notices and events. Society finances, votes and documents are shared with the flat’s owner.</p>', sources: [src('Notices', '#notices')] };
    }

    if (has(q, ['sq ft', 'sqft', 'square', '3.75', 'per sq', 'ಚ.ಅಡಿ', 'ಚದರ', 'वर्ग', 'where does my', 'ನನ್ನ ಹಣ', 'मेरा पैसा'])) {
      const cats = S.byCategory(soc, m);
      const rows = cats.map(c => '<tr><td>' + esc(U.cat(c.cat)) + '</td><td class="r">₹' + (c.total / sqftTotal).toFixed(2) + '</td></tr>').join('');
      const per = cats.reduce((a, c) => a + c.total, 0) / sqftTotal, res = mo.reserve / sqftTotal;
      return {
        html: '<p>For ' + esc(mName) + ', each sq ft of maintenance (₹' + soc.rate.toFixed(2) + ') went here:</p><table>' + rows +
          '<tr><td>Moved to reserves</td><td class="r">₹' + res.toFixed(2) + '</td></tr><tr><td><b>Total</b></td><td class="r"><b>₹' + (per + res).toFixed(2) + '</b></td></tr></table>' +
          '<p class="how">How it was calculated: each category’s bills ÷ (' + soc.flats + ' flats × ' + soc.avgSqft + ' sq ft average = ' + sqftTotal.toLocaleString('en-IN') + ' sq ft). Bills on hold or awaiting review are included at their billed amount, and one-off repairs can push the total above ₹' + soc.rate.toFixed(2) + '.</p>',
        sources: [src(mName + ' bills (' + mo.bills.length + ')', '#money'), src('Society details', '#society-' + soc.id)]
      };
    }

    if (has(q, ['notice period', 'notice does', 'quorum', 'bye-law', 'bylaw', 'one vote'])) {
      return { html: '<p>The bye-laws say a general body meeting needs at least fourteen days’ notice (clause 12), and each apartment has one vote (clause 21).</p><p class="how">This quotes the society’s document. It is not legal advice.</p>', sources: [src('Bye-laws', '#doc-d-bylaws')] };
    }

    if (has(q, ['flag', 'queue', 'waiting for the treasurer', 'to review', 'pending bill'])) {
      const qb = S.queue(soc), fl = qb.filter(b => b.flag);
      if (!committee(role)) return { html: '<p>' + qb.length + ' of ' + esc(mName) + '’s bills are still with the treasurer. You can see each one, and the decision when it is made, under Money.</p>', sources: [src('Money', '#money')] };
      return {
        html: '<p>' + qb.length + ' bills are waiting for the treasurer. ' + fl.length + ' are flagged:</p><table>' + fl.map(b => '<tr><td>' + esc(b.vendor) + '<br><small class="faint">' + esc(b.flag.title) + '</small></td><td class="r">' + U.inr(b.amount) + '</td></tr>').join('') + '</table><p class="how">Flags come from fixed rules. The treasurer decides each one.</p>',
        sources: fl.map(b => src(b.vendor, '#bill-' + b.id))
      };
    }

    if (has(q, ['pest', 'ಕೀಟ', 'कीट'])) {
      const b = S.bills(soc).find(x => x.cat === 'pest');
      if (!b) return null;
      const last = S.decisionsFor(b.id).slice(-1)[0];
      let html = '<p>The ' + esc(U.monthName(b.m)) + ' pest control bill from ' + esc(b.vendor) + ' is ' + U.inr(b.amount) + ', against a 3-month average of ' + U.inr(b.hist[1]) + '. ';
      html += b.status === 'hold' ? 'The treasurer put it on hold' + (last && last.note ? ': “' + esc(last.note) + '”' : '.') : b.status === 'approved' ? 'The treasurer approved it.' : 'It is waiting for the treasurer. ' + (b.flag ? 'It was flagged: ' + esc(b.flag.detail) : '');
      html += '</p>';
      const sources = [src('Bill ' + b.inv, '#bill-' + b.id)];
      if (committee(role)) sources.push(src('Pest control contract', '#doc-d-pest'));
      return { html, sources };
    }

    if (has(q, ['licence', 'license', 'renewal', 'stp', 'fire', 'expire', 'ಪರವಾನಗಿ', 'लाइसेंस'])) {
      const L = S.licences(soc);
      return { html: '<p>Licences by renewal date:</p><table>' + L.map(l => '<tr><td>' + esc(l.doc.title) + '</td><td class="r">' + U.date(l.doc.expires) + '<br><small class="faint">in ' + l.days + ' days</small></td></tr>').join('') + '</table>', sources: L.map(l => src(l.doc.title, '#doc-' + l.doc.id)) };
    }

    if (has(q, ['cctv', 'camera', 'ಕ್ಯಾಮೆರಾ', 'कैमरा', 'vote', 'ಮತ', 'वोट', 'proposal', 'poll'])) {
      const p = S.proposals(soc).find(x => x.status === 'open');
      if (!p) return { html: '<p>There is no open vote in ' + esc(soc.name) + ' right now.</p>', sources: [src('Proposals', '#proposals')] };
      const st = S.pollStats(p, soc);
      return {
        html: '<p><b>' + esc(p.title) + '.</b> ' + st.voted + ' of ' + st.total + ' flats have voted. It needs ' + st.needed + ' flats (' + p.thresholdPct + '%), so ' + (st.left ? st.left + ' more are needed' : 'turnout is reached') + '. Voting closes on ' + U.date(p.closes) + '.</p>' +
          (p.myVote ? '<p>You voted “' + esc(MS.t('poll.' + p.myVote)) + '”.</p>' : (role === 'owner' ? '<p>You have not voted yet.</p>' : '')) +
          '<p class="how">Counts are by flat. This is an advisory vote until the legal check is complete.</p>',
        sources: [src('Proposal', '#proposal-' + p.id)].concat(p.quotesDoc ? [src('Quotations', '#doc-' + p.quotesDoc)] : [])
      };
    }

    if (has(q, ['meeting', 'agm', 'gbm', 'ಸಭೆ', 'बैठक'])) {
      const nx = S.nextMeeting(soc);
      if (!nx) return { html: '<p>No meeting is scheduled yet.</p>', sources: [src('Meetings', '#meetings')] };
      return {
        html: '<p>The next meeting is the <b>' + esc(nx.title.toLowerCase()) + '</b> on ' + U.date(nx.when, { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + U.time(nx.when) + ', ' + esc(nx.where.toLowerCase()) + '.</p><p>Agenda: ' + nx.agenda.map(esc).join('; ') + '.</p>',
        sources: [src('Meeting', '#meeting-' + nx.id)].concat(S.notices(soc).filter(n => /meeting/i.test(n.title)).slice(0, 1).map(n => src('Notice, ' + U.date(n.date), '#notice-' + n.id)))
      };
    }

    if (has(q, ['due', 'dues', 'statement', 'paid', 'receipt', 'ಬಾಕಿ', 'बकाया'])) {
      const f = S.myFlat(soc);
      if (!f) return { html: '<p>You don’t have a verified flat in ' + esc(soc.name) + ' yet.</p>', sources: [src('My societies', '#societies')] };
      const st = MS.db.statement[soc.id + ':' + f.flat] || [];
      const inv = st.filter(e => e.kind === 'invoice').reduce((a, e) => a + e.amount, 0), rec = st.filter(e => e.kind === 'receipt').reduce((a, e) => a + e.amount, 0);
      const lastR = st.filter(e => e.kind === 'receipt').slice(-1)[0];
      return {
        html: '<p>' + (inv - rec > 0 ? 'Flat ' + esc(f.flat) + ' owes ' + U.inr(inv - rec) + '.' : 'Flat ' + esc(f.flat) + ' has no dues.') + (lastR ? ' Your last payment of ' + U.inr(lastR.amount) + ' was received on ' + U.date(lastR.date) + ' (receipt ' + esc(lastR.ref) + ').' : '') + '</p><p class="how">' + f.sqft.toLocaleString('en-IN') + ' sq ft × ₹' + soc.rate.toFixed(2) + ' × 3 months = ' + U.inr(f.sqft * soc.rate * 3) + ' a quarter.</p>',
        sources: [src('Flat statement', '#statement')]
      };
    }

    if (has(q, ['reserve', 'sinking', 'corpus', 'ಮೀಸಲು', 'रिज़र्व', 'रिजर्व'])) {
      return { html: '<p>Reserves (sinking fund) stand at <b>' + U.lakh(soc.reserves) + '</b> after ' + U.lakh(mo.reserve) + ' was moved in ' + esc(mName) + '. Moving money to reserves is saving, not spending.</p>', sources: [src('Audited accounts, 2025-26', '#doc-d-audit'), src('Money', '#money')] };
    }

    if (has(q, ['owner approval', 'waiting for owner', 'approval', 'requests', 'register'])) {
      const oq = S.ownerQueue(soc);
      if (!committee(role)) return null;
      return { html: '<p>' + oq.length + ' people are waiting for owner approval. ' + oq.filter(x => !S.registerMatch(x).ok).length + ' do not match the register and need a closer look.</p>', sources: [src('Owner approvals', '#owners')] };
    }

    if (has(q, ['verification', 'societies waiting'])) {
      const p = MS.db.societies.filter(s => s.status === 'pending');
      return { html: '<p>' + (p.length ? p.length + ' societies are waiting: ' + p.map(s => esc(s.name)).join(', ') + '.' : 'No societies are waiting for verification.') + '</p>', sources: [src('Societies', '#platform')] };
    }

    if (has(q, ['notice', 'ಸೂಚನೆ', 'सूचना'])) {
      const n = S.notices(soc).slice(0, 3);
      return { html: '<p>Latest notices:</p><table>' + n.map(x => '<tr><td>' + esc(x.title) + '</td><td class="r">' + U.date(x.date, { day: 'numeric', month: 'short' }) + '</td></tr>').join('') + '</table>', sources: n.map(x => src(x.title, '#notice-' + x.id)) };
    }
    if (has(q, ['event', 'ಕಾರ್ಯಕ್ರಮ', 'कार्यक्रम', 'yoga'])) {
      const e = S.events(soc);
      return { html: '<p>' + (e.length ? e.map(x => esc(x.title) + ', ' + U.date(x.when, { weekday: 'short', day: 'numeric', month: 'short' }) + ' at ' + U.time(x.when) + ' (' + esc(x.where) + ')').join('<br>') : 'No events are listed.') + '</p>', sources: [src('Events', '#events')] };
    }

    // category questions: "security", "water", "spent in october"
    const catHit = Object.keys(CATKEY).find(c => has(q, CATKEY[c]));
    if (catHit) {
      const c = S.byCategory(soc, m).find(x => x.cat === catHit);
      if (!c) return { html: '<p>No ' + esc(U.cat(catHit).toLowerCase()) + ' bills are recorded for ' + esc(mName) + '.</p>', sources: [src('Money', '#money')] };
      return { html: '<p>' + esc(U.cat(catHit)) + ' in ' + esc(mName) + ': <b>' + U.inr(c.total) + '</b> across ' + c.bills.length + ' bill' + (c.bills.length > 1 ? 's' : '') + '.</p><table>' + c.bills.map(b => '<tr><td>' + esc(b.vendor) + '<br><small class="faint">' + esc(MS.t(b.status === 'hold' ? 'st.hold' : 'st.' + b.status)) + '</small></td><td class="r">' + U.inr(b.amount) + '</td></tr>').join('') + '</table>', sources: c.bills.map(b => src(b.vendor, '#bill-' + b.id)) };
    }
    if (has(q, ['spend', 'spent', 'expense', 'october', 'month', 'ಖರ್ಚು', 'खर्च', 'ख़र्च'])) {
      const cats = S.byCategory(soc, m).slice(0, 4);
      return {
        html: '<p>' + esc(mName) + ' bills total <b>' + U.inr(mo.total) + '</b>: ' + U.inr(mo.approved) + ' approved, ' + U.inr(mo.held) + ' on hold and ' + U.inr(mo.pending) + ' awaiting the treasurer. ' + U.inr(mo.reserve) + ' was moved to reserves.</p><p>Largest: ' + cats.map(c => esc(U.cat(c.cat)) + ' ' + U.lakh(c.total)).join(', ') + '.</p>',
        sources: [src(mName + ' bills', '#money')]
      };
    }
    return null;
  };
})();
