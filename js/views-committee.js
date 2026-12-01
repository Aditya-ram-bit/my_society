/* Committee and office screens (English only for now): Today, bills, decisions, owner approvals,
   uploads, notices, proposals, meeting console, CSV import. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon;

  // Tax block for a bill's paper copy: taxable value, GST split, round off, total, then TDS the society keeps back.
  MS.taxRows = (b) => {
    const t = b.tax || {}, gst = t.gst || 0, taxable = b.lines.reduce((a, l) => a + l[1] * l[2], 0);
    let rows = '';
    if (gst) {
      const half = Math.round(taxable * gst / 2) / 100, exact = taxable + half * 2, round = b.amount - exact;
      rows += '<tr class="sub"><td>Taxable value</td><td class="r">' + U.paise(taxable) + '</td></tr>' +
        '<tr><td>CGST ' + gst / 2 + '%</td><td class="r">' + U.paise(half) + '</td></tr><tr><td>SGST ' + gst / 2 + '%</td><td class="r">' + U.paise(half) + '</td></tr>' +
        (Math.abs(round) >= 0.005 ? '<tr><td>Round off</td><td class="r">' + (round < 0 ? '−' : '') + U.paise(Math.abs(round)) + '</td></tr>' : '');
    } else if (Math.abs(b.amount - taxable) >= 0.005) {
      rows += '<tr><td>Round off</td><td class="r">' + U.paise(b.amount - taxable) + '</td></tr>';
    }
    rows += '<tr class="tot"><td>Invoice total</td><td class="r">' + U.inr(b.amount) + '</td></tr>';
    if (t.tds) {
      const tds = Math.round(taxable * t.tds.rate / 100);
      rows += '<tr class="after"><td>Less TDS, section ' + t.tds.sec + ' at ' + t.tds.rate + '% of taxable value<br><small>Deposited with the government by the society</small></td><td class="r">−' + U.inr(tds) + '</td></tr>' +
        '<tr class="after tot"><td>Paid to vendor</td><td class="r">' + U.inr(b.amount - tds) + '</td></tr>';
    }
    return rows;
  };

  // Vendor's sign-off on the paper copy: a handwritten signature and a round rubber stamp, both clearly a drawing
  MS.signOff = (b) => {
    let h = 0; for (const c of b.vendor) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const sigs = ['M4 34 C 14 6, 22 40, 30 22 S 44 4, 50 26 S 66 40, 74 18 C 78 10, 86 30, 96 24 L 122 20', 'M6 30 C 18 10, 26 10, 28 30 C 30 44, 44 6, 52 24 C 58 36, 64 30, 70 20 S 90 34, 98 22 C 104 14, 112 28, 126 24', 'M4 28 C 10 12, 24 8, 26 26 C 27 36, 36 36, 42 22 C 48 8, 56 40, 64 26 S 84 12, 92 28 L 124 26'];
    const name = esc(b.vendor.toUpperCase()), id = 'arc' + b.id.replace(/[^a-z0-9]/gi, '');
    return '<div class="sign-off"><div><svg class="sig" viewBox="0 0 130 44" aria-hidden="true"><path d="' + sigs[h % 3] + '"/></svg><small>For ' + esc(b.vendor) + '<br>Authorised signatory</small></div>' +
      '<svg class="vstamp" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="' + id + '" d="M60 60 m -44 0 a 44 44 0 1 1 88 0 a 44 44 0 1 1 -88 0"/></defs><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="34"/><text font-size="9.5" letter-spacing="1.5"><textPath href="#' + id + '">' + name + '</textPath></text><text x="60" y="64" text-anchor="middle" font-size="11" font-weight="700">' + esc(b.inv.split('/')[0]) + '</text></svg></div>';
  };
  MS.fakeGstin = (name) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'DEMO' + String(1000 + h % 9000) + 'X1Z' + 'ABCDEFGHJK'[h % 10]; };   // visibly fake: it contains DEMO
  const R = MS.routes = MS.routes || {};
  const role = () => MS.session.role;

  /* ---------- TODAY ---------- */
  R.today = {
    title: () => 'Today',
    render() {
      const soc = S.soc(), r = role(), q = S.queue(soc), fl = q.filter(b => b.flag), oq = S.ownerQueue(soc), L = S.licences(soc).filter(l => l.days < 120), nx = S.nextMeeting(soc);
      const A = {
        treasurer: [['bills', 'bill', 'Review bills', fl.length + ' flagged, ' + q.length + ' waiting'], ['decisions', 'log', 'Decision log', 'Every approval and hold'], ['money', 'money', 'Society money', 'What owners see'], ['assistant', 'chat', 'Ask the assistant', 'Comparisons and totals']],
        secretary: [['owners', 'users', 'Owner approvals', oq.length + ' waiting'], ['upload', 'upload', 'Upload a document', 'Minutes, licences, contracts'], ['notice-new', 'megaphone', 'Publish a notice', 'Reaches every owner'], ['import', 'file', 'Update member list', 'CSV, adds and updates only']],
        chair: [['proposal-new', 'vote', 'New proposal', 'Put a decision to owners'], [nx ? 'console-' + nx.id : 'meetings', 'users', 'Meeting console', nx ? U.date(nx.when, { day: 'numeric', month: 'short' }) : 'No meeting scheduled'], ['proposals', 'vote', 'Proposals', 'Turnout so far'], ['money', 'money', 'Society money', 'What owners see']],
        office: [['upload', 'upload', 'Upload a bill', 'Checked before it reaches the treasurer'], ['upload', 'doc', 'Upload a document', 'Linked to a flat or the society'], ['documents', 'doc', 'Documents', 'Find a flat’s papers'], ['notices', 'megaphone', 'Notices', 'What owners have been told']]
      }[r] || [];
      // One to-do list, soonest first. Items waiting on this person now come before anything with a date.
      const todo = [], days = (d) => Math.round((new Date(d) - new Date()) / 864e5);
      const add = (href, title, sub, due, urgent) => todo.push({ href, title, sub, due, urgent });
      if (r === 'treasurer' || r === 'chair') fl.forEach(b => add('bill-' + b.id, b.vendor + ', ' + U.inr(b.amount), MS.plainFlag(b.flag), null, true));
      if (r === 'treasurer') { const n = q.length - fl.length; if (n) add('bills', n + ' routine bill' + (n === 1 ? '' : 's') + ' to approve', 'Within the usual range', null, false); }
      if (r === 'secretary' || r === 'chair') oq.forEach(x => { const mt = S.registerMatch(x); add('owners', x.name + ', flat ' + x.flat, (mt.ok ? 'Matches the owner register' : 'Does not match the register: check the papers') + '. Waiting since ' + U.date(x.at, { day: 'numeric', month: 'short' }), null, !mt.ok); });
      if (r === 'office') q.forEach(b => add('bill-' + b.id, b.vendor + ', ' + U.inr(b.amount), 'With the treasurer since ' + U.date(b.date, { day: 'numeric', month: 'short' }), null, false));
      if (r !== 'treasurer') L.forEach(l => add('doc-' + l.doc.id, 'Renew: ' + l.doc.title, 'Valid until ' + U.date(l.doc.expires), l.doc.expires, l.days < 60));
      if (nx) add(r === 'chair' ? 'console-' + nx.id : 'meeting-' + nx.id, nx.title, U.dateTime(nx.when), nx.when, false);
      if ((r === 'secretary' || r === 'chair') && !MS.media.has(soc.photos && soc.photos.cover)) add('society-' + soc.id, 'Add photos of the society', 'Owners abroad see their building on the home screen', '9999-12-31', false);
      todo.sort((x, y) => (x.due ? 1 : 0) - (y.due ? 1 : 0) || (y.urgent - x.urgent) || String(x.due).localeCompare(String(y.due)));
      const when = (it) => !it.due ? 'Now' : it.due.startsWith('9999') ? 'Any time' : (d => d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : d < 21 ? 'In ' + d + ' days' : U.date(it.due, { day: 'numeric', month: 'short' }))(days(it.due));
      const list = todo.map(it => '<a class="todo' + (it.urgent ? ' urgent' : '') + '" href="#' + it.href + '"><span class="when">' + esc(when(it)) + '</span><span class="what"><b>' + esc(it.title) + '</b><small>' + esc(it.sub) + '</small></span><span class="go" aria-hidden="true">' + I('chev') + '</span></a>').join('');
      return '<div class="page">' + U.head('Today', esc(soc.name) + '. ' + esc(MS.ROLES[r].label) + ' view, ' + esc(S.person(soc, r)) + '.') +
        '<section class="panel pad todo-panel"><h2>To do, soonest first</h2>' + (todo.length ? '<nav class="todos">' + list + '</nav>' : U.empty('check', 'All clear', 'Nothing is waiting for you right now.')) + '</section>' +
        (A.length ? '<nav class="shortcuts" aria-label="Shortcuts">' + A.map(a => '<a class="btn btn-ghost btn-sm" href="#' + a[0] + '">' + esc(a[2]) + '</a>').join('') + '</nav>' : '') +
        '</div>';
    }
  };

  /* ---------- BILL QUEUE ---------- */
  const billRow = (b) => '<li><a class="bill' + (b.flag && b.status === 'pending' ? ' flagged' : '') + '" href="#bill-' + b.id + '"><div><b>' + esc(b.vendor) + '</b><br><small class="faint">' + esc(U.cat(b.cat)) + '. ' + esc(b.inv) + '. ' + esc(U.date(b.date)) + '</small></div><div><div class="amt num">' + U.inr(b.amount) + '</div><div style="text-align:right;margin-top:4px">' + U.chip(b.status) + '</div></div>' +
    (b.flag && b.status === 'pending' ? '<div class="why">' + I('flag') + '<span><b>' + esc(b.flag.title) + '.</b> ' + esc(b.flag.detail) + '</span></div>' : '') + '</a></li>';

  /* Treasurer approval queue: flagged bills first, each with the reason, the attachment and inline decisions */
  const priority = (soc) => S.queue(soc).filter(b => b.flag).sort((x, y) => (y.amount - y.flag.expected) - (x.amount - x.flag.expected)).map(b => b.id);
  MS.billCard = (b, rank) => {
    const flagged = b.flag && b.status === 'pending', isT = role() === 'treasurer';
    const ratio = b.hist && b.hist[1] ? b.amount / b.hist[1] : 0;
    const file = esc(b.inv.replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+$/, '')) + '.pdf';
    let decided = '';
    if (b.status !== 'pending') { const d = S.decisionsFor(b.id).slice(-1)[0]; decided = '<div class="acard-done" style="' + (b.status === 'hold' ? 'color:var(--warn)' : 'color:var(--ok)') + '">' + I(b.status === 'hold' ? 'pause' : 'check') + '<span>' + (b.status === 'hold' ? 'On hold' : 'Approved') + (d ? ' by ' + esc(d.by.split(',')[0]) + ', ' + esc(U.dateTime(d.at)) : '') + (d && d.note ? '. “' + esc(d.note) + '”' : '') + '</span></div>'; }
    return '<article class="acard' + (flagged ? ' flagged' : '') + '">' +
      (flagged ? '<header class="acard-strip">' + I('flag') + 'Needs a second look</header>' : '') +
      '<div class="acard-body"><div class="acard-top"><div><span class="eyebrow">' + esc(U.cat(b.cat)) + '</span><h3>' + esc(b.vendor) + '</h3><small>' + esc(b.lines[0][0]) + '</small></div><div class="pay"><small>Payable</small><b class="num">' + U.inr(b.amount) + '</b></div></div>' +
      (flagged ? '<div class="callout bad">' + I('info') + '<div><b>' + esc(b.flag.title) + '</b><p>' + esc(b.flag.detail) + '</p></div></div>'
        : b.status === 'pending' ? '<div class="callout ok">' + I('check') + '<div><b>Within the usual range</b><p>' + (ratio ? ratio.toFixed(1) + ' times the 3-month average of ' + U.inr(b.hist[1]) + '.' : 'No earlier bills to compare with.') + '</p></div></div>' : '') +
      '<div class="acard-meta">' + I('today') + 'Received ' + esc(U.date(b.date)) + ' · #' + esc(b.inv) + '</div>' +
      '<a class="att" href="#bill-' + b.id + '">' + I('file') + '<span>' + file + '</span><small>' + (MS.media.has(b.scan) ? 'Photo' : 'Scan') + '</small><span class="go">Inspect</span></a>' +
      (b.status === 'pending' ? (isT ? '<div class="acard-actions"><button class="btn btn-soft" data-act="decide" data-id="' + b.id + '" data-a="hold">' + I('pause') + 'On hold</button><button class="btn btn-primary" data-act="decide" data-id="' + b.id + '" data-a="approve">' + I('check') + 'Approve ' + U.inr(b.amount) + '</button></div>' : '<p class="faint">Waiting for the treasurer.</p>') : decided) +
      '</div></article>';
  };
  // One row per bill: who, how much, what is usual, what the check found, and the decision.
  // Red is used only for the amount in question; the reason is one plain line.
  MS.billRow = (b) => {
    const isT = role() === 'treasurer', flagged = b.flag && b.status === 'pending';
    const usual = b.hist && b.hist[1] ? U.inr(b.hist[1]) : '—';
    const check = flagged ? '<b>' + esc(MS.plainFlag(b.flag)) + '</b>' : b.status === 'pending' ? '<span class="muted">' + (b.hist && b.hist[1] ? 'Within the usual range' : 'Nothing earlier to compare with') + '</span>' : '';
    let act;
    if (b.status === 'pending') act = isT ? '<div class="q-acts"><button class="btn btn-ghost btn-sm" data-act="decide" data-id="' + b.id + '" data-a="hold">Hold</button><button class="btn btn-primary btn-sm" data-act="decide" data-id="' + b.id + '" data-a="approve">Approve</button></div>' : '<span class="muted">Waiting for the treasurer</span>';
    else { const d = S.decisionsFor(b.id).slice(-1)[0]; act = '<span class="' + (b.status === 'hold' ? 'q-hold' : 'q-ok') + '">' + (b.status === 'hold' ? 'On hold' : 'Approved') + '</span>' + (d ? '<small>' + esc(d.by.split(',')[0]) + ', ' + esc(U.date(d.at, { day: 'numeric', month: 'short' })) + '</small>' : ''); }
    return '<tr class="' + (flagged ? 'q-flag' : '') + '"><td data-label="Bill"><a href="#bill-' + b.id + '"><b>' + esc(b.vendor) + '</b></a><small>' + esc(U.cat(b.cat)) + '. Invoice ' + esc(b.inv) + ', received ' + esc(U.date(b.date, { day: 'numeric', month: 'short' })) + '</small></td>' +
      '<td data-label="Amount" class="num r">' + (flagged ? '<span class="q-bad">' + U.inr(b.amount) + '</span><small>Expected ' + U.inr(b.flag.expected) + '</small>' : U.inr(b.amount)) + '</td>' +
      '<td data-label="Usual" class="num r muted">' + usual + '</td>' +
      '<td data-label="Check">' + check + '</td>' +
      '<td data-label="Decision" class="q-dec">' + act + '</td></tr>';
  };
  // Short, plain reasons for the queue; the full explanation stays on the bill page.
  MS.plainFlag = (f) => ({ attendance: 'More shifts billed than the attendance register shows', jump: 'About double the usual amount', advance: 'The advance already paid was not deducted' })[f.kind] || f.title;
  R.bills = {
    title: () => 'Bill queue',
    render() {
      const soc = S.soc(), q = S.queue(soc), pr = priority(soc), f = MS.session.billFilter || 'all';
      const flagged = q.filter(b => b.flag), routine = q.filter(b => !b.flag);
      const decided = S.bills(soc).filter(b => b.status !== 'pending').sort((a, b) => b.date.localeCompare(a.date));
      const rank = b => { const i = pr.indexOf(b.id); return i < 0 ? 99 : i; };
      const list = (f === 'review' ? flagged : f === 'routine' ? routine : f === 'decided' ? decided : q).slice().sort((x, y) => f === 'decided' ? 0 : rank(x) - rank(y));
      const total = q.reduce((s, b) => s + b.amount, 0);
      const pill = (k, label, n) => '<button aria-pressed="' + (f === k) + '" data-act="billfilter" data-k="' + k + '">' + label + ' <span class="n">' + n + '</span></button>';
      const lede = q.length ? q.length + ' bill' + (q.length === 1 ? '' : 's') + ' worth ' + U.inr(total) + ' ' + (q.length === 1 ? 'is' : 'are') + ' waiting for ' + (role() === 'treasurer' ? 'you' : 'the treasurer') + '. ' + (flagged.length ? flagged.length + ' need' + (flagged.length === 1 ? 's' : '') + ' a second look.' : 'None look unusual.') : 'Nothing is waiting.';
      return '<div class="page"><div class="pg-head"><h1>Bill queue</h1><p class="lede">' + esc(lede) + ' Open a bill to see its comparison, contract and scan. The check only flags; you decide.</p></div>' +
        (role() === 'office' ? '<a class="btn btn-primary" style="margin-bottom:16px" href="#upload">' + I('upload') + 'Upload a bill</a>' : '') +
        '<div class="fpills" role="group" aria-label="Filter bills">' + pill('all', 'Waiting', q.length) + pill('review', 'Second look', flagged.length) + pill('routine', 'Routine', routine.length) + pill('decided', 'Decided', decided.length) + '</div>' +
        (list.length ? '<div class="panel q-panel"><table class="q-table"><thead><tr><th>Bill</th><th class="r">Amount</th><th class="r">Usual</th><th>Check</th><th>' + (f === 'decided' ? 'Decision' : '') + '</th></tr></thead><tbody>' + list.map(MS.billRow).join('') + '</tbody></table></div>'
          : '<div class="panel">' + U.empty('check', f === 'decided' ? 'No decisions yet' : 'Nothing waiting here', f === 'decided' ? 'Approved and held bills appear here.' : 'New bills from the office appear here after their automatic check.') + '</div>') + '</div>';
    }
  };

  /* ---------- BILL DETAIL (shared: owners see it read-only) ---------- */
  R['bill-'] = {
    title: () => 'Bill',
    render(id) {
      const b = S.bill(id); if (!b) return MS.notFound();
      const soc = S.soc(b.soc), isT = role() === 'treasurer', hist = S.decisionsFor(b.id);
      const backTo = ['treasurer', 'chair', 'office'].includes(role()) ? 'bills' : 'money';
      let cmp = '';
      const gst = (b.tax && b.tax.gst) || 0, withGst = (n) => Math.round(n * (1 + gst / 100));
      if (b.flag && b.flag.kind === 'advance') {
        const adv = b.flag.advance || 0;
        cmp = '<div class="compare"><div class="cmp-row"><span>Quoted in August</span><span class="muted">MC approval, job JC-0817</span><span class="num">' + U.inr(b.amount) + '</span></div><div class="cmp-row"><span>Advance paid</span><span class="muted">12 Sep, payment P-0912</span><span class="num">−' + U.inr(adv) + '</span></div><div class="cmp-row this"><span>This bill asks for</span><span style="color:var(--bad)">Full amount, no deduction</span><span class="num" style="color:var(--bad)">' + U.inr(b.amount) + '</span></div><div class="cmp-row this"><span>Expected payable</span><span></span><span class="num" style="color:var(--ok)">' + U.inr(b.flag.expected) + '</span></div></div>';
      } else if (b.flag && b.flag.kind === 'attendance') {
        const l = b.lines[0], billed = l[1], reg = b.flag.register || billed, rate = l[2];
        cmp = '<div class="compare"><div class="cmp-row"><span>Shifts billed</span>' + U.meter(100, 'bad') + '<span class="num">' + billed + '</span></div><div class="cmp-row"><span>Attendance register</span>' + U.meter(reg / billed * 100) + '<span class="num">' + reg + '</span></div><div class="cmp-row this"><span>Difference</span><span class="muted">' + (billed - reg) + ' shifts × ₹' + rate.toLocaleString('en-IN', { minimumFractionDigits: 2 }) + (gst ? ', plus GST' : '') + '</span><span class="num" style="color:var(--bad)">' + U.inr(b.amount - b.flag.expected) + '</span></div><div class="cmp-row this"><span>Expected payable</span><span></span><span class="num" style="color:var(--ok)">' + U.inr(b.flag.expected) + '</span></div></div>';
      } else if (!b.hist || !b.hist[1]) {
        cmp = '<div class="compare"><p class="muted">No earlier bills in this category to compare with. The treasurer checks it against the quotation or contract.</p></div>';
      } else {
        const rows = [['This bill', b.amount, b.flag ? 'bad' : ''], ['Last month', b.hist[0], 'pending'], ['3-month average', b.hist[1], 'pending'], ['Last year, same month', b.hist[2], 'pending']];
        const mx = Math.max.apply(null, rows.map(x => x[1]).concat([1]));
        cmp = '<div class="compare">' + rows.map((x, i) => '<div class="cmp-row' + (i === 0 ? ' this' : '') + '"><span>' + x[0] + '</span>' + U.meter(x[1] / mx * 100, x[2]) + '<span class="num">' + U.inr(x[1]) + '</span></div>').join('') + '<p class="faint">' + (b.hist[1] ? 'This bill is ' + (b.amount / b.hist[1]).toFixed(1) + ' times the 3-month average.' : '') + '</p></div>';
      }
      const paper = '<div class="paper" aria-label="Scanned bill"><div class="paper-h"><div><h4>' + esc(b.vendor) + '</h4><small>' + (gst ? 'Tax invoice ' : 'Invoice ') + esc(b.inv) + (gst ? '<br>GSTIN 29' + MS.fakeGstin(b.vendor) : '') + '</small></div><div style="text-align:right"><small>Date ' + esc(U.date(b.date)) + '</small><br><small>To: ' + esc(soc.name) + ' Owners’ Association</small></div></div>' +
        '<table>' + b.lines.map((l, i) => '<tr' + (b.flag && b.flag.hl === i ? ' class="hl"' : '') + '><td>' + esc(l[0]) + (l[1] > 1 ? '<br><small>' + l[1].toLocaleString('en-IN') + ' × ₹' + l[2].toLocaleString('en-IN', Number.isInteger(l[2]) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</small>' : '') + '</td><td class="r">' + U.paise(l[1] * l[2]) + '</td></tr>').join('') + MS.taxRows(b) + '</table>' + MS.signOff(b) + '<span class="stamp">Received ' + esc(U.date(b.date, { day: 'numeric', month: 'short' })) + '</span></div>';
      const histHtml = hist.length ? '<ul class="rows">' + hist.map(d => '<li class="row" style="cursor:default;padding-inline:0;align-items:flex-start"><div class="row-ico" style="' + (d.act === 'hold' ? 'color:var(--warn);background:var(--warn-bg)' : 'color:var(--ok);background:var(--ok-bg)') + '">' + I(d.act === 'hold' ? 'pause' : 'check') + '</div><div class="row-main"><b>' + (d.act === 'hold' ? 'Put on hold' : 'Approved') + (d.reverses ? ' (replaces the earlier decision)' : '') + '</b><small>' + esc(d.by) + ', ' + esc(U.dateTime(d.at)) + '</small>' + (d.note ? '<p style="margin-top:4px">“' + esc(d.note) + '”</p>' : '') + '</div></li>').join('') + '</ul>' : '';
      let act = '';
      if (isT && b.status === 'pending') act = '<div class="cluster"><button class="btn btn-primary" style="flex:1 1 140px" data-act="decide" data-id="' + b.id + '" data-a="approve">' + I('check') + 'Approve</button><button class="btn btn-hold" style="flex:1 1 140px" data-act="decide" data-id="' + b.id + '" data-a="hold">' + I('pause') + 'Hold</button></div><p class="faint" style="margin-top:10px">Your decision is recorded with your name and the time, and owners can see it.</p>';
      else if (isT) act = '<button class="btn btn-ghost btn-block" data-act="decide" data-id="' + b.id + '" data-a="' + (b.status === 'hold' ? 'approve' : 'hold') + '" data-rev="1">' + I('swap') + (b.status === 'hold' ? 'Release and approve' : 'Put on hold') + '</button><p class="faint" style="margin-top:10px">Decisions are never edited. A change is recorded as a new entry.</p>';
      else if (b.status === 'pending') act = '<p class="muted">Waiting for the treasurer.</p>';
      return '<div class="page">' + U.head(b.vendor, esc(U.cat(b.cat)) + '. Invoice ' + esc(b.inv) + '. Received ' + esc(U.date(b.date)) + '.', '<div style="text-align:right"><div style="font-family:var(--font-display);font-size:var(--fs-num)" class="num">' + U.inr(b.amount) + '</div>' + U.chip(b.status) + '</div>', U.back(backTo)) +
        (b.flag && b.status !== 'approved' ? '<div class="flag-box" style="margin-bottom:20px"><h3>' + I('flag').replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:6px"') + esc(b.flag.title) + '</h3><p>' + esc(b.flag.detail) + '</p><p class="faint" style="margin-top:8px">Flagged by Bill check. Rule: ' + esc(b.flag.rule) + ' A person decides.</p>' + (b.flag.doc && role() !== 'owner' ? '<p style="margin-top:10px"><a class="srcchip" href="#doc-' + b.flag.doc + '">' + I('doc') + 'Contract</a></p>' : '') + '</div>' : '') +
        '<div class="bill-grid"><div class="stack"><section class="panel"><div class="panel-h"><h2>' + (b.flag && b.flag.kind === 'advance' ? 'Advance check' : b.flag && b.flag.kind === 'attendance' ? 'Attendance check' : 'Compared with earlier bills') + '</h2></div>' + cmp + '</section>' +
        '<section class="panel pad"><h2 style="margin-bottom:12px">Decision</h2>' + act + histHtml + (!act && !histHtml ? '<p class="faint">No decision yet.</p>' : '') + '</section></div>' +
        '<section class="panel"><div class="panel-h"><h2>' + (MS.media.has(b.scan) ? 'Bill photo' : 'Scanned bill') + '</h2></div>' + (MS.media.has(b.scan) ? '<div class="scan">' + U.photo(b.scan, { act: 'photo-open', ratio: (MS.media.meta.get(b.scan.id) || { w: 3, h: 4 }).w + ' / ' + (MS.media.meta.get(b.scan.id) || { w: 3, h: 4 }).h }) + '</div>' : paper) + '</section></div></div>';
    }
  };

  /* ---------- DECISION LOG ---------- */
  R.decisions = {
    title: () => 'Decision log',
    render() {
      const soc = S.soc(), list = S.decisions(soc);
      return '<div class="page">' + U.head('Decision log', 'Every approval and hold, newest first. Entries are never edited; a change of mind is a new entry.', '<button class="btn btn-ghost" data-act="copy-log">' + I('doc') + 'Copy for the auditor</button>') +
        '<section class="panel"><ul class="rows">' + (list.length ? list.map(d => { const b = S.bill(d.bill); return '<li><a class="row" href="#bill-' + d.bill + '" style="align-items:flex-start"><div class="row-ico" style="' + (d.act === 'hold' ? 'color:var(--warn);background:var(--warn-bg)' : 'color:var(--ok);background:var(--ok-bg)') + '">' + I(d.act === 'hold' ? 'pause' : 'check') + '</div><div class="row-main"><b>' + (d.act === 'hold' ? 'Held' : 'Approved') + ': ' + esc(b ? b.vendor : d.bill) + (b ? ', ' + U.inr(b.amount) : '') + '</b><small>' + esc(d.by) + '. ' + esc(U.dateTime(d.at)) + (d.reverses ? '. Replaces an earlier decision' : '') + '</small>' + (d.note ? '<small style="color:var(--ink-2)">“' + esc(d.note) + '”</small>' : '') + '</div></a></li>'; }).join('') : '<li>' + U.empty('log', 'No decisions yet', 'Approvals and holds are recorded here.') + '</li>') + '</ul></section></div>';
    }
  };

  /* ---------- OWNER APPROVALS ---------- */
  R.owners = {
    title: () => 'Owner approvals',
    render() {
      const soc = S.soc(), list = S.ownerQueue(soc);
      const done = MS.db.ownerQueue.filter(x => x.soc === soc.id && x.status !== 'pending');
      return '<div class="page">' + U.head('Owner approvals', 'What each person claimed, against the owner register. You approve; nothing is automatic.', '<a class="btn btn-ghost" href="#import">' + I('file') + 'Update member list</a>') +
        (list.length ? '<div class="stack">' + list.map(x => {
          const mt = S.registerMatch(x);
          return '<section class="panel"><div class="panel-h"><h2>' + esc(x.name) + '</h2>' + (mt.ok ? '<span class="chip ok">Match</span>' : '<span class="chip bad">Mismatch</span>') + '</div>' +
            '<div class="grid-2" style="padding:0 24px 16px"><div><p class="faint" style="margin-bottom:6px">Claimed</p><dl class="kv"><dt>Flat</dt><dd>' + esc(x.flat) + '</dd><dt>As</dt><dd>' + esc(x.claim) + '</dd><dt>Identity</dt><dd>' + esc(x.via) + '</dd><dt>Evidence</dt><dd>' + esc(x.evidence) + '</dd></dl></div>' +
            '<div><p class="faint" style="margin-bottom:6px">Owner register</p>' + (mt.row ? '<dl class="kv"><dt>Flat</dt><dd>' + esc(mt.row.flat) + '</dd><dt>Name</dt><dd>' + esc(mt.row.name) + '</dd><dt>Phone</dt><dd>' + esc(mt.row.phone) + '</dd><dt>Certificate</dt><dd>' + esc(mt.row.cert) + '</dd></dl>' : '<p>No entry for this flat.</p>') + '</div></div>' +
            '<div style="padding:0 24px 16px">' + U.note(esc(mt.why) + (x.note ? ' ' + esc(x.note) : ''), mt.ok ? '' : 'bad', mt.ok ? 'check' : 'flag') + '</div>' +
            '<div class="sheet-f" style="border-top:1px solid var(--rule)"><button class="btn btn-primary" data-act="owner-ok" data-id="' + x.id + '">' + I('check') + 'Approve</button><button class="btn btn-bad" data-act="owner-no" data-id="' + x.id + '">' + I('close') + 'Reject</button></div></section>';
        }).join('') + '</div>' : '<div class="panel">' + U.empty('check', 'No one is waiting', 'New sign-ups that need a check appear here.') + '</div>') +
        (done.length ? '<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Decided</h2></div><ul class="rows">' + done.map(x => '<li class="row" style="cursor:default"><div class="row-main"><b>' + esc(x.name) + ', ' + esc(x.flat) + '</b><small>' + esc(x.decidedAt ? U.dateTime(x.decidedAt) : '') + (x.note2 ? '. “' + esc(x.note2) + '”' : '') + '</small></div><span class="chip ' + (x.status === 'approved' ? 'ok' : 'bad') + '">' + (x.status === 'approved' ? 'Approved' : 'Rejected') + '</span></li>').join('') + '</ul></section>' : '') + '</div>';
    }
  };

  /* ---------- UPLOAD (bills and documents) ---------- */
  R.upload = {
    title: () => 'Upload',
    render() {
      const soc = S.soc(), r = role(), kind = r === 'secretary' ? 'doc' : (MS.session.upKind || 'bill');
      const seg = r === 'office' ? '<div class="seg" style="margin-bottom:20px" role="group" aria-label="What are you uploading"><button aria-pressed="' + (kind === 'bill') + '" data-act="upkind" data-k="bill">A bill</button><button aria-pressed="' + (kind === 'doc') + '" data-act="upkind" data-k="doc">A document</button></div>' : '';
      MS.drafts.bill = null;
      const drop = '<label class="file-drop" for="up-file">' + I('upload') + '<b>' + (kind === 'bill' ? 'Add a photo or PDF of the bill' : 'Choose a file or drop it here') + '</b><small>' + (kind === 'bill' ? 'A clear photo lets the treasurer and owners see the real bill.' : 'PDF or photo. In the demo the file stays on your device.') + '</small><span id="up-name" class="faint"></span><input id="up-file" name="file" type="file" accept=".pdf,image/*" class="sr"' + (kind === 'bill' ? ' data-act-change="photo" data-target="draft:bill"' : '') + '></label>' + (kind === 'bill' ? '<div class="slot" data-slot="draft:bill"></div>' : '');
      const bill = '<form data-form="bill" class="stack wiz"><div class="grid-2"><label class="field"><span>Vendor</span><input class="input" id="b-vendor" name="vendor" required maxlength="80" placeholder="Kavach Pest Control"></label><label class="field"><span>Category</span><select class="select" id="b-cat" name="cat">' + Object.keys(MS.CATS).map(c => '<option value="' + c + '">' + esc(MS.CATS[c][0]) + '</option>').join('') + '</select></label></div>' +
        '<div class="grid-2"><label class="field"><span>Amount (₹)</span><input class="input" id="b-amt" name="amount" required inputmode="numeric" pattern="[0-9,]+" placeholder="36,000"></label><label class="field"><span>Invoice number</span><input class="input" id="b-inv" name="inv" required maxlength="40" placeholder="KPC/2612"></label></div>' + drop +
        U.note('The bill is checked against the last 3 months before it reaches the treasurer. Bills more than 1.3 times the usual amount are flagged with the reason.') + '<button class="btn btn-primary" type="submit">' + I('send') + 'Send to the treasurer</button></form>';
      const doc = '<form data-form="doc" class="stack wiz"><label class="field"><span>Title</span><input class="input" id="d-title" name="title" required maxlength="100" placeholder="Minutes of the managing committee, 6 December"></label><div class="grid-2"><label class="field"><span>Type</span><select class="select" id="d-type" name="type"><option>Minutes</option><option>Notice</option><option>Licence</option><option>Contract</option><option>Accounts</option><option>Ownership</option><option>Other</option></select></label><label class="field"><span>Who can see it</span><select class="select" id="d-scope" name="scope"><option value="society">All owners</option><option value="committee">Committee only</option><option value="flat">One flat’s owner</option></select></label></div>' +
        '<label class="field"><span>Flat number (for one flat only)</span><input class="input" id="d-flat" name="flat" maxlength="12" placeholder="B-304"></label>' + drop +
        U.note('<b>Mask Aadhaar and PAN numbers before uploading.</b> Old scans often contain them. Files with visible ID numbers are sent back at intake.', 'warn') + '<button class="btn btn-primary" type="submit">' + I('upload') + 'Upload document</button></form>';
      return '<div class="page">' + U.head(kind === 'bill' ? 'Upload a bill' : 'Upload a document', esc(soc.name)) + seg + (kind === 'bill' ? bill : doc) + '</div>';
    }
  };

  /* ---------- PUBLISH A NOTICE ---------- */
  R['notice-new'] = {
    title: () => 'Publish a notice',
    render() {
      MS.drafts.notice = null;
      return '<div class="page">' + U.head('Publish a notice', 'Notices reach every owner and tenant. Text is cleaned before it is shown.', '', U.back('notices')) +
        '<form data-form="notice" class="stack wiz"><label class="field"><span>Title</span><input class="input" id="n-title" name="title" required maxlength="100" placeholder="Lift maintenance in Wing C on Saturday"></label><label class="field"><span>Message</span><textarea class="textarea" id="n-body" name="body" required maxlength="1200" placeholder="Say what is happening, when, and what owners should do."></textarea><small>Plain text. Links and formatting are removed.</small></label>' +
        '<div class="field"><span>Photo (optional)</span><div class="slot" data-slot="draft:notice">' + MS.pickBtn('draft:notice', 'Add a photo') + '</div><small>For example, the area affected. Avoid faces and flat numbers on doors.</small></div>' +
        '<div class="cluster"><button class="btn btn-primary" type="submit">' + I('megaphone') + 'Publish</button><a class="btn btn-ghost" href="#notices">Cancel</a></div></form></div>';
    }
  };

  /* ---------- NEW PROPOSAL ---------- */
  R['proposal-new'] = {
    title: () => 'New proposal',
    render() {
      MS.drafts.proposal = [];
      return '<div class="page">' + U.head('New proposal', 'Owners see the reason, the data and the quotations before they vote.', '', U.back('proposals')) +
        '<form data-form="proposal" class="stack wiz"><label class="field"><span>What is being decided</span><input class="input" id="p-title" name="title" required maxlength="100" placeholder="Repaint the Wing A stairwells"></label>' +
        '<label class="field"><span>Why</span><textarea class="textarea" id="p-reason" name="reason" required maxlength="800" placeholder="What is wrong today, and what happens if nothing is done."></textarea></label>' +
        '<div class="grid-2"><label class="field"><span>Preferred vendor</span><input class="input" id="p-vendor" name="vendor" maxlength="80"></label><label class="field"><span>Quoted amount (₹)</span><input class="input" id="p-amt" name="amount" inputmode="numeric" pattern="[0-9,]*"></label></div>' +
        '<div class="field"><span>Site photos (optional)</span><div class="slot" data-slot="draft:proposal">' + MS.pickBtn('draft:proposal', 'Add a photo') + '</div><small>Show the problem: the broken camera, the leaking pipe, the worn floor.</small></div>' +
        '<label class="field"><span>How it is paid for</span><input class="input" id="p-fund" name="funding" required maxlength="200" placeholder="From the sinking fund. No extra charge to owners."></label>' +
        '<div class="grid-2"><label class="field"><span>Turnout needed</span><select class="select" id="p-th" name="th"><option value="50">Half of all flats</option><option value="67">Two thirds of all flats</option></select><small>Confirm the rule in your bye-laws.</small></label><label class="field"><span>Voting closes</span><input class="input" id="p-close" name="closes" type="date" required value="2026-12-13"></label></div>' +
        '<div class="cluster"><button class="btn btn-primary" type="submit">' + I('vote') + 'Open for voting</button><a class="btn btn-ghost" href="#proposals">Cancel</a></div></form></div>';
    }
  };

  /* ---------- MEETING CONSOLE ---------- */
  const TOPICS = [
    { key: 'cctv', label: 'CCTV: cost, coverage and upkeep', words: ['cctv', 'camera', 'ಕ್ಯಾಮೆರ', 'कैमर', 'parking', 'vendor', 'warranty', 'recording', 'रिकॉर्डिंग'] },
    { key: 'cauvery', label: 'Cauvery water reimbursement', words: ['cauvery', 'ಕಾವೇರಿ', 'कावेरी', 'water', 'ನೀರ', 'पानी'] },
    { key: 'stp', label: 'STP licence renewal', words: ['stp', 'licence', 'license', 'sewage', 'inspection'] }
  ];
  const LANGN = { en: 'English', kn: 'Kannada', hi: 'Hindi' };
  MS.groupQuestions = (m) => {
    const groups = TOPICS.map(x => ({ key: x.key, label: x.label, items: [] })).concat([{ key: 'other', label: 'Other questions', items: [] }]);
    m.questions.forEach(q => { const low = q[0].toLowerCase(); const g = TOPICS.find(x => x.words.some(w => low.includes(w))); groups.find(x => x.key === (g ? g.key : 'other')).items.push(q); });
    return groups.filter(g => g.items.length).sort((a, b) => b.items.length - a.items.length);
  };
  R['console-'] = {
    title: () => 'Meeting console',
    render(id) {
      const m = S.meeting(id); if (!m) return MS.notFound();
      const soc = S.soc(m.soc), quorum = Math.ceil(soc.flats * soc.quorumPct / 100), groups = MS.groupQuestions(m);
      return '<div class="page">' + U.head('Meeting console', esc(m.title) + ', ' + esc(U.dateTime(m.when)) + '. Demo of the live view.', '<button class="btn btn-gold" data-act="start-poll" data-id="' + m.id + '">' + I('vote') + 'Start a poll</button>', U.back('meeting-' + m.id)) +
        '<div class="panel" style="margin-bottom:20px"><div class="stat-row"><div><b class="num">' + m.joined + '</b><span>verified owners joined</span></div><div><b class="num">' + quorum + '</b><span>flats for quorum (' + soc.quorumPct + '%, set in society details)</span></div><div><b class="num">' + m.questions.length + '</b><span>questions typed</span></div></div><div style="padding:0 24px 20px">' + U.meter(m.joined / quorum * 100, m.joined >= quorum ? '' : 'gold') + '<p class="faint" style="margin-top:8px">' + (m.joined >= quorum ? 'Quorum reached.' : (quorum - m.joined) + ' more flats needed for quorum.') + '</p></div></div>' +
        '<section class="panel"><div class="panel-h"><h2>Top questions, grouped</h2></div><p class="panel-note">Grouped by topic, with how many people asked and in which language. Every original question stays one tap away. You choose what is answered.</p>' +
        groups.map(g => { const langs = Array.from(new Set(g.items.map(q => LANGN[q[1]] || q[1]))); const done = m.answered.includes(g.key);
          return '<div class="qgroup' + (done ? ' answered' : '') + '" open-state="0"><button data-act="qtoggle" aria-expanded="false"><span class="qn">' + g.items.length + '</span><span><b>' + esc(g.label) + '</b><span class="qlangs">' + esc(langs.join(', ')) + (done ? '. Marked answered' : '') + '</span></span>' + I('chev', 'chev') + '</button><ul hidden>' + g.items.map(q => '<li>' + esc(q[0]) + '<small>Flat ' + esc(q[2]) + ', ' + esc(LANGN[q[1]] || q[1]) + '</small></li>').join('') + (done ? '' : '<li style="background:none;padding:0"><button class="btn btn-ghost" data-act="answered" data-id="' + m.id + '" data-k="' + g.key + '">' + I('check') + 'Mark answered</button></li>') + '</ul></div>'; }).join('') + '</section></div>';
    }
  };

  /* ---------- MEMBER LIST IMPORT (CSV) ---------- */
  MS.SAMPLE_CSV = 'Flat No,Owner Name,Mobile,Type,Share Cert No,Committee Role\nC-1102,Rohan Mehta,+91 ••••• •2781,Owner,0518,\nD-101,Sunita Pai,+91 ••••• •0934,Owner,0607,\nB-702,Kiran Desai,+91 ••••• •4410,Owner,0333,\nB-702,Neha Desai,+91 ••••• •4411,Family,0333,\nE-1203,Farah Siddiqui,+971 •• ••• 2208,Owner,0790,\nA-110,Ravi Kumar,+91 ••••• •7781,Tenant,,\nA-203,Gopal Iyengar,+91 ••••• •5520,Owner,0033,Treasurer';
  const FIELD_ALIASES = { flat: ['flat', 'flat no', 'flat number', 'unit', 'apartment'], name: ['name', 'owner name', 'name of owner', 'owner', 'member name'], phone: ['phone', 'mobile', 'mobile no', 'contact', 'phone number'], type: ['type', 'member type', 'relation'], cert: ['certificate', 'share cert no', 'certificate number', 'share certificate'], role: ['committee role', 'role', 'designation'] };
  MS.mapHeaders = (hdr) => hdr.map(h => { const k = h.trim().toLowerCase(); const f = Object.keys(FIELD_ALIASES).find(f => FIELD_ALIASES[f].includes(k)); return { from: h, to: f || null }; });
  R.import = {
    title: () => 'Update member list',
    render() {
      const soc = S.soc(), st = MS.session.importPreview;
      let pv = '';
      if (st) {
        const reg = MS.db.register[soc.id] || [];
        const adds = st.rows.filter(r => !reg.find(x => x.flat.toUpperCase() === r.flat.toUpperCase() && x.phone === r.phone)).length;
        pv = '<section class="panel pad stack"><h2>Columns we recognised</h2><div class="csv-map">' + st.map.map(c => '<div><span>' + esc(c.from) + '</span>' + I('chev') + '<b>' + esc(c.to ? { flat: 'Flat', name: 'Name', phone: 'Phone', type: 'Type', cert: 'Certificate number', role: 'Committee role' }[c.to] : 'Not used') + '</b></div>').join('') + '</div>' +
          '<div class="scroll"><table class="tbl"><thead><tr><th>Flat</th><th>Name</th><th>Phone</th><th>Type</th><th>Certificate</th></tr></thead><tbody>' + st.rows.slice(0, 6).map(r => '<tr><td>' + esc(r.flat) + '</td><td>' + esc(r.name) + '</td><td class="num">' + esc(r.phone) + '</td><td>' + esc(r.type) + '</td><td>' + esc(r.cert) + '</td></tr>').join('') + '</tbody></table></div>' +
          U.note('<b>' + adds + ' new</b> and <b>' + (st.rows.length - adds) + ' updated</b> rows. Rows match on flat plus phone. Nobody is removed: people missing from the file stay in the register.') +
          '<div class="cluster"><button class="btn btn-primary" data-act="import-go">' + I('check') + 'Apply to the register</button><button class="btn btn-ghost" data-act="import-clear">Choose another file</button></div></section>';
      }
      return '<div class="page">' + U.head('Update member list', esc(soc.name) + '. Upload the society’s list in whatever columns you already use. Use fictional data in the demo.', '', U.back(role() === 'secretary' ? 'owners' : 'today')) +
        '<div class="stack wiz">' + (st ? '' : '<label class="file-drop" for="csv-file">' + I('file') + '<b>Choose a CSV file</b><small>Columns such as flat, name, phone, type, certificate number, committee role</small><input id="csv-file" type="file" accept=".csv,text/csv" class="sr" data-act-change="csv"></label><button class="btn btn-ghost" data-act="csv-sample">Use the sample file</button>') + pv + '</div></div>';
    }
  };
})();
