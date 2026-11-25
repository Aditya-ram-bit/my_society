/* Owner-facing strings in English, Kannada and Hindi.
   Committee screens stay English-only for now (project decision).
   Kannada and Hindi are first drafts: have a native speaker review before the pitch. */
window.MS = window.MS || {};
MS.LANGS = [
  { id: 'en', label: 'English', short: 'EN', locale: 'en-IN' },
  { id: 'kn', label: 'ಕನ್ನಡ', short: 'ಕ', locale: 'kn-IN' },
  { id: 'hi', label: 'हिन्दी', short: 'हि', locale: 'hi-IN' }
];

MS.STR = {
  'nav.home':      ['Home', 'ಮುಖಪುಟ', 'होम'],
  'nav.money':     ['Money', 'ಹಣಕಾಸು', 'वित्त'],
  'nav.proposals': ['Proposals', 'ಪ್ರಸ್ತಾವನೆಗಳು', 'प्रस्ताव'],
  'nav.meetings':  ['Meetings', 'ಸಭೆಗಳು', 'बैठकें'],
  'nav.more':      ['More', 'ಇನ್ನಷ್ಟು', 'और'],
  'nav.documents': ['Documents', 'ದಾಖಲೆಗಳು', 'दस्तावेज़'],
  'nav.notices':   ['Notices', 'ಸೂಚನೆಗಳು', 'सूचनाएँ'],
  'nav.assistant': ['Ask', 'ಕೇಳಿ', 'पूछें'],
  'nav.statement': ['Flat statement', 'ಫ್ಲ್ಯಾಟ್ ಖಾತೆ ವಿವರ', 'फ्लैट का हिसाब'],
  'nav.household': ['Household', 'ಮನೆಯವರು', 'परिवार'],
  'nav.viewed':    ['Who viewed my data', 'ನನ್ನ ಮಾಹಿತಿ ನೋಡಿದವರು', 'मेरा डेटा किसने देखा'],
  'nav.requests':  ['My requests', 'ನನ್ನ ವಿನಂತಿಗಳು', 'मेरे अनुरोध'],
  'nav.societies': ['My societies', 'ನನ್ನ ಸೊಸೈಟಿಗಳು', 'मेरी सोसाइटी'],
  'nav.events':    ['Events', 'ಕಾರ್ಯಕ್ರಮಗಳು', 'कार्यक्रम'],

  'greet.m': ['Good morning', 'ಶುಭೋದಯ', 'सुप्रभात'],
  'greet.a': ['Good afternoon', 'ಶುಭ ಮಧ್ಯಾಹ್ನ', 'नमस्कार'],
  'greet.e': ['Good evening', 'ಶುಭ ಸಂಜೆ', 'शुभ संध्या'],
  'home.flat': ['Flat {f}', 'ಫ್ಲ್ಯಾಟ್ {f}', 'फ्लैट {f}'],
  'home.glance': ['{m} at a glance', '{m} ಒಂದು ನೋಟದಲ್ಲಿ', '{m} एक नज़र में'],
  'home.collected': ['Collected', 'ಸಂಗ್ರಹವಾದ ಹಣ', 'वसूली'],
  'home.collectedOf': ['from {n} of {t} flats', '{t} ರಲ್ಲಿ {n} ಫ್ಲ್ಯಾಟ್‌ಗಳಿಂದ', '{t} में से {n} फ्लैट से'],
  'home.spent': ['Bills for the month', 'ತಿಂಗಳ ಬಿಲ್‌ಗಳು', 'महीने के बिल'],
  'home.spentNote': ['{n} on hold or awaiting review', '{n} ತಡೆಯಲ್ಲಿ ಅಥವಾ ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ', '{n} रुके हुए या समीक्षा बाकी'],
  'home.reserve': ['Moved to reserves', 'ಮೀಸಲು ನಿಧಿಗೆ ಸೇರಿಸಿದ್ದು', 'रिज़र्व में डाला'],
  'home.reserveNote': ['Sinking fund, not spending', 'ಸಿಂಕಿಂಗ್ ಫಂಡ್, ಖರ್ಚಲ್ಲ', 'सिंकिंग फंड, ख़र्च नहीं'],
  'home.where': ['Where {m}’s money went', '{m} ತಿಂಗಳ ಹಣ ಎಲ್ಲಿಗೆ ಹೋಯಿತು', '{m} का पैसा कहाँ गया'],
  'home.tap': ['Tap any amount to see the bills behind it.', 'ಯಾವುದೇ ಮೊತ್ತವನ್ನು ಒತ್ತಿ, ಅದರ ಹಿಂದಿನ ಬಿಲ್‌ಗಳನ್ನು ನೋಡಿ.', 'किसी भी रकम पर टैप करें, उसके पीछे के बिल देखें।'],
  'home.vote': ['Needs your vote', 'ನಿಮ್ಮ ಮತ ಬೇಕಾಗಿದೆ', 'आपका वोट चाहिए'],
  'home.next': ['Next meeting', 'ಮುಂದಿನ ಸಭೆ', 'अगली बैठक'],
  'home.notices': ['Latest notices', 'ಇತ್ತೀಚಿನ ಸೂಚನೆಗಳು', 'ताज़ा सूचनाएँ'],
  'home.all': ['See all', 'ಎಲ್ಲಾ ನೋಡಿ', 'सब देखें'],
  'home.verified': ['Owner, verified', 'ಮಾಲೀಕರು, ಪರಿಶೀಲಿಸಲಾಗಿದೆ', 'मालिक, सत्यापित'],
  'home.tenant': ['Tenant', 'ಬಾಡಿಗೆದಾರರು', 'किरायेदार'],

  'home.money': ['Society money, {m}', 'ಸೊಸೈಟಿ ಹಣ, {m}', 'सोसाइटी का पैसा, {m}'],
  'home.withT': ['Bills with the treasurer', 'ಖಜಾಂಚಿ ಬಳಿ ಇರುವ ಬಿಲ್‌ಗಳು', 'कोषाध्यक्ष के पास बिल'],
  'home.flagged': ['{n} flagged', '{n} ಗುರುತಿಸಲಾಗಿದೆ', '{n} फ़्लैग'],
  'home.reserves': ['Reserves (sinking fund)', 'ಮೀಸಲು ನಿಧಿ', 'रिज़र्व (सिंकिंग फंड)'],
  'home.saving': ['Saving', 'ಉಳಿತಾಯ', 'बचत'],
  'home.dues': ['Your dues, flat {f}', 'ನಿಮ್ಮ ಬಾಕಿ, ಫ್ಲ್ಯಾಟ್ {f}', 'आपका बकाया, फ्लैट {f}'],
  'home.settled': ['Settled', 'ಪಾವತಿಸಲಾಗಿದೆ', 'चुकता'],
  'home.poll': ['Advisory poll', 'ಸಲಹಾ ಮತದಾನ', 'सलाहकारी पोल'],
  'home.ends': ['Ends in {n} days', '{n} ದಿನಗಳಲ್ಲಿ ಮುಗಿಯುತ್ತದೆ', '{n} दिन में बंद'],
  'home.every': ['Every figure opens its bills', 'ಪ್ರತಿ ಮೊತ್ತದ ಹಿಂದೆ ಬಿಲ್‌ಗಳಿವೆ', 'हर रकम के पीछे बिल हैं'],
  'home.online': ['Online', 'ಆನ್‌ಲೈನ್', 'ऑनलाइन'],
  'home.since': ['Owner since {y}', '{y} ರಿಂದ ಮಾಲೀಕರು', '{y} से मालिक'],
  'poll.castFlat': ['Cast your vote (flat {f})', 'ಮತ ಚಲಾಯಿಸಿ (ಫ್ಲ್ಯಾಟ್ {f})', 'वोट डालें (फ्लैट {f})'],
  'st.approved': ['Approved', 'ಅನುಮೋದಿತ', 'स्वीकृत'],
  'st.hold': ['On hold', 'ತಡೆಹಿಡಿಯಲಾಗಿದೆ', 'रोका गया'],
  'st.pending': ['Awaiting treasurer', 'ಖಜಾಂಚಿ ಪರಿಶೀಲನೆ ಬಾಕಿ', 'कोषाध्यक्ष की समीक्षा बाकी'],
  'st.open': ['Voting open', 'ಮತದಾನ ತೆರೆದಿದೆ', 'वोटिंग जारी'],
  'st.closed': ['Closed', 'ಮುಗಿದಿದೆ', 'बंद'],
  'st.upcoming': ['Upcoming', 'ಮುಂಬರುವ', 'आगामी'],
  'st.done': ['Held', 'ನಡೆದಿದೆ', 'हो चुकी'],

  'poll.voted': ['{n} of {t} flats have voted', '{t} ರಲ್ಲಿ {n} ಫ್ಲ್ಯಾಟ್‌ಗಳು ಮತ ಹಾಕಿವೆ', '{t} में से {n} फ्लैट वोट कर चुके'],
  'poll.needed': ['{n} flats needed', '{n} ಫ್ಲ್ಯಾಟ್‌ಗಳು ಬೇಕು', '{n} फ्लैट ज़रूरी'],
  'poll.more': ['{n} more to reach it', 'ಇನ್ನೂ {n} ಬೇಕು', 'अभी {n} और चाहिए'],
  'poll.reached': ['Turnout reached', 'ಬೇಕಾದ ಮತಗಳು ತಲುಪಿವೆ', 'ज़रूरी मतदान पूरा'],
  'poll.closes': ['Closes {d}', '{d} ರಂದು ಮುಗಿಯುತ್ತದೆ', '{d} को बंद'],
  'poll.yes': ['In favour', 'ಪರವಾಗಿ', 'पक्ष में'],
  'poll.no': ['Against', 'ವಿರುದ್ಧ', 'विपक्ष में'],
  'poll.abstain': ['Abstain', 'ತಟಸ್ಥ', 'तटस्थ'],
  'poll.cast': ['Cast my vote', 'ನನ್ನ ಮತ ಚಲಾಯಿಸಿ', 'मेरा वोट डालें'],
  'poll.done': ['Your vote for flat {f} is recorded.', 'ಫ್ಲ್ಯಾಟ್ {f} ಮತ ದಾಖಲಾಗಿದೆ.', 'फ्लैट {f} का वोट दर्ज हो गया।'],
  'poll.advisory': ['Advisory vote. It runs alongside the society’s official process until the legal check is complete.', 'ಸಲಹಾ ಮತ. ಕಾನೂನು ಪರಿಶೀಲನೆ ಮುಗಿಯುವವರೆಗೆ ಇದು ಸೊಸೈಟಿಯ ಅಧಿಕೃತ ಪ್ರಕ್ರಿಯೆಯ ಜೊತೆಗೆ ನಡೆಯುತ್ತದೆ.', 'सलाहकारी वोट। क़ानूनी जाँच पूरी होने तक यह सोसाइटी की आधिकारिक प्रक्रिया के साथ चलेगा।'],
  'poll.tenant': ['Only verified owners can vote.', 'ಪರಿಶೀಲಿತ ಮಾಲೀಕರು ಮಾತ್ರ ಮತ ಹಾಕಬಹುದು.', 'केवल सत्यापित मालिक वोट कर सकते हैं।'],

  'prop.why': ['Why this is proposed', 'ಈ ಪ್ರಸ್ತಾವನೆ ಏಕೆ', 'यह प्रस्ताव क्यों'],
  'prop.data': ['The data behind it', 'ಇದರ ಹಿಂದಿನ ಮಾಹಿತಿ', 'इसके पीछे का डेटा'],
  'prop.quotes': ['Quotations received', 'ಬಂದ ದರಪಟ್ಟಿಗಳು', 'मिले कोटेशन'],
  'prop.funding': ['How it is paid for', 'ಹಣ ಎಲ್ಲಿಂದ', 'पैसा कहाँ से'],
  'prop.poll': ['Your vote', 'ನಿಮ್ಮ ಮತ', 'आपका वोट'],
  'prop.by': ['Proposed by {w} on {d}', '{d} ರಂದು {w} ಪ್ರಸ್ತಾಪಿಸಿದ್ದಾರೆ', '{d} को {w} ने प्रस्तावित किया'],

  'meet.join': ['Join on Google Meet', 'Google Meet ನಲ್ಲಿ ಸೇರಿ', 'Google Meet पर जुड़ें'],
  'meet.agenda': ['Agenda', 'ಕಾರ್ಯಸೂಚಿ', 'एजेंडा'],
  'meet.minutes': ['Read the minutes', 'ನಡಾವಳಿ ಓದಿ', 'कार्यवृत्त पढ़ें'],
  'meet.live': ['Open live view', 'ನೇರ ನೋಟ ತೆರೆಯಿರಿ', 'लाइव व्यू खोलें'],
  'meet.ask': ['Ask a question', 'ಪ್ರಶ್ನೆ ಕೇಳಿ', 'सवाल पूछें'],
  'meet.askPh': ['Type your question for the chair', 'ಅಧ್ಯಕ್ಷರಿಗೆ ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ', 'अध्यक्ष के लिए अपना सवाल लिखें'],
  'meet.send': ['Send', 'ಕಳುಹಿಸಿ', 'भेजें'],
  'meet.sent': ['Sent to the chair', 'ಅಧ್ಯಕ್ಷರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ', 'अध्यक्ष को भेजा गया'],
  'meet.livepoll': ['Live poll', 'ನೇರ ಮತದಾನ', 'लाइव पोल'],
  'meet.joined': ['{n} verified owners joined', '{n} ಪರಿಶೀಲಿತ ಮಾಲೀಕರು ಸೇರಿದ್ದಾರೆ', '{n} सत्यापित मालिक जुड़े'],
  'meet.personal': ['Your link is personal. It records your attendance against flat {f}.', 'ಈ ಲಿಂಕ್ ನಿಮ್ಮದೇ. ಇದು ಫ್ಲ್ಯಾಟ್ {f} ಹಾಜರಾತಿ ದಾಖಲಿಸುತ್ತದೆ.', 'यह लिंक सिर्फ़ आपका है। यह फ्लैट {f} की हाज़िरी दर्ज करता है।'],

  'doc.flat': ['My flat', 'ನನ್ನ ಫ್ಲ್ಯಾಟ್', 'मेरा फ्लैट'],
  'doc.society': ['Society', 'ಸೊಸೈಟಿ', 'सोसाइटी'],
  'doc.masked': ['ID numbers masked', 'ಗುರುತಿನ ಸಂಖ್ಯೆ ಮರೆಮಾಡಲಾಗಿದೆ', 'पहचान संख्या छिपाई गई'],
  'doc.search': ['Search documents', 'ದಾಖಲೆಗಳನ್ನು ಹುಡುಕಿ', 'दस्तावेज़ खोजें'],

  'stmt.dues': ['Dues today', 'ಇಂದಿನ ಬಾಕಿ', 'आज का बकाया'],
  'stmt.none': ['Nothing due. You are up to date.', 'ಯಾವುದೇ ಬಾಕಿ ಇಲ್ಲ.', 'कोई बकाया नहीं।'],
  'stmt.rate': ['{a} sq ft at ₹{r} per sq ft, billed quarterly', '{a} ಚ.ಅಡಿ, ಚ.ಅಡಿಗೆ ₹{r}, ತ್ರೈಮಾಸಿಕ ಬಿಲ್', '{a} वर्ग फ़ुट, ₹{r} प्रति वर्ग फ़ुट, तिमाही बिल'],
  'stmt.receipt': ['View receipt', 'ರಸೀದಿ ನೋಡಿ', 'रसीद देखें'],
  'stmt.nopay': ['Payments are made outside MySociety, as today. This is your record.', 'ಪಾವತಿಗಳು ಈಗಿನಂತೆ MySociety ಹೊರಗೆ. ಇದು ನಿಮ್ಮ ದಾಖಲೆ.', 'भुगतान अभी की तरह MySociety के बाहर होते हैं। यह आपका रिकॉर्ड है।'],

  'ask.ph': ['Ask about your society', 'ನಿಮ್ಮ ಸೊಸೈಟಿ ಬಗ್ಗೆ ಕೇಳಿ', 'अपनी सोसाइटी के बारे में पूछें'],
  'ask.rule': ['Answers come only from the society’s records, with the source shown. A person decides; the assistant never acts on its own.', 'ಉತ್ತರಗಳು ಸೊಸೈಟಿಯ ದಾಖಲೆಗಳಿಂದ ಮಾತ್ರ, ಮೂಲದೊಂದಿಗೆ. ನಿರ್ಧಾರ ವ್ಯಕ್ತಿಯದ್ದು.', 'जवाब सिर्फ़ सोसाइटी के रिकॉर्ड से, स्रोत के साथ। फ़ैसला इंसान करता है।'],

  'more.lang': ['Language', 'ಭಾಷೆ', 'भाषा'],
  'more.text': ['Text size', 'ಅಕ್ಷರದ ಗಾತ್ರ', 'अक्षर का आकार'],
  'more.std': ['Standard', 'ಸಾಮಾನ್ಯ', 'सामान्य'],
  'more.large': ['Large', 'ದೊಡ್ಡದು', 'बड़ा'],
  'more.look': ['Appearance', 'ಬಣ್ಣದ ಶೈಲಿ', 'रूप'],
  'more.system': ['System', 'ಸಾಧನದಂತೆ', 'डिवाइस जैसा'],
  'more.light': ['Light', 'ಬೆಳಕು', 'हल्का'],
  'more.dark': ['Dark', 'ಗಾಢ', 'गहरा'],
  'more.signout': ['Sign out', 'ಸೈನ್ ಔಟ್', 'साइन आउट'],
  'more.add': ['Add a society or flat', 'ಸೊಸೈಟಿ ಅಥವಾ ಫ್ಲ್ಯಾಟ್ ಸೇರಿಸಿ', 'सोसाइटी या फ्लैट जोड़ें'],
  'more.register': ['Register a new society', 'ಹೊಸ ಸೊಸೈಟಿ ನೋಂದಾಯಿಸಿ', 'नई सोसाइटी रजिस्टर करें'],

  'c.back': ['Back', 'ಹಿಂದೆ', 'वापस'],
  'c.close': ['Close', 'ಮುಚ್ಚಿ', 'बंद करें'],
  'c.behind': ['Behind this number', 'ಈ ಮೊತ್ತದ ಹಿಂದೆ', 'इस रकम के पीछे'],
  'c.open': ['Open', 'ತೆರೆಯಿರಿ', 'खोलें'],
  'c.cancel': ['Cancel', 'ರದ್ದು', 'रद्द करें'],
  'c.month': ['This month', 'ಈ ತಿಂಗಳು', 'इस महीने'],
  'c.six': ['Last six months', 'ಕಳೆದ ಆರು ತಿಂಗಳು', 'पिछले छह महीने'],

  // Neighbourhood walk (drafts for native review)
  'nav.near': ['Neighbourhood', 'ನೆರೆಹೊರೆ', 'आस-पड़ोस'],
  'near.around': ['Around your flat', 'ನಿಮ್ಮ ಫ್ಲ್ಯಾಟ್ ಸುತ್ತಮುತ್ತ', 'आपके फ्लैट के आस-पास'],
  'near.from': ['Walking times from the {f}.', '{f} ನಿಂದ ನಡಿಗೆಯ ಸಮಯ.', '{f} से पैदल समय।'],
  'near.hint': ['Hover or tap a place in the drawing to see its distance.', 'ದೂರ ನೋಡಲು ಚಿತ್ರದಲ್ಲಿನ ಸ್ಥಳವನ್ನು ಒತ್ತಿ.', 'दूरी देखने के लिए चित्र में किसी जगह पर टैप करें।'],
  'near.walk': ['{n} min walk', '{n} ನಿಮಿಷ ನಡಿಗೆ', '{n} मिनट पैदल'],
  'near.km': ['{n} away', '{n} ದೂರ', '{n} दूर'],
  'near.unchecked': ['Not yet checked', 'ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ', 'अभी जाँचा नहीं'],
  'near.checked': ['Checked', 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ', 'जाँचा गया'],
  'near.all': ['All places and where the times come from', 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು ಮತ್ತು ಸಮಯದ ಮೂಲ', 'सभी जगहें और समय का स्रोत'],

  // Emergency (drafts for native review)
  'sos.title': ['In an emergency', 'ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ', 'आपात स्थिति में'],
  'sos.free': ['Free from any phone, day and night.', 'ಯಾವುದೇ ಫೋನ್‌ನಿಂದ ಉಚಿತ, ಹಗಲು ರಾತ್ರಿ.', 'किसी भी फ़ोन से मुफ़्त, दिन-रात।'],
  'sos.car': ['{n} min by car', 'ಕಾರಿನಲ್ಲಿ {n} ನಿಮಿಷ', 'कार से {n} मिनट'],
  'sos.dir': ['Directions', 'ದಾರಿ', 'रास्ता'],
  'sos.all': ['All helplines and nearby services', 'ಎಲ್ಲಾ ಸಹಾಯವಾಣಿಗಳು ಮತ್ತು ಹತ್ತಿರದ ಸೇವೆಗಳು', 'सभी हेल्पलाइन और पास की सेवाएँ'],
  'sos.hospital': ['Nearest hospital', 'ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ', 'सबसे नज़दीकी अस्पताल'],
  'sos.police': ['Police station', 'ಪೊಲೀಸ್ ಠಾಣೆ', 'पुलिस थाना'],
  'sos.fire': ['Fire station', 'ಅಗ್ನಿಶಾಮಕ ಠಾಣೆ', 'फ़ायर स्टेशन'],
  'help.112': ['Emergency: police, fire, ambulance', 'ತುರ್ತು: ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬ್ಯುಲೆನ್ಸ್', 'आपातकाल: पुलिस, फ़ायर, एम्बुलेंस'],
  'help.108': ['Ambulance', 'ಆಂಬ್ಯುಲೆನ್ಸ್', 'एम्बुलेंस'],
  'help.101': ['Fire', 'ಅಗ್ನಿಶಾಮಕ', 'फ़ायर ब्रिगेड'],
  'help.1091': ['Women helpline', 'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ', 'महिला हेल्पलाइन'],
  'help.1098': ['Child helpline', 'ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ', 'चाइल्ड हेल्पलाइन'],
  'help.1912': ['Power cut (BESCOM)', 'ವಿದ್ಯುತ್ ಕಡಿತ (ಬೆಸ್ಕಾಂ)', 'बिजली गुल (बेस्कॉम)'],
  'help.1916': ['Water supply (BWSSB)', 'ನೀರು ಸರಬರಾಜು (ಜಲಮಂಡಳಿ)', 'पानी की आपूर्ति (BWSSB)']
};

MS.lang = 'en';
MS.t = function (key, vars) {
  const row = MS.STR[key];
  const i = Math.max(0, MS.LANGS.findIndex(l => l.id === MS.lang));
  let s = row ? (row[i] || row[0]) : key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
};
MS.locale = () => (MS.LANGS.find(l => l.id === MS.lang) || MS.LANGS[0]).locale;
