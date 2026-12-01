/* Owner and tenant screens: home, money, proposals, meetings, documents, notices, account. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, t = MS.t, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};
  const isCommittee = () => ['treasurer', 'secretary', 'chair', 'office'].includes(MS.session.role);

  /* split meter: approved solid, on hold hatched, pending light */
  const split = (c, max) => '<div class="meter split">' +
    (c.approved ? '<i data-w="' + (c.approved / max * 100).toFixed(2) + '"></i>' : '') +
    (c.held ? '<i class="hold" data-w="' + (c.held / max * 100).toFixed(2) + '"></i>' : '') +
    (c.pending ? '<i class="pending" data-w="' + (c.pending / max * 100).toFixed(2) + '"></i>' : '') + '</div>';

  MS.spendRows = (soc, m) => {
    const cats = S.byCategory(soc, m), mo = S.month(soc, m);
    if (!cats.length) return U.empty('bill', 'No bills recorded yet', 'Bills appear here once the office uploads them.');
    const max = Math.max.apply(null, cats.map(c => c.total).concat([mo.reserve]));
    return cats.map(c => '<button class="spend" data-act="cat" data-cat="' + c.cat + '" data-m="' + m + '"><span>' + esc(U.cat(c.cat)) + '</span><span class="amt">' + U.inr(c.total) + '</span>' + split(c, max) +
      (c.held ? '<small>' + esc(t('st.hold')) + ': ' + U.inr(c.held) + '</small>' : '') + '</button>').join('') +
      (mo.reserve ? '<button class="spend reserve" data-act="glance" data-k="reserve"><span>' + esc(t('home.reserve')) + '</span><span class="amt">' + U.inr(mo.reserve) + '</span>' + U.meter(mo.reserve / max * 100, 'gold') + '</button>' : '') +
      '<div class="legend"><span><i style="background:var(--brand-fill)"></i>' + esc(t('st.approved')) + '</span><span><i style="background:repeating-linear-gradient(135deg,var(--warn) 0 4px,transparent 4px 8px)"></i>' + esc(t('st.hold')) + '</span><span><i style="background:color-mix(in srgb,var(--brand-fill) 35%,transparent)"></i>' + esc(t('st.pending')) + '</span><span><i style="background:var(--gold)"></i>' + esc(t('home.reserve')) + '</span></div>';
  };

  MS.glance = (soc, m) => {
    const mo = S.month(soc, m), unsettled = mo.held + mo.pending;
    return '<dl class="glance">' +
      '<div><dt>' + esc(t('home.collected')) + '</dt><dd><button class="src" data-act="glance" data-k="collected"><span data-count="' + mo.collected + '" data-fmt="lakh">' + U.lakh(mo.collected) + '</span></button></dd><small>' + esc(t('home.collectedOf', { n: mo.paid, t: mo.flats })) + '</small></div>' +
      '<div><dt>' + esc(t('home.spent')) + '</dt><dd><button class="src" data-act="glance" data-k="bills"><span data-count="' + mo.total + '" data-fmt="lakh">' + U.lakh(mo.total) + '</span></button></dd><small>' + (unsettled ? esc(t('home.spentNote', { n: U.lakh(unsettled) })) : esc(t('st.approved'))) + '</small></div>' +
      '<div><dt>' + esc(t('home.reserve')) + '</dt><dd><button class="src" data-act="glance" data-k="reserve"><span data-count="' + mo.reserve + '" data-fmt="lakh">' + U.lakh(mo.reserve) + '</span></button></dd><small>' + esc(t('home.reserveNote')) + '</small></div></dl>';
  };

  MS.pollBlock = (p, soc, opts) => {
    const st = S.pollStats(p, soc), f = S.myFlat(soc), role = MS.session.role;
    let h = '<div class="poll-count">' + esc(t('poll.voted', { n: '§', t: st.total })).replace('§', '<b class="num">' + st.voted + '</b>') + '</div>' +
      '<div class="meter poll-meter"><i data-w="' + (st.pct * 100).toFixed(2) + '"></i><span class="mark" style="left:' + (st.needPct * 100).toFixed(2) + '%" title="needed"></span></div>' +
      '<div class="poll-meta"><span>' + esc(t('poll.needed', { n: st.needed })) + '</span><span>' + esc(st.left ? t('poll.more', { n: st.left }) : t('poll.reached')) + '</span></div>';
    if (p.status === 'closed') {
      const v = st.voted || 1;
      h += '<div class="tally" style="margin-top:16px">' + ['yes', 'no', 'abstain'].map(k => '<div class="tally-row"><span>' + esc(t('poll.' + k)) + '</span>' + U.meter(p.tally[k] / v * 100, k === 'yes' ? '' : k === 'no' ? 'bad' : 'pending') + '<span class="num">' + p.tally[k] + '</span></div>').join('') + '</div>';
    } else if (p.myVote) {
      h += '<div class="voted" style="margin-top:16px">' + U.seal() + '<div><b>' + esc(t('poll.done', { f: f ? f.flat : '' })) + '</b><br><small>' + esc(t('poll.' + p.myVote)) + (p.myVoteAt ? ', ' + U.dateTime(p.myVoteAt) : '') + '. Results show when voting closes.</small></div></div>';
    } else if (role === 'owner' && f) {
      h += '<form data-form="vote" data-id="' + p.id + '"><fieldset style="border:0;padding:0;margin:0"><legend class="sr">' + esc(t('prop.poll')) + '</legend><div class="choices">' +
        ['yes', 'no', 'abstain'].map(k => '<label class="choice"><input type="radio" name="v" value="' + k + '" required> ' + esc(t('poll.' + k)) + '</label>').join('') +
        '</div></fieldset><button class="btn btn-primary btn-block" type="submit">' + I('vote') + esc(t('poll.cast')) + '</button></form>';
    } else if (role === 'tenant') {
      h += '<p class="faint" style="margin-top:12px">' + esc(t('poll.tenant')) + '</p>';
    }
    if (!opts || !opts.noNote) h += '<p class="faint" style="margin-top:14px">' + esc(t('poll.advisory')) + '</p>';
    return h;
  };

  const meetingCard = (m) => {
    const d = new Date(m.when);
    return '<a class="row" href="#meeting-' + m.id + '" style="padding-block:16px"><div class="row-ico" style="width:56px;height:60px;display:grid;align-content:center;background:var(--info-bg)"><b style="font-family:var(--font-display);font-weight:400;font-size:var(--fs-lg);line-height:1">' + d.getDate() + '</b><small style="font-size:var(--fs-xs)">' + esc(U.date(m.when, { month: 'short' })) + '</small></div>' +
      '<div class="row-main"><b>' + esc(m.title) + '</b><small>' + esc(U.date(m.when, { weekday: 'long' })) + ', ' + esc(U.time(m.when)) + '. ' + esc(m.where) + '</small></div>' + I('chev', 'chev') + '</a>';
  };
  const noticeRows = (list) => list.map(n => '<a class="row" href="#notice-' + n.id + '"><div class="row-main"><b>' + esc(n.title) + '</b><small>' + esc(U.date(n.date)) + '</small></div>' + (MS.media.has(n.photo) ? U.photo(n.photo, { cls: 'thumb' }) : '') + I('chev', 'chev') + '</a>').join('');

  /* Site photos on a proposal: a native scroller; the president can add more */
  MS.sitePhotos = (p) => {
    const list = (p.photos || []).filter(r => MS.media.has(r)), chair = MS.session.role === 'chair';
    if (!list.length && !chair) return '';
    return '<section class="panel pad"><div class="cluster" style="justify-content:space-between;margin-bottom:12px"><h2>Site photos</h2>' + (chair ? MS.pickBtn('prop:' + p.id, 'Add a site photo') : '') + '</div>' +
      (list.length ? '<div class="gallery-wrap"><div class="gallery" tabindex="0" aria-label="Site photos, use arrow keys to move">' + list.map(r => U.photo(r, { act: 'photo-open', caption: true })).join('') + '</div>' +
        (list.length > 1 ? '<div class="gallery-nav"><button class="icon-btn" data-act="gal" data-d="-1" aria-label="Previous photo">' + I('back') + '</button><button class="icon-btn" data-act="gal" data-d="1" aria-label="Next photo">' + I('chev') + '</button></div>' : '') + '</div>'
        : '<p class="faint">Photos of the problem help owners who can’t see it in person decide.</p>') + '</section>';
  };
  /* Photo picker used in forms and panels */
  MS.pickBtn = (target, label) => '<label class="pick">' + I('upload') + '<span>' + esc(label) + '</span><input type="file" accept="image/*" data-act-change="photo" data-target="' + target + '" aria-label="' + esc(label) + '"></label>';
  MS.docThumb = (d) => '<span class="thumb-doc" aria-hidden="true"><i></i><i></i>' + (d.masked ? '<i class="m"></i>' : '<i></i>') + '<i class="s"></i><i></i><i class="s"></i></span>';

  /* Plum statement card: the month's money, every figure opens its source */
  // The month's money as one sentence. Every amount is a link to the bills or entries behind it.
  MS.heroMoney = (soc, m) => {
    const mo = S.month(soc, m);
    const src = (k, v) => '<button class="src" data-act="glance" data-k="' + k + '">' + U.lakh(v) + '</button>';
    const line = esc(t('home.sentence', { m: U.monthName(m), n: mo.paid, t: mo.flats, c: '\u0001', b: '\u0002', r: '\u0003' }))
      .replace('\u0001', src('collected', mo.collected)).replace('\u0002', src('bills', mo.total)).replace('\u0003', src('reserve', mo.reserve));
    const res = esc(t('home.reservesNow', { r: '\u0001' })).replace('\u0001', '<button class="src" data-act="glance" data-k="reserve">' + U.lakh(soc.reserves) + '</button>');
    return '<section class="hero-card money-sentence"><h2 class="sr-only">' + esc(t('home.money', { m: U.monthName(m) })) + '</h2><p class="sentence">' + line + '</p><p class="sub">' + res + ' ' + esc(t('home.tap')) + '</p></section>';
  };
  const daysTo = d => Math.max(0, Math.round((new Date(d) - new Date()) / 864e5));

  /* ---------- HOME ---------- */
  R.home = {
    band: true, title: () => t('nav.home'),
    render() {
      const soc = S.soc(), role = MS.session.role, f = S.myFlat(soc);
      if (role === 'tenant') return R.notices.render(true);
      if (!f) return MS.joinPending(soc);
      const m = S.latestMonth(soc), mName = U.monthName(m);
      const hr = new Date().getHours(), greet = t(hr < 12 ? 'greet.m' : hr < 17 ? 'greet.a' : 'greet.e');
      const p = S.proposals(soc).find(x => x.status === 'open');
      const nx = S.nextMeeting(soc), q = S.queue(soc), fl = q.filter(b => b.flag).length;
      const st = MS.db.statement[soc.id + ':' + f.flat] || [];
      const dues = Math.max(0, st.filter(e => e.kind === 'invoice').reduce((a, e) => a + e.amount, 0) - st.filter(e => e.kind === 'receipt').reduce((a, e) => a + e.amount, 0));
      const hasPhoto = MS.media.has(soc.photos && soc.photos.cover);
      const need = (href, title, sub, attn) => '<a href="#' + href + '"' + (attn ? ' class="attn"' : '') + '><b>' + esc(title) + '</b><small>' + esc(sub) + '</small><span class="go" aria-hidden="true">' + I('chev') + '</span></a>';
      const kpi = (href, act, icon, value, label, tag) => '<' + (href ? 'a href="#' + href + '"' : 'button data-act="glance" data-k="' + act + '"') + ' class="kpi"><div class="kpi-top"><span class="kpi-ico">' + I(icon) + '</span>' + tag + '</div><b class="num">' + value + '</b><span>' + esc(label) + '</span></' + (href ? 'a' : 'button') + '>';
      // No cover photo: the neighbourhood walk (js/walk.js) with the wake glyphs behind it, else the drawn towers
      const walk = !hasPhoto && S.near(soc) && soc.near.showOnBand ? U.walkScene(soc) : '';
      const bandCls = hasPhoto ? 'has-photo' : walk ? 'walk-band' : 'drawn';
      const media = hasPhoto ? U.photo(soc.photos.cover, { eager: true }) : '';
      return '<section class="band ' + bandCls + '"><div class="band-media" aria-hidden="' + (hasPhoto ? 'false' : 'true') + '">' + media + '</div>' + (hasPhoto ? U.credit(soc.photos.cover, 'on-band') : '') +
        '<div class="band-in">' + U.crest(soc, 60) + '<div><h1>' + esc(soc.name) + '</h1><p>' + esc(soc.city) + '. ' + soc.flats + ' flats in ' + soc.wings.length + ' wing' + (soc.wings.length > 1 ? 's' : '') + '</p></div></div>' +
        (walk ? '<div class="band-walk">' + walk + '</div>' : '') + '</section>' +
        '<div class="page home"><div class="home-grid lift"><div class="stack">' +
        '<section class="panel pad needs-panel o-greet"><h2>' + esc(t('home.hi', { name: MS.db.me.name.split(' ')[0], f: f.flat })) + '</h2><p class="muted">' + esc(t('home.needs')) + '</p><nav class="needs">' +
          need('statement', dues ? t('home.due', { a: U.inr(dues) }) : t('home.nothingDue'), t('home.stmt'), !!dues) +
          (p ? need('proposal-' + p.id, t('home.voteRow', { p: p.title }), p.myVote ? t('home.voted') : t('home.ends', { n: daysTo(p.closes) }), !p.myVote) : '') +
          (nx ? need('meeting-' + nx.id, nx.title, U.date(nx.when, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + U.time(nx.when) + (nx.where ? '. ' + nx.where : ''), false) : '') +
          need('money', t('home.billsRow', { n: q.length }), fl ? t('home.second', { n: fl }) : t('home.noneSecond'), fl > 0) +
          (S.notices(soc)[0] ? need('notice-' + S.notices(soc)[0].id, t('home.noticeRow', { t: S.notices(soc)[0].title }), U.date(S.notices(soc)[0].date), false) : '') +
        '</nav></section>' +
        MS.heroMoney(soc, m).replace('class="hero-card money-sentence"', 'class="hero-card money-sentence o-hero"') +
        '</div><div class="stack">' +
        (p ? '<section class="panel pad poll-card o-poll"><p class="muted">' + esc(t('home.poll')) + ', ' + esc(t('home.ends', { n: daysTo(p.closes) }).toLowerCase()) + '</p><h2><a href="#proposal-' + p.id + '" style="color:inherit;text-decoration:none">' + esc(p.title) + '</a></h2>' +
          MS.pollBlock(p, soc, { noNote: true }).replace(/<form[\s\S]*<\/form>/, '<a class="btn btn-primary btn-block" style="margin-top:16px" href="#proposal-' + p.id + '">' + esc(p.myVote ? t('c.open') : t('poll.castFlat', { f: f.flat })) + '</a>') + '</section>' : '') +
        '<section class="panel o-notices wide-only"><div class="panel-h"><h2>' + esc(t('home.notices')) + '</h2><a href="#notices">' + esc(t('home.all')) + '</a></div><div class="rows">' + noticeRows(S.notices(soc).slice(0, 3)) + '</div></section>' +
        '</div></div></div>';
    }
  };

  // The month as a page of the society's books: money in, money out, a running balance and who checked each line
  MS.ledger = (soc, m) => {
    const mo = S.month(soc, m), end = m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0');
    const paid = mo.bills.filter(b => b.status === 'approved').map(b => ({ b, d: (S.decisionsFor(b.id).filter(x => x.act === 'approve').slice(-1)[0] || {}) }));
    const rows = [{ date: m + '-05', text: t('led.collected', { n: mo.paid, t: mo.flats }), inn: mo.collected, chk: t('led.bank'), act: 'glance', k: 'collected' }];
    if (mo.other) rows.push({ date: m + '-15', text: mo.other.label, inn: mo.other.amount, chk: t('led.bank'), act: 'glance', k: 'other' });
    paid.sort((x, y) => (x.d.at || x.b.date).localeCompare(y.d.at || y.b.date)).forEach(({ b, d }) => rows.push({ date: (d.at || b.date).slice(0, 10), text: U.cat(b.cat) + ', ' + b.vendor, sub: (/meter|connection/i.test(b.inv) ? '' : 'Invoice ') + b.inv, out: b.amount, chk: d.by ? d.by.split(',')[0].split(' ').map(w => w[0]).join('').replace('.', '') : '✓', href: 'bill-' + b.id }));
    if (mo.reserve) rows.push({ date: end, text: t('led.reserve'), out: mo.reserve, chk: 'MC', act: 'glance', k: 'reserve' });
    rows.sort((x, y) => x.date.localeCompare(y.date));
    let bal = 0, tin = 0, tout = 0;
    const tr = rows.map(r => {
      bal += (r.inn || 0) - (r.out || 0); tin += r.inn || 0; tout += r.out || 0;
      const cell = r.href ? '<a href="#' + r.href + '">' + esc(r.text) + '</a>' : r.act ? '<button class="src" data-act="' + r.act + '" data-k="' + r.k + '">' + esc(r.text) + '</button>' : esc(r.text);
      return '<tr><td class="l-date">' + esc(U.date(r.date, { day: 'numeric', month: 'short' })) + '</td><td class="l-part">' + cell + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</td><td class="num r">' + (r.inn ? U.inr(r.inn) : '') + '</td><td class="num r">' + (r.out ? U.inr(r.out) : '') + '</td><td class="num r l-bal' + (bal < 0 ? ' neg' : '') + '">' + (bal < 0 ? '−' : '') + U.inr(Math.abs(bal)) + '</td><td class="l-chk"><span class="tick" title="' + esc(r.chk) + '">✓</span> ' + esc(r.chk) + '</td></tr>';
    }).join('');
    const waiting = mo.bills.filter(b => b.status !== 'approved');
    return '<section class="panel ledger"><div class="panel-h"><h2>' + esc(t('led.title', { m: U.monthName(m) })) + '</h2></div><p class="panel-note">' + esc(t('led.note')) + '</p>' +
      '<div class="ledger-scroll"><table class="ledger-t"><thead><tr><th class="l-date">' + esc(t('led.date')) + '</th><th>' + esc(t('led.part')) + '</th><th class="r">' + esc(t('led.in')) + '</th><th class="r">' + esc(t('led.out')) + '</th><th class="r">' + esc(t('led.bal')) + '</th><th class="l-chk">' + esc(t('led.chk')) + '</th></tr></thead><tbody>' + tr +
      '</tbody><tfoot><tr><td class="l-date"></td><td>' + esc(t('led.total')) + '</td><td class="num r">' + U.inr(tin) + '</td><td class="num r">' + U.inr(tout) + '</td><td class="num r l-bal' + (bal < 0 ? ' neg' : '') + '">' + (bal < 0 ? '−' : '') + U.inr(Math.abs(bal)) + '</td><td class="l-chk"></td></tr></tfoot></table></div>' +
      (waiting.length ? '<p class="panel-note"><a href="#' + (['treasurer', 'chair', 'office'].includes(MS.session.role) ? 'bills' : 'money') + '" data-act="glance" data-k="bills">' + esc(t('led.waiting', { n: waiting.length, a: U.inr(waiting.reduce((x, b) => x + b.amount, 0)) })) + '</a></p>' : '') + '</section>';
  };

  /* ---------- MONEY ---------- */
  R.money = {
    title: () => t('nav.money'),
    render() {
      const soc = S.soc(), m = S.latestMonth(soc), mName = U.monthName(m);
      const months = (MS.db.months[soc.id] || []).map(x => S.month(soc, x.m));
      const max = Math.max.apply(null, months.map(x => Math.max(x.collected, x.total, x.billed)).concat([1]));
      const trend = months.map(x => '<div class="tally-row" style="grid-template-columns:3.2em minmax(0,1fr) 6.2em"><span>' + esc(U.monthShort(x.m)) + '</span><div style="display:grid;gap:4px">' + U.meter(x.collected / max * 100) + U.meter(x.total / max * 100, 'gold') + '</div><span class="num" style="text-align:right;font-size:var(--fs-xs);line-height:1.35">' + (x.collected / 1e5).toFixed(2) + 'L' + '<br>' + (x.total / 1e5).toFixed(2) + 'L' + '</span></div>').join('');
      const f = S.myFlat(soc);
      return '<div class="page">' + U.head(t('nav.money'), esc(soc.name) + '. ' + esc(t('home.tap'))) +
        '<div style="margin-bottom:24px">' + MS.heroMoney(soc, m) + '</div>' + MS.ledger(soc, m) +
        '<div class="home-grid"><section class="panel"><div class="panel-h"><h2>' + esc(t('home.where', { m: mName })) + '</h2></div>' + MS.spendRows(soc, m) + '</section>' +
        '<div class="stack"><section class="panel pad"><h2 style="margin-bottom:6px">Collections and bills</h2><p class="faint" style="margin-bottom:16px">' + esc(t('c.six')) + '. <span style="color:var(--brand)">■</span> collected <span style="color:var(--gold)">■</span> bills</p><div class="tally">' + (trend || '<p class="faint">No months recorded yet.</p>') + '</div></section>' +
        '<section class="panel pad"><h2 style="margin-bottom:6px">Reserves</h2><p style="font-family:var(--font-display);font-size:var(--fs-num)"><button class="src" data-act="glance" data-k="reserve">' + U.lakh(soc.reserves) + '</button></p><p class="faint">Sinking fund balance after ' + esc(mName) + '’s transfer. Saving for major work such as lifts, painting and pumps.</p></section>' +
        (f && MS.session.role === 'owner' ? '<a class="panel row" href="#statement" style="border-radius:var(--r-md)"><div class="row-ico">' + I('bill') + '</div><div class="row-main"><b>' + esc(t('nav.statement')) + '</b><small>' + esc(t('home.flat', { f: f.flat })) + '</small></div>' + I('chev', 'chev') + '</a>' : '') +
        '</div></div></div>';
    }
  };

  /* ---------- FLAT STATEMENT ---------- */
  R.statement = {
    title: () => t('nav.statement'),
    render() {
      const soc = S.soc(), f = S.myFlat(soc);
      if (!f) return '<div class="page">' + U.empty('bill', 'No flat yet', 'Add your flat to see its statement.', '<a class="btn btn-primary" href="#join">' + esc(t('more.add')) + '</a>') + '</div>';
      const st = (MS.db.statement[soc.id + ':' + f.flat] || []).slice().reverse();
      const inv = st.filter(e => e.kind === 'invoice').reduce((a, e) => a + e.amount, 0), rec = st.filter(e => e.kind === 'receipt').reduce((a, e) => a + e.amount, 0);
      return '<div class="page">' + U.head(t('nav.statement'), esc(t('home.flat', { f: f.flat })) + '. ' + esc(t('stmt.rate', { a: f.sqft.toLocaleString('en-IN'), r: soc.rate.toFixed(2) })), '', U.back('more')) +
        '<div class="panel pad" style="margin-bottom:20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div style="flex:1"><span class="faint">' + esc(t('stmt.dues')) + '</span><p style="font-family:var(--font-display);font-size:var(--fs-num)">' + U.inr(Math.max(0, inv - rec)) + '</p></div>' + (inv - rec <= 0 ? '<span class="chip ok">' + esc(t('stmt.none')) + '</span>' : '') + '</div>' +
        '<section class="panel"><ul class="rows">' + st.map(e => '<li><div class="row" style="cursor:default"><div class="row-ico">' + I(e.kind === 'receipt' ? 'check' : 'bill') + '</div><div class="row-main"><b>' + esc(e.label) + '</b><small>' + esc(U.date(e.date)) + '. ' + esc(e.ref) + '</small>' + (e.kind === 'receipt' ? '<button class="link-btn" data-act="receipt" data-id="' + e.id + '">' + esc(t('stmt.receipt')) + '</button>' : '') + '</div><div class="row-end num">' + (e.kind === 'receipt' ? '−' : '') + U.inr(e.amount) + '</div></div></li>').join('') + '</ul></section>' +
        '<p class="faint" style="margin-top:16px">' + esc(t('stmt.nopay')) + '</p></div>';
    }
  };

  /* ---------- PROPOSALS ---------- */
  R.proposals = {
    title: () => t('nav.proposals'),
    render() {
      const soc = S.soc(), list = S.proposals(soc).sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1));
      const canCreate = MS.session.role === 'chair';
      return '<div class="page">' + U.head(t('nav.proposals'), 'Decisions put to owners, with the reasons and data behind them.', canCreate ? '<a class="btn btn-primary" href="#proposal-new">' + I('plus') + 'New proposal</a>' : '') +
        (list.length ? '<section class="panel"><ul class="rows">' + list.map(p => { const st = S.pollStats(p, soc); return '<li><a class="row" href="#proposal-' + p.id + '" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 16px;padding-block:18px"><div class="row-main"><b>' + esc(p.title) + '</b><small>' + esc(t('poll.voted', { n: st.voted, t: st.total })) + '. ' + esc(p.status === 'open' ? t('poll.closes', { d: U.date(p.closes) }) : U.date(p.closes)) + '</small></div>' + U.chip(p.status) + '<div style="grid-column:1/-1">' + U.meter(st.pct * 100, '', st.needPct * 100) + '</div></a></li>'; }).join('') + '</ul></section>'
          : '<div class="panel">' + U.empty('vote', 'No proposals yet', 'When the committee puts a decision to owners, it appears here with its reasons and data.') + '</div>') + '</div>';
    }
  };

  R['proposal-'] = {
    title: () => t('nav.proposals'),
    render(id) {
      const p = S.proposal(id); if (!p) return MS.notFound();
      const soc = S.soc(p.soc);
      const ser = p.series;
      const mx = ser ? Math.max.apply(null, ser.data.map(d => d[1])) : 1;
      const chart = ser ? '<div class="cols" role="img" aria-label="' + esc(ser.label) + '">' + ser.data.map((d, i) => '<div><span class="v">' + d[1] + '</span><span class="colbar' + (i >= ser.data.length - 2 ? ' hi' : '') + '" data-h="' + (d[1] / mx * 100).toFixed(1) + '"></span><span>' + esc(d[0]) + '</span></div>').join('') + '</div><p class="faint" style="margin-top:10px">' + esc(ser.label) + ', ' + esc(ser.unit) + '. <a class="srcchip" href="#doc-' + ser.doc + '">' + I('doc') + 'Fault log</a></p>' : '';
      const per = p.quotes.length ? p.quotes.find(q => q.pick) || p.quotes[0] : null;
      return '<div class="page">' + U.head(p.title, esc(t('prop.by', { w: p.by, d: U.date(p.created) })), U.chip(p.status), U.back('proposals')) +
        '<div class="bill-grid"><div class="stack">' +
        '<section class="panel pad"><h2 style="margin-bottom:10px">' + esc(t('prop.why')) + '</h2><p>' + esc(p.reason) + '</p></section>' +
        MS.sitePhotos(p) +
        (chart ? '<section class="panel pad"><h2 style="margin-bottom:4px">' + esc(t('prop.data')) + '</h2>' + chart + '</section>' : '') +
        (p.quotes.length ? '<section class="panel pad"><h2 style="margin-bottom:12px">' + esc(t('prop.quotes')) + '</h2><div class="quotes">' + p.quotes.map(q => '<div class="quote' + (q.pick ? ' pick' : '') + '">' + (q.pick ? '<span class="chip brand plain">Committee’s choice</span>' : '<span class="faint">' + esc(q.vendor) + '</span>') + '<b class="num">' + U.inr(q.amount) + '</b>' + (q.pick ? '<span>' + esc(q.vendor) + '</span><br>' : '') + '<small class="muted">' + esc(q.note) + '</small></div>').join('') + '</div>' + (p.quotesDoc ? '<p style="margin-top:12px"><a class="srcchip" href="#doc-' + p.quotesDoc + '">' + I('doc') + 'All quotations</a></p>' : '') + '</section>' : '') +
        '<section class="panel pad"><h2 style="margin-bottom:10px">' + esc(t('prop.funding')) + '</h2><p>' + esc(p.funding) + '</p>' + (per ? '<p class="faint" style="margin-top:8px">Works out to ' + U.inr(per.amount / soc.flats) + ' per flat (' + U.inr(per.amount) + ' ÷ ' + soc.flats + ' flats).</p>' : '') + '</section>' +
        '</div><section class="panel pad" style="position:sticky;top:84px"><h2 style="margin-bottom:12px">' + esc(t('prop.poll')) + '</h2>' + MS.pollBlock(p, soc) + '</section></div></div>';
    }
  };

  /* ---------- MEETINGS ---------- */
  R.meetings = {
    title: () => t('nav.meetings'),
    render() {
      const soc = S.soc(), all = S.meetings(soc), up = all.filter(m => m.status === 'upcoming'), past = all.filter(m => m.status === 'done').reverse();
      const chair = MS.session.role === 'chair' || MS.session.role === 'secretary';
      return '<div class="page">' + U.head(t('nav.meetings'), 'Every meeting keeps its agenda, attendance, votes and minutes.') +
        '<div class="home-grid" style="margin-top:0"><section class="panel"><div class="panel-h"><h2>' + esc(t('st.upcoming')) + '</h2></div>' + (up.length ? up.map(meetingCard).join('') : U.empty('meet', 'Nothing scheduled', 'New meetings appear here with their agenda.')) + '</section>' +
        '<section class="panel"><div class="panel-h"><h2>' + esc(t('st.done')) + '</h2></div><div class="rows">' + (past.length ? past.map(m => '<a class="row" href="#meeting-' + m.id + '"><div class="row-main"><b>' + esc(m.title) + '</b><small>' + esc(U.date(m.when)) + '</small></div>' + (m.minutes ? '<span class="chip ok plain">Minutes</span>' : '') + I('chev', 'chev') + '</a>').join('') : U.empty('meet', 'No past meetings', 'Minutes appear here after each meeting.')) + '</div></section></div>' +
        (chair && up[0] ? '<a class="btn btn-gold" style="margin-top:20px" href="#console-' + up[0].id + '">' + I('users') + 'Open the meeting console</a>' : '') + '</div>';
    }
  };

  R['meeting-'] = {
    title: () => t('nav.meetings'),
    render(id) {
      const m = S.meeting(id); if (!m) return MS.notFound();
      const p = m.proposal ? S.proposal(m.proposal) : null, f = S.myFlat(S.soc(m.soc));
      const chair = ['chair', 'secretary'].includes(MS.session.role);
      return '<div class="page">' + U.head(m.title, esc(U.date(m.when, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + ', ' + esc(U.time(m.when)) + '. ' + esc(m.where), U.chip(m.status), U.back('meetings')) +
        '<div class="bill-grid"><section class="panel pad"><h2 style="margin-bottom:12px">' + esc(t('meet.agenda')) + '</h2><ol style="margin:0;padding-left:1.3em;display:grid;gap:10px">' + m.agenda.map(a => '<li>' + esc(a) + '</li>').join('') + '</ol>' +
        (p ? '<p style="margin-top:16px"><a class="srcchip" href="#proposal-' + p.id + '">' + I('vote') + 'Proposal and vote</a></p>' : '') + '</section>' +
        '<section class="panel pad stack">' + (m.status === 'upcoming' ?
          '<button class="btn btn-primary btn-block" data-act="join" data-id="' + m.id + '">' + I('play') + esc(t('meet.join')) + '</button>' +
          (f ? '<p class="faint">' + esc(t('meet.personal', { f: f.flat })) + '</p>' : '') +
          '<a class="btn btn-ghost btn-block" href="#live-' + m.id + '">' + esc(t('meet.live')) + ' (demo)</a>' +
          (chair ? '<a class="btn btn-gold btn-block" href="#console-' + m.id + '">' + I('users') + 'Meeting console</a>' : '')
          : (m.minutes ? '<a class="btn btn-primary btn-block" href="#doc-' + m.minutes + '">' + I('doc') + esc(t('meet.minutes')) + '</a>' : '<p class="faint">Minutes not published yet.</p>')) + '</section></div></div>';
    }
  };

  R['live-'] = {
    title: () => t('meet.live'),
    render(id) {
      const m = S.meeting(id); if (!m) return MS.notFound();
      const soc = S.soc(m.soc), p = m.proposal ? S.proposal(m.proposal) : null;
      const mine = m.questions.filter(q => q[3]);
      return '<div class="page">' + U.head(m.title, '<span class="live-dot"></span>Live now (demo). ' + esc(t('meet.joined', { n: m.joined })), '', U.back('meeting-' + m.id)) +
        '<div class="bill-grid"><section class="panel pad">' + (p ? '<h2 style="margin-bottom:4px">' + esc(t('meet.livepoll')) + '</h2><p class="faint" style="margin-bottom:12px">' + esc(p.title) + '</p>' + MS.pollBlock(p, soc) : '<p class="faint">No poll is running.</p>') + '</section>' +
        '<section class="panel pad"><h2 style="margin-bottom:12px">' + esc(t('meet.ask')) + '</h2><form data-form="ask" data-id="' + m.id + '" class="stack"><label class="field"><span class="sr">' + esc(t('meet.ask')) + '</span><textarea class="textarea" name="q" maxlength="280" required placeholder="' + esc(t('meet.askPh')) + '"></textarea></label><button class="btn btn-primary btn-block" type="submit">' + I('send') + esc(t('meet.send')) + '</button></form>' +
        (mine.length ? '<ul class="rows" style="margin-top:16px">' + mine.map(q => '<li class="row" style="padding-inline:0;cursor:default"><div class="row-main"><b style="font-weight:400">' + esc(q[0]) + '</b><small>' + esc(t('meet.sent')) + '</small></div></li>').join('') + '</ul>' : '') + '</section></div></div>';
    }
  };

  /* ---------- DOCUMENTS ---------- */
  R.documents = {
    title: () => t('nav.documents'),
    render() {
      const soc = S.soc(), f = S.myFlat(soc), com = isCommittee();
      const tabs = [['flat', t('doc.flat')], ['society', t('doc.society')]].concat(com ? [['committee', 'Committee only']] : []);
      const tab = MS.session.docTab && tabs.some(x => x[0] === MS.session.docTab) ? MS.session.docTab : (f && !com ? 'flat' : 'society');
      let list = S.docs(soc, tab);
      if (tab === 'flat') list = list.filter(d => f && d.flat === f.flat);
      const canUpload = ['secretary', 'office'].includes(MS.session.role);
      return '<div class="page">' + U.head(t('nav.documents'), 'Public society documents and the papers for your own flat.', canUpload ? '<a class="btn btn-primary" href="#upload">' + I('upload') + 'Upload</a>' : '') +
        '<div class="ptabs" role="tablist">' + tabs.map(x => '<button role="tab" aria-selected="' + (x[0] === tab) + '" data-act="doctab" data-tab="' + x[0] + '">' + esc(x[1]) + '</button>').join('') + '</div>' +
        '<label class="field" style="margin-bottom:16px"><span class="sr">' + esc(t('doc.search')) + '</span><input class="input" id="doc-q" type="search" placeholder="' + esc(t('doc.search')) + '" data-filter=".doc-row"></label>' +
        '<section class="panel"><ul class="rows">' + (list.length ? list.map(d => '<li class="doc-row" data-text="' + esc((d.title + ' ' + d.type).toLowerCase()) + '"><a class="row" href="#doc-' + d.id + '">' + MS.docThumb(d) + '<div class="row-main"><b>' + esc(d.title) + '</b><small>' + esc(d.type) + '. ' + esc(U.date(d.date)) + '. ' + d.pages + ' page' + (d.pages > 1 ? 's' : '') + '</small></div>' + (d.masked ? '<span class="chip ok plain">' + esc(t('doc.masked')) + '</span>' : '') + (d.expires ? '<span class="chip plain">Valid to ' + esc(U.date(d.expires, { month: 'short', year: 'numeric' })) + '</span>' : '') + I('chev', 'chev') + '</a></li>').join('') : '<li>' + U.empty('doc', 'No documents here yet', tab === 'flat' ? 'Your flat’s papers appear here once the office links them to your flat.' : 'The secretary or office can upload documents.') + '</li>') + '</ul></section></div>';
    }
  };

  R['doc-'] = {
    title: () => t('nav.documents'),
    render(id) {
      const d = S.doc(id); if (!d) return MS.notFound();
      const f = S.myFlat(S.soc(d.soc)), com = isCommittee();
      const allowed = d.scope === 'society' || (d.scope === 'committee' && com) || (d.scope === 'flat' && ((f && f.flat === d.flat) || com));
      if (!allowed || MS.session.role === 'tenant') return '<div class="page">' + U.back('documents') + U.empty('lock', 'This document is not shared with your role', d.scope === 'committee' ? 'It is for the managing committee. Ask the secretary if you need it.' : 'Flat documents are shared with that flat’s owner.', '<button class="btn btn-ghost" data-act="request" data-title="' + esc('Access to: ' + d.title) + '">Ask the office</button>') + '</div>';
      const body = d.body.map((p, i) => i === 0 ? '<p class="doc-lede">' + esc(p) + '</p>' : '<p>' + esc(p).replace(/\[masked\]/g, '<span class="redact" aria-label="masked">XXXX XXXX</span>') + '</p>').join('');
      return '<div class="page">' + U.head(d.title, esc(d.type) + '. ' + esc(U.date(d.date)) + '. ' + d.pages + ' page' + (d.pages > 1 ? 's' : '') + (d.scope === 'committee' ? '. Committee only.' : ''), d.masked ? '<span class="chip ok">' + esc(t('doc.masked')) + '</span>' : '', U.back('documents')) +
        '<div style="max-width:720px"><div class="doc-page"><h4>' + esc(d.title) + '</h4>' + body + '</div>' +
        '<p class="faint" style="margin-top:14px">A fictional document made for this demo. Opening it is recorded in the owner’s “Who viewed my data” log.</p></div></div>';
    }
  };

  /* ---------- NOTICES / EVENTS ---------- */
  R.notices = {
    title: () => t('nav.notices'),
    render(asHome) {
      const soc = S.soc(), list = S.notices(soc), sec = MS.session.role === 'secretary';
      return '<div class="page">' + U.head(t('nav.notices'), esc(soc.name), sec ? '<a class="btn btn-primary" href="#notice-new">' + I('plus') + 'Publish a notice</a>' : '') +
        '<section class="panel"><div class="rows">' + (list.length ? noticeRows(list) : U.empty('megaphone', 'No notices yet', 'Notices from the secretary appear here.')) + '</div></section>' +
        (asHome === true ? '<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>' + esc(t('nav.events')) + '</h2><a href="#events">' + esc(t('home.all')) + '</a></div>' + MS.eventRows(soc) + '</section>' : '') + '</div>';
    }
  };
  R['notice-'] = {
    title: () => t('nav.notices'),
    render(id) {
      const n = MS.db.notices.find(x => x.id === id); if (!n) return MS.notFound();
      return '<div class="page">' + U.head(n.title, esc(n.by) + '. ' + esc(U.date(n.date)), '', U.back('notices')) + '<div class="panel" style="max-width:720px;overflow:hidden">' + (MS.media.has(n.photo) ? U.photo(n.photo, { ratio: '16 / 9', cls: 'flat-top', act: 'photo-open' }) + U.credit(n.photo, 'pad') : '') + '<p style="white-space:pre-line;padding:24px">' + esc(n.body) + '</p></div></div>';
    }
  };
  MS.eventRows = (soc) => {
    const ev = S.events(soc).map(e => ({ title: e.title, when: e.when, where: e.where })).concat(S.meetings(soc).filter(m => m.status === 'upcoming').map(m => ({ title: m.title, when: m.when, where: m.where, href: '#meeting-' + m.id }))).sort((a, b) => a.when.localeCompare(b.when));
    return '<div class="rows">' + (ev.length ? ev.map(e => '<' + (e.href ? 'a href="' + e.href + '"' : 'div') + ' class="row"><div class="row-ico">' + I('meet') + '</div><div class="row-main"><b>' + esc(e.title) + '</b><small>' + esc(U.date(e.when, { weekday: 'short', day: 'numeric', month: 'short' })) + ', ' + esc(U.time(e.when)) + '. ' + esc(e.where) + '</small></div></' + (e.href ? 'a' : 'div') + '>').join('') : U.empty('meet', 'No events yet', 'Events appear here when the committee adds them.')) + '</div>';
  };
  R.events = { title: () => t('nav.events'), render() { const soc = S.soc(); return '<div class="page">' + U.head(t('nav.events'), esc(soc.name)) + '<section class="panel">' + MS.eventRows(soc) + '</section></div>'; } };

  /* ---------- ACCOUNT ---------- */
  R.household = {
    title: () => t('nav.household'),
    render() {
      return '<div class="page">' + U.head(t('nav.household'), 'People who can see this flat in MySociety, and what each can do.', '', U.back('more')) +
        '<section class="panel"><ul class="rows">' + MS.db.household.map(h => '<li class="row" style="cursor:default"><span class="ava">' + esc(U.initials(h.name)) + '</span><div class="row-main"><b>' + esc(h.name) + '</b><small>' + esc(h.rel) + '. ' + esc(h.access) + '</small></div></li>').join('') + '</ul></section>' +
        '<p class="faint" style="margin-top:16px">Only the owner votes. Family and tenants are added by the owner and approved by the secretary.</p></div>';
    }
  };
  R.viewed = {
    title: () => t('nav.viewed'),
    render() {
      return '<div class="page">' + U.head(t('nav.viewed'), 'Every time someone opens your flat’s records, it is listed here. Nobody can remove an entry.', '', U.back('more')) +
        '<section class="panel"><ul class="rows">' + MS.db.viewLog.map(v => '<li class="row" style="cursor:default"><div class="row-ico">' + I('eye') + '</div><div class="row-main"><b>' + esc(v.who) + '</b><small>' + esc(v.what) + '</small></div><div class="row-end faint">' + esc(U.dateTime(v.at)) + '</div></li>').join('') + '</ul></section></div>';
    }
  };
  R.requests = {
    title: () => t('nav.requests'),
    render() {
      const list = MS.db.requests.filter(r => r.soc === S.soc().id);
      return '<div class="page">' + U.head(t('nav.requests'), 'Questions the assistant could not answer go to the office. Each has a due date.', '<button class="btn btn-primary" data-act="new-request">' + I('plus') + 'New request</button>', U.back('more')) +
        '<section class="panel"><ul class="rows">' + (list.length ? list.map(r => '<li class="row" style="cursor:default"><div class="row-ico">' + I('chat') + '</div><div class="row-main"><b>' + esc(r.title) + '</b><small>Sent ' + esc(U.date(r.created)) + (r.due ? '. Due by ' + esc(U.date(r.due)) : '') + '</small></div><span class="chip brand">' + esc(r.status) + '</span></li>').join('') : '<li>' + U.empty('chat', 'No requests', 'Ask the assistant first; if it can’t find an answer, send it to the office.') + '</li>') + '</ul></section></div>';
    }
  };
})();
