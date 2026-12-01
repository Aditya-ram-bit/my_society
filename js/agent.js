/* Ask as an agent: searches every record the person's role may see, across all screens, and combines what it finds.
   1. index: bills, decisions, documents (each line), notices, meetings, votes and quotations, monthly figures,
      the flat statement, household, who viewed my data, requests, committee, society details, places and emergency services
   2. search: words from the question (Kannada and Hindi mapped to the same terms), weighted by rarity, with boosts for
      who / when / why / how-much questions, the month asked about, and the screen being looked at
   3. answer: the best matches from different sources, each with its figures and a link, plus a total when asked
   4. memory: short follow-ups ("and last year?", "why?") continue the previous question; an identical answer is not repeated
   Local and deterministic: it finds and adds up records, it never invents a figure. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon;
  const L3 = { en: 0, kn: 1, hi: 2 };
  const T = {
    found: ['Here’s what I found in the records:', 'ದಾಖಲೆಗಳಲ್ಲಿ ಸಿಕ್ಕಿದ್ದು:', 'रिकॉर्ड में यह मिला:'],
    also: ['Also related ({n})', 'ಇದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ್ದು ({n})', 'इससे जुड़ा ({n})'],
    foundMany: ['I found this in {n} places:', 'ಇದು {n} ಕಡೆ ಸಿಕ್ಕಿದೆ:', 'यह {n} जगह मिला:'],
    total: ['Total of these bills', 'ಈ ಬಿಲ್‌ಗಳ ಒಟ್ಟು', 'इन बिलों का कुल'],
    sameAgain: ['That’s the same as my last answer. Here is what else the records hold:', 'ಇದು ನನ್ನ ಹಿಂದಿನ ಉತ್ತರದಂತೆಯೇ ಇದೆ. ದಾಖಲೆಗಳಲ್ಲಿ ಇನ್ನೂ ಇರುವುದು:', 'यह मेरे पिछले जवाब जैसा ही है। रिकॉर्ड में और यह है:'],
    recordLang: ['', 'ದಾಖಲೆಗಳ ಪಠ್ಯ ಮೂಲ ಭಾಷೆಯಲ್ಲಿ ಇದೆ.', 'रिकॉर्ड का पाठ मूल भाषा में है।'],
    cont: ['Continuing from your last question.', 'ನಿಮ್ಮ ಹಿಂದಿನ ಪ್ರಶ್ನೆಯಿಂದ ಮುಂದುವರಿದು.', 'आपके पिछले सवाल से आगे।']
  };
  const tr = (lang, k, v) => { let s = (T[k][L3[lang]] || T[k][0]); if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };

  /* ---------- words ---------- */
  const STOP = new Set(('a an the is are was were be been of to in on at for from by with and or but not no do does did can could will would should ' +
    'what which who whom whose when where why how much many me my i we our you your it its this that these those there here about any some all ' +
    'tell show give please know get got has have had am than then so if into up out over under also just only very more most let us ' +
    'है हैं था थे का की के को में से पर और या क्या कौन कब कहाँ क्यों कैसे कितना कितने कितनी यह वह इस उस मेरा मेरी मेरे हम आप जी तो भी ' +
    'ಇದು ಅದು ಈ ಆ ಏನು ಯಾರು ಯಾವಾಗ ಎಲ್ಲಿ ಏಕೆ ಹೇಗೆ ಎಷ್ಟು ನನ್ನ ನಮ್ಮ ನೀವು ಮತ್ತು ಅಥವಾ ಇದೆ ಇವೆ ಆಗಿದೆ ಬಗ್ಗೆ').split(/\s+/));
  // Question words in Kannada or Hindi, mapped to the English terms the records use (drafts; extend freely)
  const SYN = {
    'पानी': 'water', 'बिजली': 'electricity power', 'सुरक्षा': 'security guard', 'सफ़ाई': 'housekeeping', 'सफाई': 'housekeeping', 'लिफ्ट': 'lift', 'लिफ़्ट': 'lift',
    'कैमरा': 'camera cctv', 'कैमरे': 'camera cctv offline', 'सीसीटीवी': 'cctv camera', 'घंटे': 'hours', 'ಗಂಟೆ': 'hours', 'ಕ್ಯಾಮೆರಾಗಳು': 'camera cctv offline', 'मीटिंग': 'meeting', 'बैठक': 'meeting', 'सभा': 'meeting', 'वोट': 'vote poll', 'प्रस्ताव': 'proposal',
    'बिल': 'bill', 'कोषाध्यक्ष': 'treasurer', 'सचिव': 'secretary', 'अध्यक्ष': 'president chair', 'सूचना': 'notice', 'नोटिस': 'notice', 'कार्यक्रम': 'event',
    'योग': 'yoga', 'दस्तावेज़': 'document', 'अनुरोध': 'request', 'परिवार': 'household family', 'किसने देखा': 'viewed opened', 'बकाया': 'dues statement', 'रसीद': 'receipt',
    'कीट': 'pest', 'प्लंबिंग': 'plumbing', 'डीज़ल': 'diesel', 'डीजल': 'diesel', 'कावेरी': 'cauvery', 'झील': 'lake', 'स्कूल': 'school', 'अस्पताल': 'hospital',
    'कोरम': 'quorum', 'लाइसेंस': 'licence', 'मंज़ूरी': 'approval approved', 'कोटेशन': 'quotation', 'सस्ता': 'cheapest quotation', 'वसूली': 'collected', 'रिज़र्व': 'reserves sinking',
    'बगीचा': 'garden', 'वेतन': 'salaries staff', 'ऑडिट': 'audit', 'बंद': 'shutdown off offline', 'रुका': 'hold', 'रोका': 'hold', 'फ़ैसला': 'decision', 'निर्णय': 'decision',
    'ನೀರು': 'water', 'ವಿದ್ಯುತ್': 'electricity power', 'ಭದ್ರತೆ': 'security guard', 'ಸ್ವಚ್ಛತೆ': 'housekeeping', 'ಲಿಫ್ಟ್': 'lift', 'ಕ್ಯಾಮೆರಾ': 'camera cctv',
    'ಸಭೆ': 'meeting', 'ಮತ': 'vote poll', 'ಪ್ರಸ್ತಾವನೆ': 'proposal', 'ಬಿಲ್': 'bill', 'ಖಜಾಂಚಿ': 'treasurer', 'ಕಾರ್ಯದರ್ಶಿ': 'secretary', 'ಅಧ್ಯಕ್ಷ': 'president chair',
    'ಸೂಚನೆ': 'notice', 'ಕಾರ್ಯಕ್ರಮ': 'event', 'ಯೋಗ': 'yoga', 'ದಾಖಲೆ': 'document', 'ವಿನಂತಿ': 'request', 'ಮನೆಯವರು': 'household family', 'ಬಾಕಿ': 'dues statement',
    'ರಸೀದಿ': 'receipt', 'ಕೀಟ': 'pest', 'ಕೊಳಾಯಿ': 'plumbing', 'ಡೀಸೆಲ್': 'diesel', 'ಕಾವೇರಿ': 'cauvery', 'ಕೆರೆ': 'lake', 'ಶಾಲೆ': 'school', 'ಆಸ್ಪತ್ರೆ': 'hospital',
    'ಕೋರಂ': 'quorum', 'ಪರವಾನಗಿ': 'licence', 'ಅನುಮೋದನೆ': 'approval approved', 'ದರಪಟ್ಟಿ': 'quotation', 'ಅಗ್ಗ': 'cheapest quotation', 'ವಸೂಲಿ': 'collected',
    'ಮೀಸಲು': 'reserves sinking', 'ಉದ್ಯಾನ': 'garden', 'ವೇತನ': 'salaries staff', 'ಸ್ಥಗಿತ': 'shutdown off', 'ತಡೆ': 'hold', 'ನಿರ್ಧಾರ': 'decision', 'ನೋಡಿದವರು': 'viewed opened'
  };
  // English words that mean the same as words in the records
  const ALIAS = {
    cheapest: 'quotation lowest', cheaper: 'quotation lowest', cheap: 'quotation lowest', quote: 'quotation', quotes: 'quotation', price: 'quotation amount',
    shut: 'shutdown', shutoff: 'shutdown', cameras: 'camera cctv', camera: 'cctv', offline: 'offline fault', diesel: 'diesel fuels generator', generator: 'diesel',
    agm: 'agm minutes general', decide: 'carried item', decided: 'carried item', decision: 'hold approve', approved: 'approve', approve: 'approve', elevator: 'lift',
    family: 'household', viewed: 'viewed opened checked', seen: 'viewed opened', approval: 'approval waiting', flagged: 'flag', license: 'licence', licenses: 'licence',
    sewage: 'stp', poll: 'vote', voting: 'vote', meeting: 'meeting', gbm: 'meeting general', guards: 'security guard', guard: 'security',
    cleaning: 'housekeeping', electricity: 'electricity power', power: 'electricity', fund: 'reserves sinking', reserve: 'reserves sinking', savings: 'reserves sinking',
    paid: 'collected paid receipt', collection: 'collected', due: 'dues', owe: 'dues', water: 'water', tanker: 'water tanker', renewal: 'licence expires valid',
    expire: 'licence expires valid', expiry: 'licence expires valid', minutes: 'minutes', complaint: 'request', ticket: 'request', tenant: 'household tenant'
  };
  const MONTHS = [['january', 'jan', 'ಜನವರಿ', 'जनवरी'], ['february', 'feb', 'ಫೆಬ್ರವರಿ', 'फ़रवरी', 'फरवरी'], ['march', 'mar', 'ಮಾರ್ಚ್', 'मार्च'], ['april', 'apr', 'ಏಪ್ರಿಲ್', 'अप्रैल'],
    ['may', 'ಮೇ', 'मई'], ['june', 'jun', 'ಜೂನ್', 'जून'], ['july', 'jul', 'ಜುಲೈ', 'जुलाई'], ['august', 'aug', 'ಆಗಸ್ಟ್', 'अगस्त'], ['september', 'sept', 'sep', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर', 'सितम्बर'],
    ['october', 'oct', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'], ['november', 'nov', 'ನವೆಂಬರ್', 'नवंबर', 'नवम्बर'], ['december', 'dec', 'ಡಿಸೆಂಬರ್', 'दिसंबर', 'दिसम्बर']];
  const INTENT = {
    who: [['who', 'whom', 'whose', 'कौन', 'किसने', 'किसका', 'ಯಾರು', 'ಯಾರ'], ['people', 'decision', 'viewlog', 'household', 'ownerq', 'notice', 'proposal']],
    when: [['when', 'date', 'time', 'कब', 'तारीख़', 'ಯಾವಾಗ', 'ದಿನಾಂಕ'], ['meeting', 'event', 'notice', 'proposal', 'request', 'doc']],
    money: [['how much', 'cost', 'spend', 'spent', 'amount', '₹', 'rupee', 'total', 'paid', 'कितना', 'ख़र्च', 'खर्च', 'रकम', 'ಎಷ್ಟು', 'ಖರ್ಚು', 'ಮೊತ್ತ'], ['bill', 'month', 'proposal', 'statement', 'doc']],
    why: [['why', 'reason', 'क्यों', 'वजह', 'ಏಕೆ', 'ಯಾಕೆ', 'ಕಾರಣ'], ['bill', 'decision', 'proposal']],
    status: [['status', 'pending', 'progress', 'waiting', 'स्थिति', 'ಸ್ಥಿತಿ'], ['request', 'ownerq', 'bill']]
  };
  const TOTALWORDS = ['total', 'altogether', 'sum', 'combined', 'कुल', 'मिलाकर', 'ಒಟ್ಟು'];
  const FOLLOW = ['and ', 'what about', 'how about', 'also ', 'same for', 'और ', 'और?', 'aur ', 'ಮತ್ತು', 'ಹಾಗೂ', 'ಹಾಗಾದರೆ'];
  const PRONOUN = [' it', 'that', 'them', 'those', 'उस', 'उसका', 'उसे', 'वह', 'ಅದು', 'ಅದರ', 'ಅವು'];

  const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}₹\-\s]/gu, ' ');
  const stem = w => /^[a-z]+$/.test(w) && w.length > 4 ? w.replace(/(ings|ing|ies|es|ed|s)$/, '') : w;
  const toks = s => norm(s).split(/\s+/).filter(w => w && !STOP.has(w)).map(stem);
  const hasAny = (q, list) => list.some(w => q.includes(w));

  /* ---------- 1. the index ---------- */
  function index(soc) {
    const role = MS.session.role, committee = ['treasurer', 'secretary', 'chair', 'office'].includes(role), tenant = role === 'tenant';
    const flat = S.myFlat(soc), items = [];
    const add = (o) => { o.tt = toks(o.title); o.xt = toks(o.title + ' ' + o.text); items.push(o); };
    const cat3 = c => (MS.CATS[c] || [c]).join(' ');
    const mon = m => new Date(m + '-15T12:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toLowerCase();

    add({ type: 'society', title: soc.name + ' details', href: '#society', text: 'society details flats wings ' + soc.wings.join(' ') + ' maintenance rate per sq ft billing ' + soc.billing + ' quorum bye-laws registered ' + soc.law + ' reserves sinking fund average flat area resident owners ' + soc.city + ' ' + (soc.otherApp || ''),
      show: () => '<b>' + esc(soc.name) + '</b>: ' + soc.flats + ' flats in wings ' + esc(soc.wings.join(', ')) + '. Maintenance ₹' + soc.rate.toFixed(2) + ' per sq ft, billed ' + esc(soc.billing.toLowerCase()) + '. Quorum ' + soc.quorumPct + '% of flats. Reserves ' + U.lakh(soc.reserves) + '.' });
    const roles = { chair: 'President', secretary: 'Secretary', treasurer: 'Treasurer', office: 'Office manager' };
    add({ type: 'people', title: 'Committee: president, secretary, treasurer, office manager', href: '#society', rank: 1.4, text: 'committee members who runs ' + Object.keys(soc.committee).map(k => (k === 'chair' ? 'president chair ' : k + ' ') + soc.committee[k]).join(' '),
      show: () => Object.keys(soc.committee).map(k => esc(roles[k] || k) + ': <b>' + esc(soc.committee[k]) + '</b>').join(', ') });
    if (tenant) {
      S.notices(soc).forEach(n => add({ type: 'notice', title: n.title, href: '#notice-' + n.id, date: n.date, text: 'notice ' + n.body + ' ' + n.by, show: () => '<b>' + esc(n.title) + '</b> (' + U.date(n.date) + '). ' + esc(n.body) }));
      S.events(soc).forEach(e => add({ type: 'event', title: e.title, href: '#events', date: e.when, text: 'event ' + e.where, show: () => '<b>' + esc(e.title) + '</b>: ' + U.date(e.when, { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + U.time(e.when) + ', ' + esc(e.where) }));
      addPlaces(soc, add); return items;
    }
    (MS.db.months[soc.id] || []).forEach(r => {
      const mo = S.month(soc, r.m);
      add({ type: 'month', title: 'Money in ' + mon(r.m), href: '#money', m: r.m, text: 'month collected paid flats maintenance bills total spent approved hold pending reserves sinking ' + mon(r.m),
        show: () => '<b>' + esc(U.monthName(r.m)) + '</b>: ' + mo.paid + ' of ' + mo.flats + ' flats paid, ' + U.inr(mo.collected) + ' collected. Bills ' + U.inr(mo.total) + (mo.approved ? ' (' + U.inr(mo.approved) + ' approved' + (mo.held ? ', ' + U.inr(mo.held) + ' on hold' : '') + (mo.pending ? ', ' + U.inr(mo.pending) + ' waiting' : '') + ')' : '') + '. ' + U.inr(mo.reserve) + ' to reserves.<br><small class="faint">' + mo.paid + ' × ' + U.inr(mo.perFlat) + ' = ' + U.inr(mo.collected) + '</small>' });
    });
    const oi = MS.db.otherIncome[soc.id] || {};
    Object.keys(oi).forEach(m => add({ type: 'month', title: 'Other income ' + mon(m), href: '#money', m, text: 'other income ' + oi[m].label, show: () => esc(oi[m].label) + ', ' + esc(U.monthName(m)) + ': ' + U.inr(oi[m].amount) }));
    S.bills(soc).forEach(b => {
      add({ type: 'bill', title: b.vendor + ' ' + (MS.CATS[b.cat] || [b.cat])[0], href: '#bill-' + b.id, m: b.m, amount: b.amount, cat: b.cat, id: b.id,
        text: 'bill invoice vendor ' + cat3(b.cat) + ' ' + b.inv + ' ' + mon(b.m) + ' ' + b.status + (b.status === 'hold' ? ' on hold' : '') + ' ' + (b.lines || []).map(l => l[0]).join(' ') + (b.flag ? ' flag flagged ' + b.flag.title + ' ' + b.flag.detail + ' ' + b.flag.rule : ''),
        show: () => '<b>' + esc(b.vendor) + '</b>, ' + esc(U.cat(b.cat)) + ', ' + esc(U.monthName(b.m)) + ': ' + U.inr(b.amount) + ' <span class="faint">(' + esc(MS.t(b.status === 'hold' ? 'st.hold' : 'st.' + b.status)) + ')</span>' +
          (b.flag ? '<br>' + esc(b.flag.title) + '. ' + esc(b.flag.detail) : '') + (b.hist && b.hist[1] ? '<br><small class="faint">3-month average ' + U.inr(b.hist[1]) + '. ' + U.inr(b.amount) + ' ÷ ' + U.inr(b.hist[1]) + ' = ' + (b.amount / b.hist[1]).toFixed(2) + '×</small>' : '') });
    });
    S.decisions(soc).forEach(d => {
      const b = S.bill(d.bill) || { vendor: '', cat: '', amount: 0 };
      add({ type: 'decision', title: 'Decision on ' + b.vendor + ' bill', href: '#decisions', date: d.at, text: 'decision ' + (d.act === 'hold' ? 'hold held put on hold' : 'approve approved released') + ' ' + d.by + ' ' + d.note + ' ' + b.vendor + ' ' + cat3(b.cat),
        show: () => '<b>' + esc(d.by) + '</b> ' + (d.act === 'hold' ? 'put the ' : 'approved the ') + esc(b.vendor) + ' bill (' + U.inr(b.amount) + ') on ' + U.date(d.at.slice(0, 10)) + (d.note ? ': “' + esc(d.note) + '”' : '') + (d.reverses ? ' <span class="faint">(reverses an earlier hold)</span>' : '') });
    });
    S.docs(soc).filter(d => d.scope === 'society' || (d.scope === 'committee' && committee) || (d.scope === 'flat' && flat && d.flat === flat.flat && role === 'owner')).forEach(d => {
      const lines = (d.body || []).filter(l => !/^Sample text/.test(l));
      const days = d.expires ? Math.round((new Date(d.expires) - new Date('2026-11-25')) / 864e5) : null;
      add({ type: 'doc', title: d.title, href: '#doc-' + d.id, date: d.date, lines, text: 'document ' + d.type + ' ' + lines.join(' ') + (d.expires ? ' licence valid expires renewal ' + d.expires : ''),
        show: (ctx) => {
          const pick = lines.map(l => [l, toks(l).filter(w => ctx.qt.has(w)).length]).sort((a, b) => b[1] - a[1]).filter((x, i) => x[1] > 0 || i === 0).slice(0, 3).map(x => x[0]);
          return '<b>' + esc(d.title) + '</b>' + (days != null ? ' <span class="faint">(valid until ' + U.date(d.expires) + ', ' + days + ' days left)</span>' : '') + '<br>' + pick.map(esc).join('<br>');
        } });
    });
    S.notices(soc).forEach(n => add({ type: 'notice', title: n.title, href: '#notice-' + n.id, date: n.date, text: 'notice ' + n.body + ' ' + n.by, show: () => '<b>' + esc(n.title) + '</b> (' + U.date(n.date) + ', ' + esc(n.by) + '). ' + esc(n.body) }));
    S.events(soc).forEach(e => add({ type: 'event', title: e.title, href: '#events', date: e.when, text: 'event ' + e.where, show: () => '<b>' + esc(e.title) + '</b>: ' + U.date(e.when, { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + U.time(e.when) + ', ' + esc(e.where) }));
    S.meetings(soc).forEach(m => add({ type: 'meeting', title: m.title, href: '#meeting-' + m.id, date: m.when, text: 'meeting ' + m.status + ' ' + m.where + ' agenda ' + (m.agenda || []).join(' '),
      show: () => '<b>' + esc(m.title) + '</b>: ' + U.date(m.when, { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + U.time(m.when) + ', ' + esc(m.where) + '.' + (m.agenda ? '<br>Agenda: ' + m.agenda.map(esc).join('; ') : '') }));
    S.proposals(soc).forEach(p => {
      const st = S.pollStats(p, soc), q = (p.quotes || []).slice().sort((a, b) => a.amount - b.amount);
      add({ type: 'proposal', title: p.title, href: '#proposal-' + p.id, date: p.created, text: 'proposal vote poll ' + p.status + ' ' + p.by + ' ' + p.reason + ' ' + (p.funding || '') + ' quotation ' + q.map(x => x.vendor + ' ' + x.note).join(' '),
        show: () => '<b>' + esc(p.title) + '</b> (' + esc(p.by) + '). ' + st.voted + ' of ' + st.total + ' flats have voted; ' + st.needed + ' needed (' + soc.flats + ' × ' + p.thresholdPct + '%). Closes ' + U.date(p.closes) + '.' +
          (q.length ? '<br>Quotations, lowest first: ' + q.map(x => esc(x.vendor) + ' ' + U.inr(x.amount) + (x.pick ? ' (recommended)' : '')).join(', ') + '.' : '') + (p.myVote ? '<br>You voted “' + esc(MS.t('poll.' + p.myVote)) + '”.' : '') });
    });
    if (role === 'owner' && flat) {
      const st = MS.db.statement[soc.id + ':' + flat.flat] || [];
      const inv = st.filter(e => e.kind === 'invoice').reduce((a, e) => a + e.amount, 0), rec = st.filter(e => e.kind === 'receipt').reduce((a, e) => a + e.amount, 0);
      add({ type: 'statement', title: 'Flat ' + flat.flat + ' statement', href: '#statement', text: 'statement dues owe paid receipt invoice maintenance quarter payment ' + st.map(e => e.label + ' ' + e.ref).join(' '),
        show: () => 'Flat ' + esc(flat.flat) + ': ' + U.inr(inv) + ' billed, ' + U.inr(rec) + ' received, so ' + (inv - rec > 0 ? U.inr(inv - rec) + ' is due' : 'nothing is due') + '. Last receipt ' + esc((st.filter(e => e.kind === 'receipt').slice(-1)[0] || {}).ref || '–') + '.<br><small class="faint">' + flat.sqft.toLocaleString('en-IN') + ' sq ft × ₹' + soc.rate.toFixed(2) + ' × 3 months = ' + U.inr(flat.sqft * soc.rate * 3) + ' a quarter</small>' });
      (MS.db.household || []).forEach(h => add({ type: 'household', title: h.name, href: '#household', text: 'household family member tenant access ' + h.rel + ' ' + h.access, show: () => '<b>' + esc(h.name) + '</b>, ' + esc(h.rel) + ': ' + esc(h.access) }));
      (MS.db.viewLog || []).forEach(v => add({ type: 'viewlog', title: 'Viewed by ' + v.who, href: '#viewed', date: v.at, text: 'who viewed opened checked my data record ' + v.what, show: () => '<b>' + esc(v.who) + '</b>, ' + U.dateTime(v.at) + ': ' + esc(v.what) }));
    }
    (MS.db.requests || []).filter(r => r.soc === soc.id).forEach(r => add({ type: 'request', title: r.title, href: '#requests', date: r.created, text: 'request complaint status ' + r.status + ' due ' + (r.by || ''), show: () => '<b>' + esc(r.title) + '</b>: ' + esc(r.status) + (r.due ? ', due ' + U.date(r.due) : '') }));
    if (['secretary', 'chair'].includes(role)) S.ownerQueue(soc).forEach(o => add({ type: 'ownerq', title: o.name + ' ' + o.flat, href: '#owners', date: o.at, text: 'owner approval waiting queue flat ' + o.flat + ' ' + o.claim + ' ' + o.evidence + ' ' + o.via, show: () => '<b>' + esc(o.name) + '</b>, flat ' + esc(o.flat) + ' (' + esc(o.claim) + '): ' + esc(o.evidence) + ' via ' + esc(o.via) + '. ' + (S.registerMatch(o).ok ? 'Matches the register.' : 'Does not match the register.') }));
    addPlaces(soc, add);
    return items;
  }
  function addPlaces(soc, add) {
    S.nearPlaces(soc).forEach(p => add({ type: 'place', title: p.name, href: '#neighbourhood', text: 'nearby walk distance how far ' + p.kind + ' ' + p.id, show: () => '<b>' + esc(p.name) + '</b> (' + esc(p.kind) + '): ' + esc(MS.t('near.walk', { n: p.min })) + ', ' + U.dist(p.km) + '. <a href="' + esc(S.directions(soc, p.q, 'walking')) + '" target="_blank" rel="noopener noreferrer">' + esc(MS.t('sos.dir')) + '</a>' }));
    S.emergency(soc).forEach(p => add({ type: 'place', title: p.name, href: '#neighbourhood', text: 'emergency ' + p.type + ' ' + p.kind + ' nearest by car distance ' + (p.tollFree ? 'toll free ' + p.tollFree : ''), show: () => '<b>' + esc(p.name) + '</b> (' + esc(p.kind) + '): ' + esc(MS.t('sos.car', { n: p.car })) + ', ' + U.dist(p.km) + (p.tollFree ? ', toll-free <a href="tel:' + p.tollFree.replace(/\s/g, '') + '">' + esc(p.tollFree) + '</a>' : '') + '. <a href="' + esc(S.directions(soc, p.q)) + '" target="_blank" rel="noopener noreferrer">' + esc(MS.t('sos.dir')) + '</a>' }));
    S.helplines(soc).forEach(h => add({ type: 'place', title: 'Helpline ' + h.n, href: '#neighbourhood', text: 'helpline phone number call toll free ' + MS.STR[h.k].join(' '), show: () => '<a href="tel:' + h.n + '"><b>' + esc(h.n) + '</b></a>: ' + esc(MS.t(h.k)) }));
  }

  /* ---------- 2. search ---------- */
  function search(soc, query, opts) {
    const items = index(soc), q = ' ' + query.toLowerCase() + ' ';
    let expanded = query;
    Object.keys(SYN).forEach(w => { if (q.includes(w)) expanded += ' ' + SYN[w]; });
    toks(query).forEach(w => { if (ALIAS[w]) expanded += ' ' + ALIAS[w]; });
    const qt = new Set(toks(expanded));
    const monthIx = MONTHS.findIndex(ms => ms.some(w => new RegExp('(^|[^\\p{L}])' + w + '($|[^\\p{L}])', 'u').test(q)));
    const month = monthIx >= 0 ? '2026-' + String(monthIx + 1).padStart(2, '0') : null;
    const df = {}; items.forEach(it => new Set(it.xt).forEach(w => { df[w] = (df[w] || 0) + 1; }));
    const N = items.length, idf = w => Math.log(1 + N / (df[w] || 0.5));
    const boosts = Object.values(INTENT).filter(([words]) => hasAny(q, words)).flatMap(([, types]) => types);
    const sc = MS.lastScreen || {}, onId = sc.param;
    const scored = items.map(it => {
      let s = 0; const tset = new Set(it.tt), xset = new Set(it.xt);
      qt.forEach(w => {
        if (tset.has(w)) s += 2.2 * idf(w);
        else if (xset.has(w)) s += idf(w);
        else if (w.length >= 5 && it.xt.some(x => x.length >= 5 && (x.startsWith(w) || w.startsWith(x)))) s += 0.5 * idf(w);
      });
      if (s > 0 && boosts.includes(it.type)) s *= 1.35 * (it.rank || 1);
      if (s > 0 && month && it.m) s *= it.m === month ? 1.6 : 0.6;
      if (s > 0 && onId && it.href && it.href.endsWith('-' + onId)) s *= 1.5;   // the screen being looked at
      if (opts && opts.prefer && opts.prefer.has(it.href + it.title)) s *= 1.3;   // follow-up: stay near the last answer
      if (opts && opts.exclude && opts.exclude.has(it.href + it.title)) s = 0;
      return { it, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    return { hits: scored, qt, month };
  }

  /* ---------- 3. answer ---------- */
  const mem = {};
  MS.agent = {
    /* Turn a short follow-up into a full question, using the last one in this chat */
    expand(raw) {
      const key = MS.session.soc + ':' + MS.session.role, m = mem[key], q = ' ' + raw.toLowerCase().trim() + ' ';
      // A follow-up starts with "and / what about", points back ("it", "that"), or has no topic of its own ("why?", "how much?")
      const n = toks(raw).length;
      const starts = FOLLOW.some(f => q.trim().startsWith(f.trim()));
      if (m && m.lastQ && (starts || n === 0 || (n <= 2 && hasAny(q, PRONOUN)))) {
        return { q: m.lastQ + ' ' + raw, followUp: true };
      }
      return { q: raw, followUp: false };
    },
    remember(raw, a) { const key = MS.session.soc + ':' + MS.session.role; mem[key] = Object.assign(mem[key] || {}, { lastQ: raw, lastHtml: a && a.html, lastIds: a && a.ids }); },
    last() { return mem[MS.session.soc + ':' + MS.session.role] || {}; },
    answer(query, lang, opts) {
      const soc = S.soc(), last = this.last();
      let { hits, qt } = search(soc, query, { prefer: opts && opts.followUp ? new Set(last.lastIds || []) : null });
      if (!hits.length || hits[0].s < 2.2) return null;
      const pick = (list) => { const best = list[0].s; return list.filter((h, i) => i < 4 && h.s >= best * 0.45); };
      let top = pick(hits), note = '';
      const ids = top.map(h => h.it.href + h.it.title);
      if (last.lastIds && ids.join('|') === last.lastIds.join('|')) {   // same sources as last time: show what else there is
        const rest = hits.filter(h => !last.lastIds.includes(h.it.href + h.it.title));
        if (rest.length && rest[0].s >= 1.5) { top = pick(rest); note = '<p class="how">' + esc(tr(lang, 'sameAgain')) + '</p>'; }
      }
      const ctx = { qt };
      // Only add up bills whose category or vendor was named; "October" or "bill" alone isn't enough
      const named = h => toks(h.it.title + ' ' + (MS.CATS[h.it.cat] || []).join(' ')).some(w => qt.has(w) && !['bill', 'invoice', 'vendor'].includes(w));
      const bills = top.filter(h => h.it.type === 'bill' && named(h));
      const totalAsked = bills.length > 1 && hasAny(' ' + query.toLowerCase() + ' ', TOTALWORDS.concat(['how much', 'कितना', 'ಎಷ್ಟು']));
      // Answer with the best match; anything else goes under "Also related" so it can't be misread as the answer
      const main = totalAsked ? top : top.slice(0, 1), more = totalAsked ? [] : top.slice(1);
      let html = note + '<p>' + esc(main.length > 1 ? tr(lang, 'foundMany', { n: main.length }) : tr(lang, 'found')) + '</p><ul class="ask-hits">' + main.map(h => '<li>' + h.it.show(ctx) + '</li>').join('') + '</ul>' +
        (more.length ? '<details class="ask-more"><summary>' + esc(tr(lang, 'also', { n: more.length })) + '</summary><ul class="ask-hits">' + more.map(h => '<li>' + h.it.show(ctx) + '</li>').join('') + '</ul></details>' : '');
      if (totalAsked) {
        const sum = bills.reduce((a, h) => a + h.it.amount, 0);
        html += '<p><b>' + esc(tr(lang, 'total')) + ': ' + U.inr(sum) + '</b></p><p class="how">' + esc(bills.map(h => U.inr(h.it.amount)).join(' + ') + ' = ' + U.inr(sum)) + '</p>';
      }
      if (lang !== 'en') html += '<p class="how">' + esc(tr(lang, 'recordLang')) + '</p>';
      if (opts && opts.followUp) html = '<p class="how">' + esc(tr(lang, 'cont')) + '</p>' + html;
      const sources = top.map(h => ({ label: h.it.title.length > 42 ? h.it.title.slice(0, 40) + '…' : h.it.title, href: h.it.href }))
        .filter((s, i, a) => a.findIndex(x => x.href === s.href) === i);
      return { html, sources, ids: top.map(h => h.it.href + h.it.title), score: top[0].s };
    },
    // for debugging in the console: MS.agent.search('cheapest cctv quote')
    search: (q) => search(S.soc(), q).hits.slice(0, 6).map(h => [Math.round(h.s * 10) / 10, h.it.type, h.it.title])
  };
})();
