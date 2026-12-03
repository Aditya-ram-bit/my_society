/* Online mode: the same MS.sel / MS.act interface as js/store.js, backed by Supabase (docs/backend-v1.md).
   The browser reads through the database's read rules and changes data only by calling its actions (rpc).
   Reads are copied into MS.db so the screens stay synchronous; every action reloads what it touched.
   Offline mode is js/store.js on its own: ?offline=1, the switch in More, or no connection library. */
window.MS = window.MS || {};
(function () {
  const KEY_MODE = 'mysociety-mode', KEY_SESSION = 'mysociety-online:session';
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage may be off */ } }
  };
  const params = new URLSearchParams(location.search);
  if (params.get('offline') === '1') ls.set(KEY_MODE, 'offline');
  if (params.get('online') === '1') ls.set(KEY_MODE, null);

  const B = MS.backend = { online: false, ready: Promise.resolve(), problems: [] };
  // Switch mode and reload, dropping ?offline / ?online so the choice sticks
  B.setMode = (mode) => { ls.set(KEY_MODE, mode === 'offline' ? 'offline' : null); location.href = location.pathname + location.hash; };

  const offline = ls.get(KEY_MODE) === 'offline' || !window.supabase || !MS.CONFIG || !MS.CONFIG.supabaseUrl;
  MS.mode = offline ? 'offline' : 'online';
  if (offline) return;

  B.online = true;
  const SOC = MS.CONFIG.society;
  const sb = B.client = window.supabase.createClient(MS.CONFIG.supabaseUrl, MS.CONFIG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, experimental: { passkey: true } }
  });

  /* ---------- session: display prefs carry over from offline; who you are comes from the database ---------- */
  const offlinePrefs = MS.session || {};
  const saved = (() => { try { return JSON.parse(ls.get(KEY_SESSION)) || {}; } catch (e) { return {}; } })();
  MS.session = Object.assign({ lang: offlinePrefs.lang || 'en', text: offlinePrefs.text || 'standard', look: offlinePrefs.look || 'light', lookV: 2, tour: false }, saved, { signedIn: false, soc: SOC });
  MS.save = () => ls.set(KEY_SESSION, JSON.stringify({ lang: MS.session.lang, text: MS.session.text, look: MS.session.look, lookV: 2, role: MS.session.role }));
  // Proposals, meetings, notices and documents stay on the local seed (phase 2); money comes from the database
  MS.db = MS.seed();
  MS.resetDemo = () => {};

  /* ---------- small helpers ---------- */
  // The database's errors are sentences meant for the screen; show them as they are
  const msg = (e) => (e && (e.message || e.error_description || e.msg)) || 'Something went wrong. Try again.';
  B.msg = msg;
  const note = (where, e) => { B.problems.push({ at: new Date().toISOString(), where, message: msg(e) }); console.warn('[backend]', where, msg(e)); };
  B.rpc = async (name, args) => {
    const { data, error } = await sb.rpc(name, args || {});
    if (error) { note('rpc ' + name, error); throw error; }
    return data;
  };
  const read = async (q, where) => {
    const { data, error } = await q;
    if (error) { note('read ' + where, error); return []; }
    return data || [];
  };
  const day = (iso) => (iso || '').slice(0, 10);
  // Same wording as the database's post_label(): 'vice_president' -> 'Vice President'
  const postLabel = B.postName = (p) => String(p || '').split('_').map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');

  /* ---------- who is signed in ---------- */
  B.ctx = null; B.user = null;
  const POST_ROLE = { president: 'chair', secretary: 'secretary', treasurer: 'treasurer' };
  // Roles this person holds in the society, most responsible first. The first one is their home screen.
  B.roles = () => {
    const c = B.ctx; if (!c || !c.profile) return [];
    const out = [];
    if (c.mysociety_team) out.push('team');
    (c.posts || []).filter(p => p.society === SOC).forEach(p => out.push(POST_ROLE[p.post] || 'committee'));
    (c.staff || []).filter(s => s.society === SOC).forEach(s => out.push(s.role === 'accountant' ? 'accountant' : 'office'));
    (c.flats || []).filter(f => f.society === SOC).forEach(f => out.push(f.kind === 'tenant' ? 'tenant' : 'owner'));
    return out.filter((r, i) => out.indexOf(r) === i);
  };
  B.postLabel = (r) => ({ chair: 'President', secretary: 'Secretary', treasurer: 'Treasurer', committee: (B.ctx && (B.ctx.posts || []).map(p => p.label).find(l => !/^(President|Secretary|Treasurer)$/.test(l))) || 'Committee member', accountant: 'Accountant', office: 'Office staff', team: 'MySociety team', owner: 'Owner', tenant: 'Tenant' })[r] || r;
  // Roles the demo knows offline plus the two the database adds
  MS.ROLES.committee = { label: 'Committee member', person: 'me' };
  MS.ROLES.accountant = { label: 'Accountant', person: 'office' };
  MS.roleChoices = () => B.roles();

  async function loadContext() {
    const { data: { session } } = await sb.auth.getSession();
    B.user = session ? session.user : null;
    if (!session) { B.ctx = null; MS.session.signedIn = false; return null; }
    B.ctx = await B.rpc('my_context');
    const roles = B.roles();
    MS.session.signedIn = roles.length > 0;
    if (!roles.includes(MS.session.role)) MS.session.role = roles[0] || 'owner';
    if (roles.length) { MS.ROLES.committee.label = B.postLabel('committee'); await B.load(); }
    MS.save();
    return B.ctx;
  }
  B.loadContext = loadContext;

  /* ---------- phone sign-in (test numbers in the dashboard; no SMS is sent to them) ---------- */
  B.phone = (digits) => '+91' + String(digits).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  B.sendCode = async (digits) => {
    const { error } = await sb.auth.signInWithOtp({ phone: B.phone(digits) });
    if (error) { note('sendCode', error); throw error; }
  };
  B.verifyCode = async (digits, code) => {
    const { error } = await sb.auth.verifyOtp({ phone: B.phone(digits), token: String(code).replace(/\D/g, ''), type: 'sms' });
    if (error) { note('verifyCode', error); throw error; }
    MS.session.role = null;   // a fresh sign-in starts on the person's most responsible role
    return loadContext();
  };
  B.signOut = async () => { try { await sb.auth.signOut(); } catch (e) { note('signOut', e); } B.ctx = null; B.user = null; MS.session.signedIn = false; B.cache = {}; };

  /* ---------- reading the society's records into MS.db ---------- */
  B.data = { dues: [], payments: [], bank: [], ledger: [], handovers: [], notifs: [], flats: [], elections: [], approvals: [], settings: [] };
  B.me = () => (B.ctx && B.ctx.profile ? B.ctx.profile.id : null);
  B.loadedAt = null;
  B.load = async () => {
    const [socRow] = await read(sb.from('societies').select('*').eq('id', SOC), 'societies');
    const [posts, bills, decs, months, ledger, handovers, notifs, myFlats, elections, approvals, settings] = await Promise.all([
      read(sb.from('committee_posts').select('post, profile_id, profiles(full_name)').eq('society_id', SOC).eq('active', true), 'committee_posts'),
      read(sb.from('bills').select('*').eq('society_id', SOC), 'bills'),
      read(sb.from('bill_decisions').select('*').eq('society_id', SOC).order('at'), 'bill_decisions'),
      read(sb.from('month_summaries').select('*').eq('society_id', SOC).order('period'), 'month_summaries'),
      read(sb.from('ledger_entries').select('*').eq('society_id', SOC).order('entry_date').order('created_at'), 'ledger_entries'),
      read(sb.from('handovers').select('id, election_id, post, status, round, round_note, escalation_reason, created_at, deadline_at, ready_at, completed_at, completed_by, confirmed_with, from_profile, to_profile, from:profiles!handovers_from_profile_fkey(full_name), to:profiles!handovers_to_profile_fkey(full_name)').eq('society_id', SOC).order('created_at', { ascending: false }), 'handovers'),
      read(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30), 'notifications'),
      read(sb.from('flats').select('id, flat_no, wing, sqft').in('id', (B.ctx.flats || []).map(f => f.flat_id).concat(['00000000-0000-0000-0000-000000000000'])), 'flats'),
      read(sb.from('elections').select('id, held_on, doc_path, recorded_at, recorded_by, election_results(post, profile_id, profiles(full_name))').eq('society_id', SOC).order('held_on', { ascending: false }), 'elections'),
      read(sb.from('handover_approvals').select('handover_id, approver_id, decision, decided_at'), 'handover_approvals'),
      read(sb.from('society_settings').select('*'), 'society_settings')
    ]);
    B.data.settings = settings;
    hydrateSociety(socRow, posts);
    hydrateMoney(bills, decs, months);
    const nm = (x) => (x && x.full_name) || '';
    B.data.ledger = ledger; B.data.notifs = notifs; B.data.flats = myFlats; B.data.elections = elections; B.data.approvals = approvals;
    B.data.handovers = handovers.map(h => Object.assign({}, h, { fromName: nm(h.from), toName: nm(h.to), label: postLabel(h.post) }));
    MS.db.me = { name: B.ctx.profile.name, flats: (B.ctx.flats || []).filter(f => f.society === SOC).map(f => { const r = myFlats.find(x => x.id === f.flat_id) || {}; return { soc: SOC, flat: f.flat, flatId: f.flat_id, kind: f.kind, sqft: r.sqft || 0, since: '' }; }) };
    await loadDues();
    B.loadedAt = Date.now();
  };

  // Society: the database row wins for every figure; photos, walk and emergency places stay from the seed
  function hydrateSociety(row, posts) {
    const base = MS.db.societies.find(s => s.id === SOC) || MS.db.societies[0];
    const committee = {};
    const name = (p) => (p.profiles && p.profiles.full_name) || '';
    (posts || []).forEach(p => { const k = { president: 'chair', secretary: 'secretary', treasurer: 'treasurer' }[p.post]; if (k) committee[k] = name(p); });
    if (base.committee && base.committee.office) committee.office = base.committee.office;
    const s = Object.assign({}, base, row ? {
      name: row.name, city: row.city || base.city, state: row.state || base.state, wings: row.wings && row.wings.length ? row.wings : base.wings,
      flats: row.flats_count, avgSqft: row.avg_sqft, rate: Number(row.rate), billing: row.billing, quorumPct: row.quorum_pct,
      reserves: Number(row.reserves), status: row.status, upiVpa: row.upi_vpa, upiPayee: row.upi_payee
    } : {}, { committee, posts: (posts || []).map(p => ({ post: p.post, profile: p.profile_id, name: name(p) })) });
    MS.db.societies = [s];
  }

  function hydrateMoney(bills, decs, months) {
    MS.db.decisions = (decs || []).map(d => ({ id: d.id, soc: d.society_id, bill: d.bill_id, act: d.act, by: d.by_name, at: d.at, note: d.note || '', reverses: d.reverses || undefined }));
    MS.db.bills = (bills || []).map(r => {
      const det = r.detail || {}, last = MS.db.decisions.filter(d => d.bill === r.id).slice(-1)[0];
      const b = Object.assign({ hist: [0, 0, 0], lines: [[r.vendor, 1, Number(r.amount)]], tax: null }, det, {
        id: r.id, soc: r.society_id, m: r.period, cat: r.cat, vendor: r.vendor, inv: r.inv, date: day(r.bill_date), amount: Number(r.amount),
        status: r.status === 'held' ? 'hold' : r.status
      });
      if (b.status === 'hold' && last) b.holdNote = last.note;
      return b;
    });
    MS.db.months[SOC] = (months || []).map(m => ({ m: m.period, paid: m.flats_paid, bills: m.bills_total == null ? null : Number(m.bills_total), reserve: Number(m.reserve || 0) }));
    MS.db.otherIncome[SOC] = {};
    (months || []).filter(m => m.other_amount).forEach(m => { MS.db.otherIncome[SOC][m.period] = { label: m.other_label || 'Other income', amount: Number(m.other_amount) }; });
  }

  // Dues and payments. Residents see their own flat only; the committee and finance roles see every flat.
  async function loadDues() {
    const wide = ['treasurer', 'accountant', 'chair', 'secretary', 'committee', 'team'].some(r => B.roles().includes(r));
    let dq = sb.from('dues').select('id, flat_id, label, period_start, period_end, amount, issued_on, due_on, ref, flats(flat_no)').eq('society_id', SOC);
    if (wide) {
      const [latest] = await read(sb.from('dues').select('period_start').eq('society_id', SOC).order('period_start', { ascending: false }).limit(1), 'dues latest');
      if (latest) dq = dq.eq('period_start', latest.period_start);
    }
    const [dues, pays, bank] = await Promise.all([
      read(dq.order('period_start').limit(2000), 'dues'),
      read(sb.from('payments').select('*, flats(flat_no)').eq('society_id', SOC).order('created_at', { ascending: false }).limit(2000), 'payments'),
      wide ? read(sb.from('bank_lines').select('*').eq('society_id', SOC).order('value_date', { ascending: false }).limit(500), 'bank_lines') : Promise.resolve([])
    ]);
    const flatNo = (r) => (r.flats && r.flats.flat_no) || '';
    B.data.dues = dues.map(d => Object.assign({}, d, { flat: flatNo(d), amount: Number(d.amount) }));
    B.data.payments = pays.map(p => Object.assign({}, p, { flat: flatNo(p), amount: Number(p.amount) }));
    B.data.bank = bank.map(l => Object.assign({}, l, { amount: Number(l.amount) }));
    // The flat statement the owner screens already read: invoices from dues, receipts from matched payments
    (MS.db.me.flats || []).forEach(f => {
      const mine = B.data.dues.filter(d => d.flat_id === f.flatId), out = [];
      mine.forEach(d => out.push({ id: 'due:' + d.id, kind: 'invoice', date: day(d.issued_on), label: d.label, amount: d.amount, ref: d.ref, due: d.id }));
      B.data.payments.filter(p => p.flat_id === f.flatId && p.status === 'matched').forEach(p => out.push({ id: 'pay:' + p.id, kind: 'receipt', date: day(p.matched_at || p.utr_at || p.created_at), label: ({ upi: 'UPI', neft: 'NEFT', imps: 'IMPS', rtgs: 'RTGS' }[p.method] || 'Bank') + ' payment matched to the bank', amount: p.amount, ref: p.receipt_no || p.ref, pay: p.id }));
      MS.db.statement[SOC + ':' + f.flat] = out.sort((a, b) => a.date.localeCompare(b.date));
    });
  }
  B.reloadMoney = async () => { await loadDues(); };
  // After any action: who I am can change too (a completed handover moves a post), so re-read my roles first
  B.refresh = async () => {
    if (!B.ctx) return;
    try { B.ctx = await B.rpc('my_context'); } catch (e) { /* keep the last known roles */ }
    const roles = B.roles();
    MS.session.signedIn = roles.length > 0;
    if (roles.length && !roles.includes(MS.session.role)) { MS.session.role = roles[0]; MS.save(); }
    if (roles.length) { MS.ROLES.committee.label = B.postLabel('committee'); await B.load(); }
    B.cache = {};
  };

  /* ---------- notifications, for the bell ---------- */
  // Every notification opens the page it is about: the database stores that page as `link`
  const noteOf = (n) => ({ icon: /fingerprint/i.test(n.title) ? 'lock' : /handover|post|mysociety/i.test(n.title) ? 'shield' : /pay|upi|bank/i.test(n.title) ? 'money' : 'bell',
    title: n.title, sub: n.body || U_date(n.created_at), href: n.link || MS.homeRoute(), id: n.id });
  B.notes = () => (B.data.notifs || []).filter(n => !n.read_at).map(noteOf);
  B.notesEarlier = () => (B.data.notifs || []).filter(n => n.read_at).slice(0, 10).map(noteOf);
  const U_date = (iso) => (MS.ui ? MS.ui.dateTime(iso) : iso);

  /* ---------- handover period: the Handovers tab shows only while posts are changing hands ---------- */
  const OPEN = ['awaiting_approvals', 'ready', 'rejected', 'escalated'];
  B.phase = () => {
    const hs = B.data.handovers || [];
    if (hs.some(h => OPEN.includes(h.status))) return true;
    // An election in the last 60 days whose result isn't fully handed over yet
    const posts = (MS.db.societies[0] && MS.db.societies[0].posts) || [];
    return (B.data.elections || []).some(e => (Date.now() - new Date(e.held_on)) / 864e5 <= 60 &&
      (e.election_results || []).some(r => !posts.some(p => p.post === r.post && p.profile === r.profile_id) &&
        !hs.some(h => h.election_id === e.id && h.post === r.post && h.status === 'completed')));
  };

  /* ---------- fingerprint confirmation (Supabase MFA WebAuthn) ---------- */
  // The browser ties a fingerprint to this web address. It needs a secure page with a name (localhost or https), not a bare IP.
  // Fingerprint, face or screen lock: a Supabase passkey (Authentication, Passkeys; site ID must match the address).
  // Confirming is a passkey sign-in, which gives a fresh session whose signed token says "passkey, just now";
  // the database's hand_over() accepts only that, from the last 5 minutes.
  const fpHosts = () => (MS.CONFIG && MS.CONFIG.passkeyHosts) || ['localhost'];
  const fpHost = () => fpHosts().some(h => location.hostname === h || location.hostname.endsWith('.' + h));
  const fpWhere = () => fpHosts().map(h => h === 'localhost' ? 'localhost on the presenter’s laptop' : 'https://' + h).join(' or ');
  B.fp = {
    supported: () => !!(window.PublicKeyCredential && window.isSecureContext) && !/^[\d.]+$|^\[/.test(location.hostname) && fpHost(),
    why: () => !window.isSecureContext ? 'Fingerprint confirmation needs the app’s secure address (https). This address isn’t secure.'
      : /^[\d.]+$|^\[/.test(location.hostname) ? 'Fingerprint confirmation needs the app’s web address, not a number address like ' + location.hostname + '. Open it at ' + fpWhere() + '.'
      : !fpHost() ? 'In this demo, fingerprints work only at ' + fpWhere() + '. Open the app there for the hand-over step, or two MySociety team members can hand over for you.'
      : 'This browser can’t do fingerprint confirmation. Use Chrome, Safari or Edge on your phone or laptop.',
    factors: async () => { const { data, error } = await sb.auth.passkey.list(); if (error) throw error; return data || []; },
    setUp: async () => { const { data, error } = await sb.auth.registerPasskey(); if (error) throw error; return data; },
    // A device can hold passkeys of several people. If the one picked belongs to someone else, put this person's
    // session back and say so; the database would refuse the other account anyway.
    check: async () => {
      const { data: cur } = await sb.auth.getSession(), prev = cur && cur.session;
      const { data, error } = await sb.auth.signInWithPasskey(); if (error) throw error;
      const who = data && (data.user || (data.session && data.session.user));
      if (prev && who && who.id !== prev.user.id) {
        await sb.auth.setSession({ access_token: prev.access_token, refresh_token: prev.refresh_token });
        throw new Error('That fingerprint belongs to another person’s account on this device. Nothing changed; pick your own.');
      }
      return data;
    },
    remove: async (id) => { const { error } = await sb.auth.passkey.delete({ passkeyId: id }); if (error) throw error; },
    // A plain sentence for what went wrong in the browser's fingerprint step
    msg: (e) => {
      const m = msg(e), c = (e && (e.code || e.name)) || '';
      if (/passkey_disabled/.test(c + m)) return 'Fingerprint confirmation isn’t switched on for this app yet. Tell MySociety.';
      if (/credential_not_found/.test(c + m)) return 'This fingerprint isn’t set up with MySociety any more. Set it up again on More.';
      if (/credential_exists/.test(c + m)) return 'This device is already set up for you.';
      return /not ?allowed|timed out|cancel|abort/i.test(m + c) ? 'The fingerprint check was cancelled or timed out. Nothing changed; try again.' : m;
    }
  };
  B.markRead = async () => {
    const ids = (B.data.notifs || []).filter(n => !n.read_at).map(n => n.id); if (!ids.length) return;
    try { await B.rpc('mark_notifications_read', { p_ids: ids }); B.data.notifs.forEach(n => { if (ids.includes(n.id)) n.read_at = new Date().toISOString(); }); } catch (e) { /* noted */ }
  };

  /* ---------- screens that need a fresh answer from the database each time they open ---------- */
  // get(key, fn) returns { state: 'loading' | 'ok' | 'error', data, error } and re-renders once the answer arrives.
  B.cache = {};
  B.get = (key, fn) => {
    const hit = B.cache[key];
    if (hit) return hit;
    const entry = B.cache[key] = { state: 'loading' };
    const hash = location.hash;
    Promise.resolve().then(fn).then(d => { entry.state = 'ok'; entry.data = d; }, e => { entry.state = 'error'; entry.error = msg(e); })
      .then(() => { if (location.hash === hash && MS.render) MS.render(); });
    return entry;
  };
  B.drop = (prefix) => Object.keys(B.cache).forEach(k => { if (!prefix || k.startsWith(prefix)) delete B.cache[k]; });

  /* ---------- selectors that differ online ---------- */
  const S = MS.sel;
  S.soc = () => MS.db.societies[0];
  S.myMemberships = () => (MS.db.me.flats || []).map(f => ({ soc: S.soc(), flat: f, req: null }));
  const basePerson = S.person;
  S.person = (soc, role) => {
    if (B.ctx && B.ctx.profile && role === MS.session.role) return B.ctx.profile.name;
    if (role === 'owner') return MS.db.me.name;
    return basePerson(soc, role);
  };
  S.handovers = () => B.data.handovers || [];
  S.ledgerEntries = () => B.data.ledger || [];
  S.dues = () => B.data.dues || [];
  S.payments = () => B.data.payments || [];
  S.bankLines = () => B.data.bank || [];

  /* ---------- actions: each one is a database action; the database logs it ---------- */
  const A = MS.act;
  const after = async (what, toast) => {
    try { await what(); if (toast && MS.ui) MS.ui.toast(toast); }
    catch (e) { if (MS.ui) MS.ui.toast(msg(e), 'info'); }
    try { await B.refresh(); } catch (e) { note('refresh', e); }
    if (MS.render) MS.render({ shell: true });
  };
  A.decideBill = (billId, act, note, toast) => after(() => B.rpc('decide_bill', { p_bill: billId, p_act: act, p_note: note || null }), toast);
  A.verifyChain = () => B.rpc('verify_audit_chain', { p_society: SOC });
  // Only the MySociety team may rebuild the demo scenario; the database refuses anyone else
  B.resetDemo = () => {
    if (!B.roles().includes('team')) { MS.ui.toast('Only the MySociety team can reset the live demo. Use offline mode to reset your own copy.', 'info'); return; }
    after(() => B.rpc('demo_reset'), 'Demo scenario rebuilt. The log records the reset.');
  };

  /* ---------- start: restore a saved sign-in before the first screen ---------- */
  B.bootError = null;
  B.ready = loadContext().catch(e => { B.bootError = msg(e); note('start', e); });
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { B.ctx = null; MS.session.signedIn = false; } });
  // Another person may have changed things meanwhile (a handover completing on another phone moves a post).
  // When this tab comes back into view, re-read who I am and the records, at most every 20 seconds.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !B.ctx || Date.now() - (B.loadedAt || 0) < 20000) return;
    B.refresh().then(() => { if (MS.render) MS.render({ shell: true }); }, (e) => note('refresh on focus', e));
  });
})();
