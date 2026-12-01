/* State and data access. Demo state lives in this browser only (localStorage), so the pitch can be reset.
   In the real product these functions become API calls; screens only call MS.db.* and MS.sel.* */
window.MS = window.MS || {};
(function () {
  const KEY = 'mysociety-demo';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(KEY + ':' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(KEY + ':' + k, JSON.stringify(v)); } catch (e) { /* storage may be off */ } }
  };

  let data = store.get('data');
  if (!data || data.version !== MS.seed().version) data = MS.seed();

  const session = Object.assign({ signedIn: false, role: 'owner', soc: 'vv', lang: 'en', text: 'standard', look: 'light', tour: true }, store.get('session') || {});
  // Light is the default look (KNOB). Older saved sessions followed the device, so move them to light once.
  if (session.lookV !== 2) { session.look = 'light'; session.lookV = 2; }

  MS.db = data;
  MS.session = session;
  MS.save = function () { store.set('data', MS.db); store.set('session', MS.session); };
  MS.resetDemo = function () { if (MS.media) MS.media.clearAll(); MS.db = MS.seed(); Object.assign(MS.session, { signedIn: false, role: 'owner', soc: 'vv' }); MS.save(); };

  const uid = p => p + Math.random().toString(36).slice(2, 8);
  const nowIso = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  MS.nowIso = nowIso;

  /* ---------- selectors ---------- */
  const S = MS.sel = {};
  S.soc = (id) => MS.db.societies.find(s => s.id === (id || MS.session.soc)) || MS.db.societies[0];
  S.perFlat = (soc) => soc.avgSqft * soc.rate;
  S.bills = (soc, m) => MS.db.bills.filter(b => b.soc === soc.id && (!m || b.m === m));
  S.bill = (id) => MS.db.bills.find(b => b.id === id);
  S.latestMonth = (soc) => { const ms = MS.db.months[soc.id] || []; return ms.length ? ms[ms.length - 1].m : '2026-10'; };
  S.month = (soc, m) => {
    const row = (MS.db.months[soc.id] || []).find(x => x.m === m) || { m, paid: 0, reserve: 0 };
    const bills = S.bills(soc, m);
    const total = row.bills != null ? row.bills : bills.reduce((a, b) => a + b.amount, 0);
    const approved = bills.filter(b => b.status === 'approved').reduce((a, b) => a + b.amount, 0);
    const held = bills.filter(b => b.status === 'hold').reduce((a, b) => a + b.amount, 0);
    const pending = bills.filter(b => b.status === 'pending').reduce((a, b) => a + b.amount, 0);
    const other = ((MS.db.otherIncome[soc.id] || {})[m]) || null;
    return { m, paid: Math.min(row.paid, soc.flats), flats: soc.flats, perFlat: S.perFlat(soc), billed: Math.round(soc.flats * S.perFlat(soc)),
      collected: Math.round(Math.min(row.paid, soc.flats) * S.perFlat(soc)), total, approved, held, pending, reserve: row.reserve, other, bills };
  };
  S.byCategory = (soc, m) => {
    const out = {};
    S.bills(soc, m).forEach(b => {
      const c = out[b.cat] || (out[b.cat] = { cat: b.cat, total: 0, approved: 0, held: 0, pending: 0, bills: [] });
      c.total += b.amount; c[b.status === 'hold' ? 'held' : b.status] += b.amount; c.bills.push(b);
    });
    return Object.values(out).sort((a, b) => b.total - a.total);
  };
  S.queue = (soc) => S.bills(soc).filter(b => b.status === 'pending').sort((a, b) => (b.flag ? 1 : 0) - (a.flag ? 1 : 0) || b.date.localeCompare(a.date));
  S.decisions = (soc) => MS.db.decisions.filter(d => d.soc === soc.id).slice().sort((a, b) => b.at.localeCompare(a.at));
  S.decisionsFor = (billId) => MS.db.decisions.filter(d => d.bill === billId).sort((a, b) => a.at.localeCompare(b.at));
  S.proposals = (soc) => MS.db.proposals.filter(p => p.soc === soc.id);
  S.proposal = (id) => MS.db.proposals.find(p => p.id === id);
  S.pollStats = (p, soc) => {
    const voted = p.tally.yes + p.tally.no + p.tally.abstain;
    const needed = Math.ceil(soc.flats * p.thresholdPct / 100);
    return { voted, needed, total: soc.flats, left: Math.max(0, needed - voted), pct: voted / soc.flats, needPct: needed / soc.flats };
  };
  S.meetings = (soc) => MS.db.meetings.filter(m => m.soc === soc.id).sort((a, b) => a.when.localeCompare(b.when));
  S.meeting = (id) => MS.db.meetings.find(m => m.id === id);
  S.nextMeeting = (soc) => S.meetings(soc).find(m => m.status === 'upcoming');
  S.notices = (soc) => MS.db.notices.filter(n => n.soc === soc.id).sort((a, b) => b.date.localeCompare(a.date));
  S.events = (soc) => MS.db.events.filter(e => e.soc === soc.id).sort((a, b) => a.when.localeCompare(b.when));
  S.docs = (soc, scope) => MS.db.docs.filter(d => d.soc === soc.id && (!scope || d.scope === scope));
  S.doc = (id) => MS.db.docs.find(d => d.id === id);
  S.myFlat = (soc) => MS.db.me.flats.find(f => f.soc === (soc || S.soc()).id);
  S.ownerQueue = (soc) => MS.db.ownerQueue.filter(q => q.soc === soc.id && q.status === 'pending');
  S.registerMatch = (q) => {
    const row = (MS.db.register[q.soc] || []).find(r => r.flat.toUpperCase() === q.flat.toUpperCase());
    if (!row) return { row: null, ok: false, why: 'Flat ' + q.flat + ' is not in the owner register.' };
    const a = row.name.toLowerCase().replace(/[^a-z]/g, ''), b = q.name.toLowerCase().replace(/[^a-z]/g, '');
    if (a === b) return { row, ok: true, why: 'Name and flat match the register.' };
    const sameSurname = row.name.split(' ').pop().toLowerCase() === q.name.split(' ').pop().toLowerCase();
    return { row, ok: false, why: sameSurname ? 'Name differs from the register but shares the surname. Possibly family or a recent sale: ask for the sale deed or transfer record.' : 'Name differs from the register. Ask for proof of ownership before approving.' };
  };
  S.licences = (soc) => MS.db.docs.filter(d => d.soc === soc.id && d.expires).map(d => ({ doc: d, days: Math.round((new Date(d.expires) - new Date('2026-11-25')) / 864e5) })).sort((a, b) => a.days - b.days);
  S.myMemberships = () => MS.db.societies.map(s => {
    const flat = MS.db.me.flats.find(f => f.soc === s.id);
    const req = MS.db.ownerQueue.find(q => q.soc === s.id && q.mine);
    return { soc: s, flat, req };
  }).filter(x => x.flat || x.req);
  S.person = (soc, role) => {
    const r = MS.ROLES[role];
    if (role === 'owner') return MS.db.me.name;
    if (soc.committee && soc.committee[r.person]) return soc.committee[r.person];
    return r.person;
  };

  /* ---------- actions (each one is recorded) ---------- */
  // Neighbourhood places, nearest first. Null when the society has none on record.
  S.near = (soc) => (soc.near && soc.near.places && soc.near.places.length ? soc.near : null);
  S.nearPlaces = (soc) => { const n = S.near(soc); return n ? n.places.slice().sort((a, b) => a.min - b.min) : []; };
  // Emergency services by road, nearest first; helplines = national ones plus the society's local numbers
  S.emergency = (soc) => (soc.emergency && soc.emergency.places || []).slice().sort((a, b) => a.car - b.car);
  S.helplines = (soc) => (MS.db.helplines || []).concat((soc.emergency && soc.emergency.local) || []);
  // Google Maps directions from the society's pin (no personal data in the link)
  S.directions = (soc, q, mode) => 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent((soc.near && soc.near.at) || soc.name + ', ' + soc.city) + '&destination=' + encodeURIComponent(q) + '&travelmode=' + (mode || 'driving');

  const A = MS.act = {};
  // Secretary or President confirms a walking time; their name goes on the record. A second click undoes it.
  A.checkPlace = (socId, placeId) => {
    const s = S.soc(socId), all = ((s.near && s.near.places) || []).concat((s.emergency && s.emergency.places) || []);
    const p = all.find(x => x.id === placeId); if (!p) return null;
    const role = MS.session.role === 'chair' ? 'President' : 'Secretary';
    if (p.checkedBy) { p.checkedBy = null; p.checkedAt = null; }
    else { p.checkedBy = S.person(s, MS.session.role) + ', ' + role; p.checkedAt = nowIso(); }
    MS.save(); return p;
  };
  A.setNearBand = (socId, on) => { const s = S.soc(socId); if (s.near) { s.near.showOnBand = !!on; MS.save(); } };
  A.decideBill = (billId, act, note) => {
    const b = S.bill(billId), soc = S.soc(b.soc);
    const prev = S.decisionsFor(billId).slice(-1)[0];
    const by = S.person(soc, 'treasurer') + ', Treasurer';
    MS.db.decisions.push({ id: uid('e'), soc: b.soc, bill: billId, act, by, at: nowIso(), note: note || '', reverses: prev ? prev.id : undefined });
    b.status = act === 'approve' ? 'approved' : 'hold';
    b.holdNote = act === 'hold' ? note : undefined;
    MS.save();
  };
  A.vote = (pid, choice) => { const p = S.proposal(pid); if (p.myVote) return; p.tally[choice]++; p.myVote = choice; p.myVoteAt = nowIso(); MS.save(); };
  A.ask = (mid, text) => { const m = S.meeting(mid); m.questions.push([text, MS.lang, S.myFlat() ? S.myFlat().flat : 'Guest', true]); MS.save(); };
  A.answerGroup = (mid, key) => { const m = S.meeting(mid); if (!m.answered.includes(key)) m.answered.push(key); MS.save(); };
  A.addNotice = (soc, title, body, photo) => { MS.db.notices.push({ id: uid('n'), soc: soc.id, date: nowIso().slice(0, 10), by: S.person(soc, 'secretary') + ', Secretary', title, body, photo: photo || null }); MS.save(); };
  A.addDoc = (soc, d) => { MS.db.docs.push(Object.assign({ id: uid('d'), soc: soc.id, date: nowIso().slice(0, 10), pages: 1, body: ['Uploaded in the demo. File contents are not stored.'] }, d)); MS.save(); };
  A.addBill = (soc, b) => {
    const prev = S.bills(soc).filter(x => x.cat === b.cat).slice(-3);
    const avg3 = prev.length ? Math.round(prev.reduce((a, x) => a + (x.hist && x.hist[1] ? x.hist[1] : x.amount), 0) / prev.length) : 0;
    const bill = Object.assign({ id: uid('b'), soc: soc.id, m: S.latestMonth(soc), date: nowIso().slice(0, 10), status: 'pending', hist: [avg3, avg3, avg3], lines: [[b.vendor + ' bill', 1, b.amount]] }, b);
    if (avg3 && b.amount > avg3 * 1.3) {
      bill.flag = { kind: 'jump', title: 'Higher than usual', detail: 'This bill is ' + (b.amount / avg3).toFixed(1) + ' times the 3-month average for ' + MS.CATS[b.cat][0].toLowerCase() + '.', expected: avg3, rule: 'A bill is flagged when it is more than 1.3 times its 3-month average.', hl: 0 };
    }
    MS.db.bills.push(bill); MS.save(); return bill;
  };
  A.decideOwner = (qid, ok, note) => {
    const q = MS.db.ownerQueue.find(x => x.id === qid);
    q.status = ok ? 'approved' : 'rejected'; q.decidedAt = nowIso(); q.note2 = note || '';
    if (ok && q.mine && !MS.db.me.flats.find(f => f.soc === q.soc)) MS.db.me.flats.push({ soc: q.soc, flat: q.flat, sqft: 1200, since: '2026' });
    MS.save();
  };
  A.request = (soc, title) => { MS.db.requests.unshift({ id: uid('q'), soc: soc.id, title, created: nowIso().slice(0, 10), status: 'Sent to the office', due: null, by: MS.db.me.name }); MS.save(); };
  A.joinSociety = (socId, flat, claim, evidence) => {
    MS.db.ownerQueue.push({ id: uid('oq'), soc: socId, name: MS.db.me.name, flat, claim, evidence, via: 'DigiLocker', at: nowIso(), status: 'pending', mine: true });
    MS.save();
  };
  A.addSociety = (s, rows) => {
    const id = uid('s');
    MS.db.societies.push(Object.assign({ id, status: 'pending', since: nowIso().slice(0, 10), reserves: 0, committee: {} }, s));
    MS.db.register[id] = rows || [];
    MS.db.months[id] = [];
    MS.save(); return id;
  };
  A.verifySociety = (id, ok) => { const s = S.soc(id); s.status = ok ? 'verified' : 'returned'; MS.save(); };
  /* Photos: attach a stored photo to a society, proposal or notice */
  A.addSocPhoto = (socId, ref, asCover) => {
    const s = S.soc(socId); s.photos = s.photos || { cover: null, gallery: [] };
    s.photos.gallery.push(ref); if (asCover || !s.photos.cover) s.photos.cover = ref; MS.save();
  };
  A.setCover = (socId, idx) => { const s = S.soc(socId); s.photos.cover = s.photos.gallery[idx]; MS.save(); };
  A.setLogo = (socId, idx) => { const s = S.soc(socId); s.photos.logo = s.photos.gallery[idx]; MS.save(); };
  A.removeSocPhoto = (socId, idx) => {
    const s = S.soc(socId), ref = s.photos.gallery[idx]; s.photos.gallery.splice(idx, 1);
    if (s.photos.cover && ref && (s.photos.cover.id || s.photos.cover.src) === (ref.id || ref.src)) s.photos.cover = s.photos.gallery[0] || null;
    if (s.photos.logo && ref && (s.photos.logo.id || s.photos.logo.src) === (ref.id || ref.src)) s.photos.logo = null;
    if (ref && ref.id) MS.media.remove(ref.id); MS.save();
  };
  A.addPropPhoto = (pid, ref) => { const p = S.proposal(pid); (p.photos = p.photos || []).push(ref); MS.save(); };
  A.importRows = (soc, rows) => {
    const reg = MS.db.register[soc.id] || (MS.db.register[soc.id] = []);
    let added = 0, updated = 0;
    rows.forEach(r => {
      const hit = reg.find(x => x.flat.toUpperCase() === r.flat.toUpperCase() && x.phone === r.phone);
      if (hit) { Object.assign(hit, r); updated++; } else { reg.push(r); added++; }
    });
    MS.save(); return { added, updated, kept: reg.length };
  };
})();
