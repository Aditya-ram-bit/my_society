/* E-office (migration 17): the accounts team asks or instructs in its own words, by voice or text, formal or
   casual, in English, Hindi or Kannada.
   1. Understanding: a small language model on this laptop (Ollama, qwen2.5:3b by default; MS.CONFIG.llm swaps
      it) picks ONE action from the list below. Where it can't be reached (a phone on a shared link), simple
      phrase rules do the same job less flexibly.
   2. Checking: flats, amounts and months are taken from the person's own words by code, never invented by the
      model; anything missing is asked for.
   3. Doing: questions are answered by the database (office_ask), which computes every figure. Anything that
      touches money or writes to owners is only prepared by the accountant (office_prepare) and happens when
      the treasurer confirms it (office_decide). The person who prepared it can never confirm it.
   Persona: neutral and factual. No opinions, praise or filler; says it can't rather than guess. */
window.MS = window.MS || {};
(function () {
  const B = MS.backend, U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};
  if (!B || !B.online) { R.office = { title: () => 'E-office', render: () => '<div class="page">' + U.head('E-office') + U.note('The e-office reads the live database. Turn it on in More, under Demo controls.', '', 'info') + '</div>' }; return; }
  const LLM = Object.assign({ url: 'http://127.0.0.1:11434', model: 'qwen2.5:3b', timeoutMs: 20000 }, (MS.CONFIG && MS.CONFIG.llm) || {});

  /* ---------- navigation: the accountant and the treasurer only ---------- */
  MS.NAV_LABEL.office = ['E-office', 'spark'];
  ['accountant', 'treasurer'].forEach(r => {
    const n = MS.NAV[r]; if (!n) return;
    MS.NAV[r] = {
      get tabs() { const t = n.tabs.slice(); if (!t.includes('office')) { t.splice(1, 0, 'office'); if (t.length > 5) t.splice(t.length - 2, 1); } return t; },
      get side() { const s = n.side; if (s[0] && !s[0][1].includes('office')) s[0][1].splice(0, 0, 'office'); return s; }
    };
  });
  const has = (r) => B.roles().includes(r);
  const SOC = () => S.soc().id;

  /* ---------- the actions ---------- */
  // ask: answered at once. prep: prepared by the accountant for the treasurer. need: values that must be present.
  const A = {
    check_payment: { t: 'ask', need: ['flat'], d: 'has a flat paid its maintenance' },
    flat_dues: { t: 'ask', need: ['flat'], d: 'every bill of a flat and whether it is paid' },
    unpaid: { t: 'ask', d: 'which or how many flats have not paid (optional month)' },
    collection: { t: 'ask', d: 'how much is collected against what is due (optional month)' },
    awaiting_match: { t: 'ask', d: 'resident payments waiting to be matched to the bank' },
    unmatched_bank: { t: 'ask', d: 'bank statement lines not matched to a payment' },
    bills_pending: { t: 'ask', d: 'bills waiting for approval' },
    bills_vendor: { t: 'ask', need: ['vendor'], d: 'bills from one vendor' },
    vendor_total: { t: 'ask', need: ['vendor'], d: 'total billed and paid to one vendor' },
    expense_by_category: { t: 'ask', d: 'spending by category (optional month)' },
    month: { t: 'ask', d: 'the month summary report (optional month)' },
    works_to_pay: { t: 'ask', d: 'finished works waiting for payment' },
    vouchers: { t: 'ask', d: 'recent payment vouchers' },
    requests: { t: 'ask', d: 'requests waiting for the treasurer' },
    voucher: { t: 'prep', need: ['payee', 'amount', 'purpose'], d: 'prepare a payment voucher' },
    work_payment: { t: 'prep', d: 'prepare the payment for a finished work (amount from the owners’ chosen quote)' },
    reminders: { t: 'prep', d: 'remind every flat that has not paid' },
    reminder_flat: { t: 'prep', need: ['flat'], d: 'remind one flat' },
    match_payments: { t: 'prep', d: 'match resident payments to the bank statement by UTR and amount' },
    help: { t: 'local', d: 'what the e-office can do' },
    unknown: { t: 'local', d: 'anything else' }
  };
  const ASK_FOR = { flat: 'Which flat? For example B-702.', vendor: 'Which vendor?', payee: 'Who is the payment to?', amount: 'How much, in rupees?', purpose: 'What is the payment for?' };

  /* ---------- reading values from the person's own words ---------- */
  const MONTHS = [['jan', 'janvari', 'january', 'ಜನವರಿ', 'जनवरी'], ['feb', 'farvari', 'february', 'ಫೆಬ್ರವರಿ', 'फरवरी'], ['mar', 'march', 'ಮಾರ್ಚ್', 'मार्च'], ['apr', 'april', 'ಏಪ್ರಿಲ್', 'अप्रैल'],
    ['ಮೇ', 'मई'], ['jun', 'june', 'ಜೂನ್', 'जून'], ['jul', 'july', 'ಜುಲೈ', 'जुलाई'], ['aug', 'august', 'agast', 'ಆಗಸ್ಟ್', 'अगस्त'], ['sep', 'sept', 'september', 'sitambar', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर'],
    ['oct', 'october', 'aktubar', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'], ['nov', 'november', 'navambar', 'ನವೆಂಬರ್', 'नवंबर'], ['dec', 'december', 'disambar', 'ಡಿಸೆಂಬರ್', 'दिसंबर']];
  const ym = (y, m) => y + '-' + String(m).padStart(2, '0');
  const get = {
    flat: (s) => {
      // block letters said or typed in Kannada or Hindi script: ಬಿ-702, बी 702
      [['A', 'ಎ|ए'], ['B', 'ಬಿ|बी'], ['C', 'ಸಿ|सी'], ['D', 'ಡಿ|डी'], ['E', 'ಇ|ई']].forEach(([l, w]) => { s = s.replace(new RegExp('(' + w + ')(?=\\s*-?\\s*\\d)', 'g'), l); });
      const m = s.match(/(^|[^a-z])([a-e])\s*-?\s*(\d{3,4})(?!\d)/i); return m ? m[2].toUpperCase() + '-' + m[3] : null; },
    month: (s) => {
      const now = new Date(), y = now.getFullYear(), cm = now.getMonth() + 1, low = s.toLowerCase();
      if (/\b(this month|is month|ee tingalu)\b|इस महीने|ಈ ತಿಂಗಳು/.test(low)) return ym(y, cm);
      if (/\b(last month|pichhle mahine|pichle mahine)\b|पिछले महीने|ಕಳೆದ ತಿಂಗಳು/.test(low)) return cm === 1 ? ym(y - 1, 12) : ym(y, cm - 1);
      const iso = low.match(/\b(20\d\d)-(0[1-9]|1[0-2])\b/); if (iso) return iso[1] + '-' + iso[2];
      for (let i = 0; i < 12; i++) {
        if (MONTHS[i].some(w => new RegExp('(^|[^\\p{L}])' + w + '([^\\p{L}]|$)', 'iu').test(low))) {
          const m = i + 1, yy = (m - cm) > 2 ? y - 1 : (cm - m) > 9 ? y + 1 : y;
          const year = low.match(/\b(20\d\d)\b/); return ym(year ? +year[1] : yy, m);
        }
      }
      return null;
    },
    amount: (s) => {
      const t = s.replace(/(^|[^a-z])[a-e]\s*-?\s*\d{3,4}(?!\d)/gi, ' ').replace(/\b20\d\d-\d\d\b/g, ' ');
      const m = t.match(/(?:₹|rs\.?|inr|rupees?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|l\b|k\b|thousand|hazaar|hazar|ಸಾವಿರ|हज़ार|हजार|लाख)?/i);
      if (!m) return null;
      let n = parseFloat(m[1].replace(/,/g, '')); const u = (m[2] || '').toLowerCase();
      if (/^(lakh|lac|l|लाख)$/.test(u)) n *= 100000; else if (u) n *= 1000;
      return n >= 1 ? Math.round(n) : null;
    }
  };
  const casual = (s) => /\b(yaar|yar|bhai|bro|pls|plz|kya|hai|hain|na|re|do|karo|bata|dikha|bhej|ok|hey|guru|maadi|swalpa)\b/i.test(s) || s === s.toLowerCase();
  // A name the model gave must appear in what was said; otherwise ask
  const inText = (v, s) => v && s.toLowerCase().includes(String(v).toLowerCase().trim());

  /* ---------- understanding: the local model, else phrase rules ---------- */
  const SYSTEM = 'You map what a housing-society accounts-team member says to ONE action. Reply with one line of JSON only: ' +
    '{"action":"<name>","args":{},"tone":"casual|formal","reply":""}\nActions:\n' +
    Object.keys(A).map(k => k + ' - ' + A[k].d + (A[k].need ? ' {' + A[k].need.join(', ') + '}' : '')).join('\n') +
    '\nRules: flats look like B-702. Months as YYYY-MM; today is ' + ym(new Date().getFullYear(), new Date().getMonth() + 1) + '. Amounts in rupees as digits. ' +
    'Copy names exactly as said. Leave out what was not said. For unknown, reply with one short question or "I can\'t do that here." No opinions, no praise, no small talk.';
  const SHOTS = [
    ['yaar B-702 ne maintenance diya kya?', { action: 'check_payment', args: { flat: 'B-702' }, tone: 'casual', reply: '' }],
    ['kitne flats ne abhi tak pay nahi kiya november ka', { action: 'unpaid', args: { month: '2026-11' }, tone: 'casual', reply: '' }],
    ['Please prepare a voucher of Rs 8,500 to AquaFix Services for the STP clamp.', { action: 'voucher', args: { payee: 'AquaFix Services', amount: 8500, purpose: 'the STP clamp' }, tone: 'formal', reply: '' }],
    ['STP wale kaam ka payment bana do', { action: 'work_payment', args: { work: 'STP' }, tone: 'casual', reply: '' }],
    ['sabko reminder bhej do jinka due hai', { action: 'reminders', args: {}, tone: 'casual', reply: '' }],
    ['How much have we collected this quarter?', { action: 'collection', args: {}, tone: 'formal', reply: '' }],
    ['GreenLeaf ke bills dikhao', { action: 'bills_vendor', args: { vendor: 'GreenLeaf' }, tone: 'casual', reply: '' }],
    ['Total paid to GreenLeaf so far?', { action: 'vendor_total', args: { vendor: 'GreenLeaf' }, tone: 'formal', reply: '' }],
    ['Match the payments with the bank statement', { action: 'match_payments', args: {}, tone: 'formal', reply: '' }],
    ['Anything waiting for my approval?', { action: 'requests', args: {}, tone: 'formal', reply: '' }],
    ['what is the weather tomorrow', { action: 'unknown', args: {}, tone: 'casual', reply: 'I can\'t do that here.' }]
  ];
  let llmState = null;   // null: not checked; true / false
  const llmCheck = async () => {
    if (llmState !== null) return llmState;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return (llmState = false);   // a shared link: not this laptop
    try { const r = await fetch(LLM.url + '/api/tags', { signal: AbortSignal.timeout(1500) }); const j = await r.json(); llmState = (j.models || []).some(m => m.name === LLM.model || m.model === LLM.model); if (llmState) askModel('help').catch(() => {}); }   // warm it up so the first question is quick
    catch (e) { llmState = false; }
    return llmState;
  };
  const askModel = async (text) => {
    const messages = [{ role: 'system', content: SYSTEM }];
    SHOTS.forEach(([u, a]) => { messages.push({ role: 'user', content: u }); messages.push({ role: 'assistant', content: JSON.stringify(a) }); });
    messages.push({ role: 'user', content: text });
    const r = await fetch(LLM.url + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(LLM.timeoutMs),
      body: JSON.stringify({ model: LLM.model, stream: false, keep_alive: '30m', options: { temperature: 0, num_predict: 120 }, messages }) });
    if (!r.ok) throw new Error('model ' + r.status);
    const c = ((await r.json()).message || {}).content || '', m = c.match(/\{[\s\S]*\}/);
    const o = m ? JSON.parse(m[0]) : null;
    if (!o || !A[o.action]) throw new Error('unreadable');
    return { action: o.action, args: o.args && typeof o.args === 'object' ? o.args : {}, tone: o.tone, reply: typeof o.reply === 'string' ? o.reply : '', by: 'model' };
  };
  const RULES = [
    // Hindi and Kannada script words sit outside \b groups (\b only knows Latin letters)
    [/\b(help|what can you|kya kar sakt|enu madbahudu)\b|मदद|ಸಹಾಯ/i, 'help'],
    // questions about what isn't matched come before the instruction to match
    [/(not|n't|never)\s+(been\s+|yet\s+)?matched|unmatched/i, (s) => /(bank|statement|credit)/i.test(s) ? 'unmatched_bank' : 'awaiting_match'],
    [/(waiting|awaiting).*(match)|match.*(waiting|pending)/i, 'awaiting_match'],
    [/(match|milao|milana).*(payment|statement|utr|bank)|(statement|bank).*(match|milao)|मिलान|ಹೊಂದಿಸ|ಹೊಂದಾಣಿಕೆ/i, 'match_payments'],
    [/(remind|reminder|yaad dila|nenapisu)|रिमाइंडर|याद दिला|ರಿಮೈಂಡರ್|ಜ್ಞಾಪನೆ|ನೆನಪಿಸ/i, (s) => get.flat(s) ? 'reminder_flat' : 'reminders'],
    [/\b(pay|payment)\b.*\b(to|ko)\b/i, (s) => get.amount(s) ? 'voucher' : null],   // "a payment of 12000 to X for Y"
    [/(voucher|payment voucher)|वाउचर|ವೋಚರ್/i, (s) => /\b(list|recent|show|dikha|last)\b/i.test(s) && !get.amount(s) ? 'vouchers' : 'voucher'],
    [/(pay|payment|bhugtan).*(work|kaam|stp|lift|pump)|(work|kaam|stp|lift|pump).*(pay|payment)/i, (s) => /\b(which|kaun|list|waiting|pending)\b/i.test(s) ? 'works_to_pay' : 'work_payment'],
    [/(pending|waiting|confirm).*(treasurer|request|approv)|requests?\b|my approval/i, 'requests'],
    [/(category|categories|kharcha|kharch|expense|spend)|खर्च|ಖರ್ಚು/i, 'expense_by_category'],
    [/(total).*(to|paid|vendor)|(kitna).*(diya|paid)/i, (s) => vendorFrom(s) ? 'vendor_total' : null],
    [/\bbills?\b|बिल|ಬಿಲ್/i, (s) => vendorFrom(s) ? 'bills_vendor' : 'bills_pending'],
    [/(report|summary|saar)|रिपोर्ट|सारांश|ವರದಿ|ರಿಪೋರ್ಟ್|ಸಾರಾಂಶ/i, 'month'],
    [/(history|all dues|saare bill|ella|hisaab|hisab|statement of)|हिसाब/i, (s) => get.flat(s) ? 'flat_dues' : null],
    [/(paid|pay|diya|due|baaki|kattid)|दिए|दिया|भुगतान|ಕಟ್ಟಿ|ಪಾವತಿ/i, (s) => get.flat(s) ? 'check_payment' : null],
    [/(unpaid|not paid|nahi (diya|kiya)|baaki|pending dues|defaulter|kattilla)|बकाया|बाकी|ಬಾಕಿ|ಕಟ್ಟಿಲ್ಲ/i, 'unpaid'],
    [/(collect|collection|jama|vasool|vasooli)|जमा|वसूल|ಸಂಗ್ರಹ/i, 'collection']
  ];
  function vendorFrom(s) { const m = s.match(/\b(?:from|of|to|ke|ka|ki)\s+([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,3})/) || s.match(/([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,3})\s+(?:ke|ka|ki)\s+bills?/i); return m ? m[1].trim() : null; }
  const byRules = (text) => {
    for (const [re, to] of RULES) { if (re.test(text)) { const a = typeof to === 'function' ? to(text) : to; if (a) return { action: a, args: {}, tone: casual(text) ? 'casual' : 'formal', reply: '', by: 'rules' }; } }
    return { action: 'unknown', args: {}, tone: casual(text) ? 'casual' : 'formal', reply: '', by: 'rules' };
  };
  // Values come from the words said; the model's are used only where the words agree
  const settle = (u, text) => {
    const a = {}, x = u.args || {};
    const flat = get.flat(text); if (flat) a.flat = flat;
    const month = get.month(text); if (month) a.month = month;
    if (u.action === 'voucher') {
      const amt = get.amount(text); if (amt) a.amount = amt;
      // "to X for Y", or in Hindi "X ko Y ke liye"
      const to = text.match(/\bto\s+(.+?)(?:\s+for\s+|\s*$|[,.])/i) || text.match(/([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,3})\s+ko\b/),
        fr = text.match(/\bfor\s+(.+?)\s*[.?!]?$/i) || text.match(/\bko\s+(.+?)\s+ke\s+liye/i);
      a.payee = inText(x.payee, text) ? String(x.payee).trim() : to ? to[1].trim() : null;
      a.purpose = inText(x.purpose, text) ? String(x.purpose).trim() : fr ? fr[1].trim() : (x.purpose ? String(x.purpose).trim() : null);
    }
    if (u.action === 'bills_vendor' || u.action === 'vendor_total') a.vendor = inText(x.vendor, text) ? String(x.vendor).trim() : vendorFrom(text);
    if (u.action === 'work_payment' && x.work && inText(x.work, text)) a.work = String(x.work).trim();
    Object.keys(a).forEach(k => { if (a[k] == null || a[k] === '') delete a[k]; });
    // Tone: in Latin letters the code decides (Hinglish words, all lower case). Kannada and Hindi script have no capitals:
    // familiar words mean casual, polite forms (कृपया, दिखाइए, भेजिए, ದಯವಿಟ್ಟು) formal, otherwise the model's guess.
    // (Not a bare -िए: दिए, किए, लिए are not polite forms.)
    const script = /[ऀ-෿]/.test(text);
    const tone = !script ? (casual(text) ? 'casual' : 'formal')
      : /यार|भाई|ಗುರು|ಮಚ್ಚ|ಮಗಾ/.test(text) ? 'casual'
      : /कृपया|आप |इए|जिए|जिये|ದಯವಿಟ್ಟು|ತಿಳಿಸಿ|ನೀವು/.test(text) ? 'formal' : (u.tone === 'casual' ? 'casual' : 'formal');
    return Object.assign({}, u, { args: a, tone });
  };

  /* ---------- answers: facts from the database, said plainly ---------- */
  const inr = U.inr, d8 = (iso) => iso ? U.date(iso) : '';
  const list = (rows) => rows.length ? '<ul class="eo-list">' + rows.map(r => '<li>' + r + '</li>').join('') + '</ul>' : '';
  const pl = (n, one, many) => n === 1 ? '1 ' + one : n + ' ' + many;
  const src = (href, label) => '<p class="eo-src">Source: <a href="#' + href + '">' + esc(label) + '</a></p>';
  const STATE = { paid: 'paid', awaiting_match: 'paid, waiting to be matched to the bank', unpaid: 'not paid' };
  const say = {
    check_payment: (r) => (r.state === 'none' ? esc(r.flat) + ' has no dues billed.'
      : r.state === 'paid' ? esc(r.flat) + ' has paid ' + inr(r.amount) + ' for ' + esc(r.label) + (r.receipt ? ' (receipt ' + esc(r.receipt) + ')' : '') + '.'
      : r.state === 'awaiting_match' ? esc(r.flat) + ' has paid ' + inr(r.amount) + ' for ' + esc(r.label) + '. It is waiting to be matched to the bank statement.'
      : esc(r.flat) + ' has not paid ' + inr(r.amount) + ' for ' + esc(r.label) + '. Due ' + esc(d8(r.due_on)) + '. Say “remind ' + esc(r.flat) + '” to prepare a reminder.') + src('collections', 'Collections'),
    flat_dues: (r) => esc(r.flat) + ':' + list((r.dues || []).map(x => esc(x.label) + ': ' + inr(x.amount) + ', ' + STATE[x.state])) + src('collections', 'Collections'),
    unpaid: (r) => r.unpaid + ' of ' + r.flats + ' flats have not paid ' + esc(r.label) + ': ' + inr(r.unpaid_amount) + ' outstanding, due ' + esc(d8(r.due_on)) + '.' +
      (r.awaiting ? ' ' + r.awaiting + ' more have paid and are waiting to be matched.' : '') + (r.sample && r.sample.length ? '<br><small>First few: ' + esc(r.sample.join(', ')) + '.</small>' : '') +
      (r.unpaid ? '<br><small>Say “send reminders” to prepare reminders for the treasurer.</small>' : '') + src('collections', 'Collections'),
    collection: (r) => 'Collected ' + inr(r.paid_amount) + ' of ' + inr(r.due_amount) + ' for ' + esc(r.label) + ' (' + r.paid + ' of ' + r.flats + ' flats). Waiting to be matched: ' + inr(r.awaiting_amount) + ' from ' + r.awaiting + ' flats. Outstanding: ' + inr(r.unpaid_amount) + '.' + src('collections', 'Collections'),
    awaiting_match: (r) => (r.count ? pl(r.count, 'payment', 'payments') + ' (' + inr(r.total) + ') ' + (r.count === 1 ? 'is' : 'are') + ' waiting to be matched:' + list(r.list.map(x => esc(x.flat) + ', ' + inr(x.amount) + ', ' + esc(x.method || '') + ' ' + esc(x.utr || ''))) + '<small>Say “match the payments” to prepare the matches.</small>' : 'No payment is waiting to be matched.') + src('collections', 'Collections'),
    unmatched_bank: (r) => (r.count ? r.count + ' bank lines (' + inr(r.total) + ') are not matched:' + list(r.list.map(x => esc(d8(x.date)) + ', ' + inr(x.amount) + ', ' + esc(x.utr || x.narration || ''))) : 'Every bank line is matched.') + src('collections', 'Collections'),
    bills_pending: (r) => (r.count ? pl(r.count, 'bill', 'bills') + ' (' + inr(r.total) + ') ' + (r.count === 1 ? 'is' : 'are') + ' waiting for approval:' + list(r.list.map(x => esc(x.vendor) + ', ' + inr(x.amount) + ', ' + esc(d8(x.date)))) : 'No bill is waiting for approval.') + src('bills', 'Bill queue'),
    bills_vendor: (r) => (r.count ? pl(r.count, 'bill', 'bills') + ' from ' + esc(r.vendor) + ', ' + inr(r.total) + ' in all:' + list(r.list.map(x => esc(x.vendor) + ', ' + inr(x.amount) + ', ' + esc(d8(x.date)) + ', ' + esc(x.status))) : 'No bills from ' + esc(r.vendor) + '.') + src('bills', 'Bill queue'),
    vendor_total: (r) => esc(r.vendor) + ': bills approved ' + inr(r.bills_approved) + ', waiting ' + inr(r.bills_pending) + ', paid by voucher ' + inr(r.vouchers) + '.' + src('bills', 'Bill queue'),
    expense_by_category: (r) => (r.list.length ? 'Bills for ' + esc(r.period) + ', ' + inr(r.total) + ':' + list(r.list.map(x => esc(U.cat ? U.cat(x.cat) : x.cat) + ': ' + inr(x.total) + ' (' + x.bills + ')')) : 'No bills for ' + esc(r.period || 'that month') + '.') + src('money', 'Money'),
    month: (r) => esc(r.period) + ': ' + r.flats_paid + ' flats paid, bills ' + inr(r.bills_total) + ', reserve ' + inr(r.reserve) + (r.other_label ? ', ' + esc(r.other_label) + ' ' + inr(r.other_amount) : '') + '.' + src('money', 'Money'),
    works_to_pay: (r) => r.count ? pl(r.count, 'finished work is', 'finished works are') + ' waiting for payment:' + list(r.list.map(x => '<a href="#work-' + esc(x.id) + '">' + esc(x.title) + '</a>: ' + esc(x.vendor) + ', ' + inr(x.amount))) + '<small>Say “prepare the payment for ' + esc(r.list[0].title) + '”.</small>' : 'No finished work is waiting for payment.',
    vouchers: (r) => r.list.length ? 'Recent vouchers:' + list(r.list.map(x => esc(x.no) + ': ' + inr(x.amount) + ' to ' + esc(x.payee) + ', ' + esc(x.purpose))) : 'No vouchers yet.',
    requests: (r) => r.list.length ? r.list.length + ' waiting for the treasurer:' + list(r.list.map(x => esc(x.summary) + ' <small>(' + esc(x.by) + ')</small>')) : 'Nothing is waiting for the treasurer.'
  };
  const HELP = '<p>Say or type what you need. For example:</p>' + list(['Has B-702 paid?', 'Kitne flats ka maintenance baaki hai?', 'How much have we collected?', 'Prepare a voucher of ₹8,500 to AquaFix Services for the STP clamp',
    'Pay the STP work', 'Send reminders to the unpaid flats', 'Match the payments with the bank statement', 'Bills pending?', 'November report'].map(esc)) +
    '<small>Questions are answered at once. Payments, reminders and matches are prepared by the accountant and done only when the treasurer confirms.</small>';

  /* ---------- the conversation ---------- */
  const O = B.office = B.office || { log: [], busy: false };
  const push = (who, html) => { O.log.push({ who, html }); if (O.log.length > 60) O.log.shift(); };
  // What was meant: the model if it is here, the phrase rules if not (or if the model gave up); values from the words
  async function understand(text) {
    let u = null;
    if (await llmCheck()) { try { u = await askModel(text); } catch (e) { console.warn('[e-office] model', e.message); } }
    const r = byRules(text);
    if (!u || u.action === 'unknown') { if (!u || r.action !== 'unknown') u = r; }
    const s = settle(u, text);
    // Take the phrase rules' complete action over the model's when the model's lacks what it needs (a flat, an amount),
    // or when the words are in Hindi or Kannada script, where the small model is weakest
    if (u !== r && r.action !== 'unknown' && r.action !== s.action && (lacks(s) || /[ऀ-෿]/.test(text))) { const s2 = settle(r, text); if (!lacks(s2)) return s2; }
    return s;
  }
  const lacks = (s) => (A[s.action].need || []).some(k => s.args[k] == null);
  MS.eoffice = { understand, rulesOnly: (text) => settle(byRules(text), text) };
  async function handle(text) {
    text = text.trim(); if (!text || O.busy) return;
    O.busy = true; push('me', esc(text)); MS.render();
    try {
      const u = await understand(text);
      const spec = A[u.action], miss = (spec.need || []).filter(k => u.args[k] == null);
      const how = '<small class="eo-how">' + (u.by === 'model' ? 'Understood on this laptop' : 'Understood by phrase rules') + ': ' + esc(u.action.replace(/_/g, ' ')) + (Object.keys(u.args).length ? ', ' + esc(Object.entries(u.args).map(([k, v]) => k + ' ' + v).join(', ')) : '') + '</small>';
      if (u.action === 'help') push('app', HELP);
      else if (u.action === 'unknown') push('app', esc(/\?$/.test(u.reply || '') ? u.reply : 'I can’t do that here.') + ' Say “help” to see what I can do.');
      else if (miss.length) push('app', esc(ASK_FOR[miss[0]]) + how);
      else if (spec.t === 'ask') { const r = await B.rpc('office_ask', { p_society: SOC(), p_kind: u.action, p_args: u.args }); push('app', say[u.action](r) + how); }
      else if (!has('accountant')) push('app', 'The accountant prepares this; you confirm it once it is prepared.' + how);
      else {
        const r = await B.rpc('office_prepare', { p_society: SOC(), p_kind: u.action, p_args: u.args, p_said: text });
        push('app', (u.tone === 'casual' ? 'Prepared. ' : 'Prepared for the treasurer: ') + esc(r.summary) + ' Nothing happens until the treasurer confirms.' + how);
        B.drop('eo:');
      }
    } catch (e) { push('app', esc(B.msg(e))); }
    finally { O.busy = false; MS.render(); const inp = document.getElementById('eo-in'); if (inp) inp.focus(); }
  }

  /* ---------- the screen ---------- */
  const reqs = () => B.get('eo:list', () => B.rpc('office_list', { p_society: SOC() }));
  // What a confirmed request did, in one line (plain text)
  const outcome = (x) => !x ? '' : x.voucher ? 'Voucher ' + x.voucher + '.'
    : x.matched != null ? pl(x.matched, 'payment', 'payments') + ' matched.'
    : x.flats != null ? pl(x.on_app, 'owner', 'owners') + ' reminded in the app.' + (x.not_on_app ? ' ' + pl(x.not_on_app, 'flat has', 'flats have') + ' no owner on the app; remind ' + (x.not_on_app === 1 ? 'it' : 'them') + ' another way.' : '') : '';
  R.office = {
    title: () => 'E-office',
    render() {
      if (!has('accountant') && !has('treasurer')) return '<div class="page">' + U.head('E-office') + U.note('The e-office is for the accountant and the treasurer.', '', 'lock') + '</div>';
      if (llmState === null) llmCheck().then(() => { if (location.hash === '#office') MS.render(); });
      const L = reqs(), data = L.state === 'ok' ? L.data : { me: {}, requests: [] }, pend = data.requests.filter(r => r.status === 'pending'), done = data.requests.filter(r => r.status !== 'pending').slice(0, 6);
      const reqRow = (r) => '<li class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><b>' + esc(r.summary) + '</b><small>Prepared by ' + esc(r.prepared_by) + ', ' + esc(U.dateTime(r.prepared_at)) + (r.said ? '. Said: “' + esc(r.said) + '”' : '') + '</small>' +
        (r.status !== 'pending' ? '<small>' + esc({ done: 'Confirmed', rejected: 'Not confirmed', cancelled: 'Withdrawn' }[r.status]) + (r.decided_by ? ' by ' + esc(r.decided_by) : '') + (r.note ? ': ' + esc(r.note) : '') + (r.status === 'done' && outcome(r.result) ? '. ' + esc(outcome(r.result)) : '') + '</small>' : '') + '</div><div class="row-end cluster">' +
        (r.status === 'pending' && data.me.confirms && !r.mine ? '<button class="btn btn-primary btn-sm" data-eo="ok" data-id="' + r.id + '">Confirm</button><button class="btn btn-ghost btn-sm" data-eo="no" data-id="' + r.id + '">Reject</button>'
          : r.status === 'pending' && r.mine ? '<span class="muted">Waiting for the treasurer</span> <button class="link-btn" data-eo="withdraw" data-id="' + r.id + '">Withdraw</button>'
          : r.status === 'pending' ? '<span class="muted">Waiting</span>' : '') + '</div></li>';
      const mode = llmState === true ? 'Understanding runs on this laptop (' + esc(LLM.model) + '); nothing you say leaves it.' : llmState === false ? 'Understanding by simple phrases here. The fuller language model runs only on the presenter’s laptop.' : 'Checking the language model…';
      return '<div class="page">' + U.head('E-office', 'Ask or instruct in your own words, by voice or text. Questions are answered from the books. Payments, reminders and matches are prepared by the accountant and happen only when the treasurer confirms.') +
        (pend.length ? '<section class="panel" style="margin-bottom:16px"><h2 class="pad-h">' + (data.me.confirms ? 'To confirm' : 'Waiting for the treasurer') + '</h2><ul class="rows">' + pend.map(reqRow).join('') + '</ul></section>' : '') +
        '<section class="panel pad stack eo-chat"><div class="eo-log" id="eo-log" aria-live="polite">' +
          (O.log.length ? O.log.map(m => '<div class="eo-msg ' + m.who + '">' + m.html + '</div>').join('') : '<div class="eo-msg app">' + HELP + '</div>') +
          (O.busy ? '<div class="eo-msg app muted">Working…</div>' : '') + '</div>' +
          '<form data-eoform="say" class="cluster eo-say"><input class="input" id="eo-in" name="q" autocomplete="off" placeholder="For example: Has B-702 paid?" aria-label="Ask or instruct" value="' + esc((document.getElementById('eo-in') || {}).value || '') + '"' + (O.busy ? ' disabled' : '') + '>' +
          MS.dictate.button('eo-in', 'Speak') + '<button class="btn btn-primary" type="submit"' + (O.busy ? ' disabled' : '') + '>' + I('send') + '<span class="sr-only">Send</span></button></form>' +
          '<p class="faint">' + mode + '</p></section>' +
        (done.length ? '<section class="panel" style="margin-top:16px"><h2 class="pad-h">Recent</h2><ul class="rows">' + done.map(reqRow).join('') + '</ul></section>' : '') + '</div>';
    }
  };
  // after each render: keep the newest message in view, and while someone is chatting keep the cursor in the box
  // (the list reloads in the background after a prepare and redraws the page; typing must not go nowhere)
  const scroll = () => {
    const l = document.getElementById('eo-log'); if (!l) return;
    l.scrollTop = l.scrollHeight;
    const i = document.getElementById('eo-in'), a = document.activeElement;
    if (O.typing && i && !i.disabled && a !== i && (!a || a === document.body)) i.focus();
  };
  new MutationObserver(scroll).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerdown', e => { O.typing = !!e.target.closest('.eo-say'); }, true);

  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-eoform]'); if (!f) return;
    e.preventDefault();
    if (f.dataset.eoform === 'say') { const q = f.elements.q.value; f.elements.q.value = ''; O.typing = true; handle(q); }
    if (f.dataset.eoform === 'no') decide(f.dataset.id, false, f.elements.note.value, f.querySelector('[type="submit"]'), f.querySelector('.err-msg'));
  });
  // Speaking: the answer goes in as soon as the sentence ends
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-wk="mic"][data-t="eo-in"]'); if (m) { e.stopImmediatePropagation(); O.typing = false; MS.dictate.start(m, el => { const v = el.value; el.value = ''; handle(v); }); return; }
    const el = e.target.closest('[data-eo]'); if (!el) return;
    const id = el.dataset.id, k = el.dataset.eo;
    if (k === 'ok') decide(id, true, null, el);
    if (k === 'no') U.sheet('Not confirmed', '<form data-eoform="no" data-id="' + id + '" class="stack" novalidate><p>Say why, so the accountant can fix it. They see your reason; the log keeps it.</p><label class="field"><span>Reason</span><input class="input" name="note" maxlength="500"></label><p class="err-msg" hidden></p><button class="btn btn-primary" type="submit">Send back</button></form>');
    if (k === 'withdraw') run(el, 'Withdrawing…', () => B.rpc('office_cancel', { p_request: id }), 'Withdrawn.');
  }, true);
  const run = async (el, label, fn, ok) => {
    const html = el.innerHTML; el.disabled = true; el.textContent = label;
    try { const r = await fn(); U.toast(typeof ok === 'function' ? ok(r) : ok, 'check'); B.drop('eo:'); B.drop('wk:'); B.refresh().then(() => MS.render({ shell: true }), () => MS.render()); return r; }
    catch (e) { el.disabled = false; el.innerHTML = html; U.toast(B.msg(e), 'info'); return null; }
  };
  function decide(id, ok, note, el, err) {
    if (ok) return run(el, 'Confirming…', () => B.rpc('office_decide', { p_request: id, p_approve: true }), r => 'Confirmed.' + (outcome(r.result) ? ' ' + outcome(r.result) : ''));
    (async () => {
      const html = el.innerHTML; el.disabled = true; el.textContent = 'Sending…';
      try { await B.rpc('office_decide', { p_request: id, p_approve: false, p_note: note }); U.closeSheet(); U.toast('Sent back to the accountant.', 'check'); B.drop('eo:'); MS.render(); }
      catch (e) { el.disabled = false; el.innerHTML = html; err.textContent = B.msg(e); err.hidden = false; }
    })();
  }
  const baseHome = MS.homeRoute;
  MS.homeRoute = () => MS.session.role === 'accountant' ? 'office' : baseHome();
})();
