/* Ask, upgraded: screen-aware, helps people find their way, answers from the audited accounts with the working shown,
   and replies in English, Kannada or Hindi (the language of the question, else the app's language).
   Still local and rule-based for the demo: every figure is worked out here from the records, never guessed, and every
   answer shows its source. It prepares and explains; it never approves, holds or votes.
   Wraps MS.answer from assistant.js: questions this file doesn't recognise fall through to the original answers.
   Backend seam: a hosted model can later phrase answers, but the numbers must still come from these functions.
   Kannada and Hindi are drafts for native review, like the rest of the app. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, esc = U.esc, I = U.icon;
  const legacy = MS.answer;
  const L3 = { en: 0, kn: 1, hi: 2 };
  if (MS.CATS && !MS.CATS.other) MS.CATS.other = ['Other', 'ಇತರೆ', 'अन्य'];

  /* ---------- strings: [English, Kannada, Hindi] ---------- */
  const T = {
    intro: ['I can see you’re on {s}. Ask about anything on this screen, where to find something, or the society’s accounts. I answer only from the records and show the working.',
      'ನೀವು {s} ಪುಟದಲ್ಲಿದ್ದೀರಿ. ಈ ಪುಟದಲ್ಲಿರುವ ಯಾವುದೇ ವಿಷಯ, ಏನನ್ನಾದರೂ ಎಲ್ಲಿ ಹುಡುಕುವುದು, ಅಥವಾ ಸೊಸೈಟಿಯ ಲೆಕ್ಕಗಳ ಬಗ್ಗೆ ಕೇಳಿ. ನಾನು ದಾಖಲೆಗಳಿಂದ ಮಾತ್ರ ಉತ್ತರಿಸುತ್ತೇನೆ ಮತ್ತು ಲೆಕ್ಕಾಚಾರ ತೋರಿಸುತ್ತೇನೆ.',
      'आप अभी {s} पर हैं। इस स्क्रीन की किसी भी चीज़, कुछ कहाँ मिलेगा, या सोसाइटी के हिसाब के बारे में पूछें। मैं सिर्फ़ रिकॉर्ड से जवाब देता हूँ और पूरा हिसाब दिखाता हूँ।'],
    reading: ['Reading this screen: {s}', 'ಈ ಪರದೆ: {s}', 'यह स्क्रीन: {s}'],
    langs: ['Ask in English, ಕನ್ನಡ or हिन्दी.', 'English, ಕನ್ನಡ ಅಥವಾ हिन्दी ಯಲ್ಲಿ ಕೇಳಿ.', 'English, ಕನ್ನಡ या हिन्दी में पूछें।'],
    fullPage: ['Open the full chat', 'ಪೂರ್ಣ ಚಾಟ್ ತೆರೆಯಿರಿ', 'पूरी चैट खोलें'],
    calcHow: ['Worked out on your device:', 'ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ಲೆಕ್ಕ ಹಾಕಲಾಗಿದೆ:', 'आपके डिवाइस पर ही हिसाब लगाया:'],
    englishOnly: ['', 'ಈ ಉತ್ತರ ಸದ್ಯಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಇದೆ.', 'यह जवाब अभी सिर्फ़ अंग्रेज़ी में है।'],
    // navigation
    navTo: ['To open {t}:', '{t} ತೆರೆಯಲು:', '{t} खोलने के लिए:'],
    navTab: ['On a phone: tap {x} in the bar at the bottom.', 'ಫೋನ್‌ನಲ್ಲಿ: ಕೆಳಗಿನ ಪಟ್ಟಿಯಲ್ಲಿ {x} ಒತ್ತಿ.', 'फ़ोन पर: नीचे की पट्टी में {x} दबाएँ।'],
    navSide: ['On a laptop: in the menu on the left, {x}.', 'ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ: ಎಡಗಡೆಯ ಮೆನುವಿನಲ್ಲಿ {x}.', 'लैपटॉप पर: बाईं ओर के मेन्यू में {x}।'],
    navDoc: ['It’s a document: open {d}, then choose “{x}”.', 'ಇದು ಒಂದು ದಾಖಲೆ: {d} ತೆರೆದು “{x}” ಆಯ್ಕೆಮಾಡಿ.', 'यह एक दस्तावेज़ है: {d} खोलें, फिर “{x}” चुनें।'],
    navBtn: ['Or use the button below.', 'ಅಥವಾ ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ.', 'या नीचे का बटन दबाएँ।'],
    go: ['Take me there', 'ಅಲ್ಲಿಗೆ ಕರೆದೊಯ್ಯಿ', 'वहाँ ले चलें'],
    navNo: ['That screen isn’t part of the {r} view. Switch role under More to see it.', 'ಈ ಪರದೆ {r} ನೋಟದಲ್ಲಿ ಇಲ್ಲ. ನೋಡಲು ‘ಇನ್ನಷ್ಟು’ ನಲ್ಲಿ ಪಾತ್ರ ಬದಲಿಸಿ.', 'यह स्क्रीन {r} व्यू में नहीं है। देखने के लिए ‘और’ में भूमिका बदलें।'],
    navList: ['I can take you to:', 'ನಾನು ನಿಮ್ಮನ್ನು ಇಲ್ಲಿಗೆ ಕರೆದೊಯ್ಯಬಹುದು:', 'मैं आपको यहाँ ले जा सकता हूँ:'],
    // screen
    scrHome: ['This is your home screen for {soc}. In {m}: {col} collected from {paid} of {flats} flats, bills of {bills}, of which {pend} is still waiting for the treasurer, and {res} moved to reserves. Further down: the open vote, places nearby, emergency numbers and notices.',
      'ಇದು {soc} ನ ನಿಮ್ಮ ಮುಖಪುಟ. {m} ತಿಂಗಳಲ್ಲಿ: {flats} ರಲ್ಲಿ {paid} ಫ್ಲ್ಯಾಟ್‌ಗಳಿಂದ {col} ಸಂಗ್ರಹ, {bills} ಬಿಲ್‌ಗಳು, ಅದರಲ್ಲಿ {pend} ಇನ್ನೂ ಖಜಾಂಚಿಯ ಬಳಿ ಬಾಕಿ, ಮತ್ತು {res} ಮೀಸಲು ನಿಧಿಗೆ. ಕೆಳಗೆ: ನಡೆಯುತ್ತಿರುವ ಮತದಾನ, ಹತ್ತಿರದ ಸ್ಥಳಗಳು, ತುರ್ತು ಸಂಖ್ಯೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು.',
      'यह {soc} की आपकी होम स्क्रीन है। {m} में: {flats} में से {paid} फ्लैट से {col} वसूली, {bills} के बिल, जिनमें से {pend} अभी कोषाध्यक्ष के पास बाकी, और {res} रिज़र्व में। नीचे: चालू वोट, आस-पास की जगहें, आपातकालीन नंबर और सूचनाएँ।'],
    scrMoney: ['This screen shows {soc}’s money. In {m}, bills total {bills}: {appr} approved, {held} on hold and {pend} waiting for the treasurer. Largest: {top}.',
      'ಈ ಪರದೆ {soc} ನ ಹಣಕಾಸು ತೋರಿಸುತ್ತದೆ. {m} ತಿಂಗಳ ಬಿಲ್‌ಗಳು ಒಟ್ಟು {bills}: {appr} ಅನುಮೋದಿತ, {held} ತಡೆಯಲ್ಲಿ, {pend} ಖಜಾಂಚಿಯ ಬಳಿ ಬಾಕಿ. ಅತಿ ದೊಡ್ಡವು: {top}.',
      'यह स्क्रीन {soc} का हिसाब दिखाती है। {m} के बिल कुल {bills}: {appr} मंज़ूर, {held} रुके हुए, {pend} कोषाध्यक्ष के पास बाकी। सबसे बड़े: {top}।'],
    scrBill: ['This is {v}’s bill for {m}: {amt}. The 3-month average is {avg}, so it is {x} times the usual amount. Status: {st}.',
      'ಇದು {m} ತಿಂಗಳ {v} ಬಿಲ್: {amt}. 3 ತಿಂಗಳ ಸರಾಸರಿ {avg}, ಅಂದರೆ ಸಾಮಾನ್ಯಕ್ಕಿಂತ {x} ಪಟ್ಟು. ಸ್ಥಿತಿ: {st}.',
      'यह {m} का {v} का बिल है: {amt}। 3 महीने का औसत {avg} है, यानी सामान्य से {x} गुना। स्थिति: {st}।'],
    flagged: ['Flagged: {f}', 'ಗುರುತಿಸಲಾಗಿದೆ: {f}', 'चिह्नित: {f}'],
    hLast: ['Last month', 'ಕಳೆದ ತಿಂಗಳು', 'पिछला महीना'],
    hAvg: ['3-month average', '3 ತಿಂಗಳ ಸರಾಸರಿ', '3 महीने का औसत'],
    hYear: ['Same month last year', 'ಕಳೆದ ವರ್ಷದ ಇದೇ ತಿಂಗಳು', 'पिछले साल का यही महीना'],
    scrProp: ['This is the proposal “{p}”. {v} of {t} flats have voted; it needs {n}, so {left}. Voting closes on {c}.',
      'ಇದು “{p}” ಪ್ರಸ್ತಾವನೆ. {t} ರಲ್ಲಿ {v} ಫ್ಲ್ಯಾಟ್‌ಗಳು ಮತ ಹಾಕಿವೆ; {n} ಬೇಕು, ಆದ್ದರಿಂದ {left}. ಮತದಾನ {c} ರಂದು ಮುಗಿಯುತ್ತದೆ.',
      'यह “{p}” प्रस्ताव है। {t} में से {v} फ्लैट वोट कर चुके हैं; {n} चाहिए, इसलिए {left}। वोटिंग {c} को बंद होगी।'],
    moreNeeded: ['{n} more are needed', 'ಇನ್ನೂ {n} ಬೇಕು', '{n} और चाहिए'],
    reached: ['turnout is reached', 'ಅಗತ್ಯ ಮತಗಳು ಸಿಕ್ಕಿವೆ', 'ज़रूरी मतदान हो चुका है'],
    scrDoc: ['This is “{d}”, {p} pages, dated {dt}. What it says:', 'ಇದು “{d}”, {p} ಪುಟಗಳು, ದಿನಾಂಕ {dt}. ಇದರಲ್ಲಿರುವುದು:', 'यह “{d}” है, {p} पन्ने, तारीख़ {dt}। इसमें लिखा है:'],
    docLang: ['', 'ದಾಖಲೆಯ ಪಠ್ಯ ಮೂಲ ಭಾಷೆಯಲ್ಲಿ ಇದೆ.', 'दस्तावेज़ का पाठ मूल भाषा में है।'],
    scrStmt: ['This is the statement for flat {f}: {inv} billed and {rec} received, so {due}.', 'ಇದು ಫ್ಲ್ಯಾಟ್ {f} ನ ಖಾತೆ ವಿವರ: {inv} ಬಿಲ್ ಮತ್ತು {rec} ಸ್ವೀಕರಿಸಲಾಗಿದೆ, ಆದ್ದರಿಂದ {due}.', 'यह फ्लैट {f} का हिसाब है: {inv} का बिल और {rec} मिले, इसलिए {due}।'],
    noDues: ['nothing is due', 'ಯಾವುದೇ ಬಾಕಿ ಇಲ್ಲ', 'कुछ बकाया नहीं'],
    dues: ['{a} is due', '{a} ಬಾಕಿ ಇದೆ', '{a} बकाया है'],
    scrNear: ['This screen shows places around {soc}. Nearest on foot: {p}. Nearest hospital: {h}.', 'ಈ ಪರದೆ {soc} ಸುತ್ತಮುತ್ತಲಿನ ಸ್ಥಳಗಳನ್ನು ತೋರಿಸುತ್ತದೆ. ನಡಿಗೆಗೆ ಹತ್ತಿರ: {p}. ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ: {h}.', 'यह स्क्रीन {soc} के आस-पास की जगहें दिखाती है। पैदल सबसे पास: {p}। सबसे पास अस्पताल: {h}।'],
    scrOther: ['You’re on {s}. Ask me about anything here, or where to find something else.', 'ನೀವು {s} ಪುಟದಲ್ಲಿದ್ದೀರಿ. ಇಲ್ಲಿರುವ ಯಾವುದರ ಬಗ್ಗೆಯೂ, ಅಥವಾ ಬೇರೆ ಏನನ್ನಾದರೂ ಎಲ್ಲಿ ಹುಡುಕುವುದು ಎಂದು ಕೇಳಿ.', 'आप {s} पर हैं। यहाँ की किसी भी चीज़ के बारे में, या कुछ और कहाँ मिलेगा, पूछें।'],
    // emergency and places
    sosHead: ['In an emergency, call 112 (police, fire, ambulance) or 108 (ambulance). Both are free from any phone.', 'ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 112 (ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬ್ಯುಲೆನ್ಸ್) ಅಥವಾ 108 (ಆಂಬ್ಯುಲೆನ್ಸ್) ಗೆ ಕರೆ ಮಾಡಿ. ಎರಡೂ ಯಾವುದೇ ಫೋನ್‌ನಿಂದ ಉಚಿತ.', 'आपात स्थिति में 112 (पुलिस, फ़ायर, एम्बुलेंस) या 108 (एम्बुलेंस) पर कॉल करें। दोनों किसी भी फ़ोन से मुफ़्त हैं।'],
    sosNear: ['Nearest by road from the main gate:', 'ಮುಖ್ಯ ದ್ವಾರದಿಂದ ರಸ್ತೆ ಮೂಲಕ ಹತ್ತಿರದವು:', 'मुख्य गेट से सड़क के रास्ते सबसे पास:'],
    placeAns: ['{p} is a {w} walk from the main gate ({d}).', '{p} ಮುಖ್ಯ ದ್ವಾರದಿಂದ {w} ನಡಿಗೆ ({d}).', '{p} मुख्य गेट से {w} पैदल ({d})।'],
    placeList: ['Walking times from the main gate:', 'ಮುಖ್ಯ ದ್ವಾರದಿಂದ ನಡಿಗೆಯ ಸಮಯ:', 'मुख्य गेट से पैदल समय:'],
    viaMaps: ['From Google Maps routes. The secretary has checked {n} of {t}.', 'Google Maps ಮಾರ್ಗಗಳಿಂದ. ಕಾರ್ಯದರ್ಶಿ {t} ರಲ್ಲಿ {n} ಪರಿಶೀಲಿಸಿದ್ದಾರೆ.', 'Google Maps के रास्तों से। सचिव ने {t} में से {n} जाँचे हैं।'],
    // audited accounts
    aTitle: ['Audited accounts, {fy} (year to {d}):', 'ಲೆಕ್ಕಪರಿಶೋಧಿತ ಲೆಕ್ಕಗಳು, {fy} ({d} ವರೆಗಿನ ವರ್ಷ):', 'ऑडिट किया हुआ हिसाब, {fy} ({d} तक का साल):'],
    aInc: ['Maintenance collected', 'ಸಂಗ್ರಹವಾದ ನಿರ್ವಹಣಾ ಶುಲ್ಕ', 'वसूला गया मेंटेनेंस'],
    aOth: ['Other income', 'ಇತರೆ ಆದಾಯ', 'अन्य आय'],
    aExp: ['Expenditure', 'ಖರ್ಚು', 'ख़र्च'],
    aSink: ['Moved to the sinking fund', 'ಸಿಂಕಿಂಗ್ ಫಂಡ್‌ಗೆ ವರ್ಗಾವಣೆ', 'सिंकिंग फंड में डाला'],
    aSurplus: ['Surplus for the year', 'ವರ್ಷದ ಉಳಿತಾಯ', 'साल की बचत'],
    aSurplusHow: ['Working: {a} + {b} − {c} − {d} = {e}. Money moved to the sinking fund is saving, so it is kept apart from spending.', 'ಲೆಕ್ಕ: {a} + {b} − {c} − {d} = {e}. ಸಿಂಕಿಂಗ್ ಫಂಡ್‌ಗೆ ಹೋದ ಹಣ ಉಳಿತಾಯ, ಖರ್ಚಲ್ಲ.', 'हिसाब: {a} + {b} − {c} − {d} = {e}। सिंकिंग फंड का पैसा बचत है, ख़र्च नहीं।'],
    aBilled: ['Due for the year: {f} flats × {s} sq ft × ₹{r} × 12 months = {b}', 'ವರ್ಷದ ಬಾಕಿ: {f} ಫ್ಲ್ಯಾಟ್ × {s} ಚ.ಅಡಿ × ₹{r} × 12 ತಿಂಗಳು = {b}', 'साल का देय: {f} फ्लैट × {s} वर्ग फ़ुट × ₹{r} × 12 महीने = {b}'],
    aRate: ['Collected {c} of {b}, so {p}% was realised. About {g} was not collected.', '{b} ರಲ್ಲಿ {c} ಸಂಗ್ರಹವಾಗಿದೆ, ಅಂದರೆ {p}% ವಸೂಲಿ. ಸುಮಾರು {g} ಸಂಗ್ರಹವಾಗಿಲ್ಲ.', '{b} में से {c} वसूला गया, यानी {p}%। लगभग {g} वसूल नहीं हुआ।'],
    aPerFlat: ['Spending per flat: {e} ÷ {f} flats ÷ 12 months = {p} a month.', 'ಪ್ರತಿ ಫ್ಲ್ಯಾಟ್ ಖರ್ಚು: {e} ÷ {f} ಫ್ಲ್ಯಾಟ್ ÷ 12 ತಿಂಗಳು = ತಿಂಗಳಿಗೆ {p}.', 'हर फ्लैट का ख़र्च: {e} ÷ {f} फ्लैट ÷ 12 महीने = {p} महीना।'],
    aPerSqft: ['That is {p} ÷ {s} sq ft = ₹{q} per sq ft, against the ₹{r} rate.', 'ಅಂದರೆ {p} ÷ {s} ಚ.ಅಡಿ = ಪ್ರತಿ ಚ.ಅಡಿಗೆ ₹{q}, ದರ ₹{r}.', 'यानी {p} ÷ {s} वर्ग फ़ुट = ₹{q} प्रति वर्ग फ़ुट, दर ₹{r} के मुक़ाबले।'],
    aSinkNow: ['Sinking fund on {d}: {a}. Since then {n} monthly transfers of {m} = {t}. Balance now: {a} + {t} = {b}.', '{d} ರಂದು ಸಿಂಕಿಂಗ್ ಫಂಡ್: {a}. ಅನಂತರ {m} ರ {n} ಮಾಸಿಕ ವರ್ಗಾವಣೆಗಳು = {t}. ಈಗಿನ ಮೊತ್ತ: {a} + {t} = {b}.', '{d} को सिंकिंग फंड: {a}। उसके बाद {m} के {n} मासिक ट्रांसफ़र = {t}। अब बैलेंस: {a} + {t} = {b}।'],
    aMatch: ['This matches the reserves shown in the app.', 'ಇದು ಆ್ಯಪ್‌ನಲ್ಲಿ ತೋರಿಸಿರುವ ಮೀಸಲು ಮೊತ್ತಕ್ಕೆ ಹೊಂದುತ್ತದೆ.', 'यह ऐप में दिखाए गए रिज़र्व से मेल खाता है।'],
    aHead: ['{c} in {fy}: {a}, which is {p}% of all spending, or about {m} a month.', '{fy} ರಲ್ಲಿ {c}: {a}, ಒಟ್ಟು ಖರ್ಚಿನ {p}%, ಅಂದರೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು {m}.', '{fy} में {c}: {a}, यानी कुल ख़र्च का {p}%, या लगभग {m} महीना।'],
    aHeadNow: ['This year, {mn}’s {c} bills came to {a}.', 'ಈ ವರ್ಷ {mn} ತಿಂಗಳ {c} ಬಿಲ್‌ಗಳು {a}.', 'इस साल {mn} के {c} बिल {a} के रहे।'],
    aTop: ['Largest spending heads in {fy}:', '{fy} ರಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಖರ್ಚಿನ ಬಾಬ್ತುಗಳು:', '{fy} में सबसे बड़े ख़र्च:'],
    aTotal: ['Total', 'ಒಟ್ಟು', 'कुल'],
    aShare: ['share', 'ಪಾಲು', 'हिस्सा'],
    aNote: ['Worked out on this device from the audited figures. Nothing is estimated.', 'ಲೆಕ್ಕಪರಿಶೋಧಿತ ಅಂಕಿಗಳಿಂದ ಈ ಸಾಧನದಲ್ಲೇ ಲೆಕ್ಕ ಹಾಕಲಾಗಿದೆ. ಯಾವುದೂ ಅಂದಾಜಲ್ಲ.', 'ऑडिट के आँकड़ों से इसी डिवाइस पर निकाला गया। कुछ भी अनुमान नहीं।'],
    aNone: ['There are no audited accounts on record for {soc} yet.', '{soc} ಗೆ ಇನ್ನೂ ಲೆಕ್ಕಪರಿಶೋಧಿತ ಲೆಕ್ಕಗಳು ದಾಖಲೆಯಲ್ಲಿಲ್ಲ.', '{soc} का ऑडिट किया हुआ हिसाब अभी रिकॉर्ड में नहीं है।'],
    srcAudit: ['Audited accounts, {fy}', 'ಲೆಕ್ಕಪರಿಶೋಧಿತ ಲೆಕ್ಕಗಳು, {fy}', 'ऑडिट हिसाब, {fy}']
  };
  let LANG = 'en';
  const tr = (k, v) => { const row = T[k]; let s = row ? (row[L3[LANG]] || row[0]) : k; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };

  // Kannada script → Kannada, Devanagari → Hindi, otherwise the app's language
  const detect = (q) => /[ಀ-೿]/.test(q) ? 'kn' : /[ऀ-ॿ]/.test(q) ? 'hi' : (MS.lang || 'en');
  const has = (q, words) => words.some(w => q.includes(w));
  const src = (label, href) => ({ label, href });
  const goBtn = (href, label) => '<p class="ask-acts"><a class="btn btn-primary" href="' + esc(href) + '" data-act="sheet-close-go">' + I('chev') + esc(label || tr('go')) + '</a></p>';
  const row2 = (a, b, bold) => '<tr><td>' + (bold ? '<b>' + a + '</b>' : a) + '</td><td class="r">' + (bold ? '<b>' + b + '</b>' : b) + '</td></tr>';

  /* ---------- the screen under the assistant ---------- */
  const screen = () => MS.lastScreen || { name: MS.homeRoute ? MS.homeRoute() : 'home', param: null, title: '' };
  const screenTitle = (sc) => sc.title || MS.t('nav.home');

  /* ---------- navigation ---------- */
  // key: [route, words that ask for it]. Labels come from the app's own navigation, in the current language.
  const PLACES = [
    ['statement', ['statement', 'my dues', 'receipt', 'invoice', 'ಖಾತೆ ವಿವರ', 'ರಸೀದಿ', 'हिसाब', 'रसीद', 'स्टेटमेंट']],
    ['money', ['money', 'spending', 'finance', 'ಹಣಕಾಸು', 'ಖರ್ಚು', 'वित्त', 'ख़र्च', 'खर्च']],
    ['proposals', ['proposal', 'vote', 'voting', 'poll', 'ಪ್ರಸ್ತಾವನೆ', 'ಮತ', 'प्रस्ताव', 'वोट']],
    ['meetings', ['meeting', 'agm', 'ಸಭೆ', 'बैठक', 'मीटिंग']],
    ['documents', ['document', 'papers', 'deed', 'khata', 'certificate', 'ದಾಖಲೆ', 'ಪತ್ರ', 'दस्तावेज़', 'कागज़']],
    ['notices', ['notice', 'announcement', 'ಸೂಚನೆ', 'सूचना']],
    ['neighbourhood', ['neighbourhood', 'neighborhood', 'nearby', 'around', 'hospital', 'emergency', 'ನೆರೆಹೊರೆ', 'ಹತ್ತಿರ', 'ಆಸ್ಪತ್ರೆ', 'ತುರ್ತು', 'आस-पड़ोस', 'पास', 'अस्पताल', 'आपात']],
    ['household', ['household', 'family', 'tenant', 'ಮನೆಯವರು', 'ಕುಟುಂಬ', 'परिवार', 'किरायेदार']],
    ['viewed', ['who viewed', 'who saw', 'my data', 'ನೋಡಿದವರು', 'किसने देखा']],
    ['requests', ['my request', 'complaint', 'ವಿನಂತಿ', 'ದೂರು', 'अनुरोध', 'शिकायत']],
    ['society', ['society details', 'committee', 'about the society', 'ಸೊಸೈಟಿ ವಿವರ', 'ಸಮಿತಿ', 'सोसाइटी की जानकारी', 'समिति']],
    ['societies', ['switch society', 'my societies', 'add a flat', 'ನನ್ನ ಸೊಸೈಟಿಗಳು', 'मेरी सोसाइटी']],
    ['bills', ['bill queue', 'flagged bill', 'ಬಿಲ್ ಸರದಿ', 'बिल कतार']],
    ['decisions', ['decision log', 'decisions', 'ನಿರ್ಧಾರ', 'फ़ैसले']],
    ['owners', ['approval', 'approvals', 'ಅನುಮೋದನೆ', 'मंज़ूरी']],
    ['doc-d-audit', ['audited account', 'audit report', 'annual account', 'balance sheet', 'ಲೆಕ್ಕಪರಿಶೋಧ', 'ಆಡಿಟ್', 'ऑडिट']],
    ['doc-d-bylaws', ['bye-law', 'bylaw', 'rules', 'ಉಪನಿಯಮ', 'नियम']]
  ];
  // Only clear "where is / how do I / take me" questions; "where did the money go" is a money question, not directions.
  const NAVWORDS = ['where is', 'where are', 'where do i', 'where can i', 'where will i', 'how do i', 'how can i', 'how to ', 'find my', 'open the', 'open my', 'take me', 'go to', 'show me where', 'navigate', 'get to',
    'ಎಲ್ಲಿದೆ', 'ಎಲ್ಲಿವೆ', 'ಎಲ್ಲಿ ನೋಡ', 'ಎಲ್ಲಿ ಸಿಗ', 'ಹೇಗೆ', 'ತೆರೆಯಿರಿ', 'ಕರೆದೊಯ್ಯ', 'कहाँ है', 'कहाँ हैं', 'कहाँ दिखेगा', 'कहाँ मिलेगा', 'कहाँ देखूँ', 'कैसे', 'खोलो', 'खोलें', 'ले चलो', 'ले चलें'];

  function navAnswer(q) {
    if (!has(q, NAVWORDS)) return null;
    const hit = PLACES.find(p => has(q, p[1])); if (!hit) return null;
    const key = hit[0], role = MS.session.role, nav = (MS.NAV || {})[role] || { tabs: [], side: [] };
    if (key.startsWith('doc-')) {
      const d = S.doc(key.slice(4)); if (!d || d.soc !== S.soc().id) return null;
      return { html: '<p>' + esc(tr('navDoc', { d: MS.navLabel('documents'), x: d.title })) + '</p>' + goBtn('#' + key, d.title), sources: [] };
    }
    const inTabs = nav.tabs.includes(key), grp = nav.side.find(g => g[1].includes(key));
    if (!inTabs && !grp) return { html: '<p>' + esc(tr('navNo', { r: MS.ROLES[role].label })) + '</p>', sources: [] };
    const label = MS.navLabel(key), steps = [];
    if (grp) steps.push(tr('navSide', { x: (grp[0] ? '“' + grp[0] + '” › ' : '') + '“' + label + '”' }));
    steps.push(inTabs ? tr('navTab', { x: '“' + label + '”' }) : tr('navBtn'));
    return { html: '<p><b>' + esc(tr('navTo', { t: label })) + '</b></p><ol class="ask-steps">' + steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' + goBtn('#' + key, label), sources: [] };
  }

  /* ---------- "what is this screen" ---------- */
  const SCREENWORDS = ['this screen', 'this page', 'what am i looking', 'what is this', 'explain this', 'explain', 'what does this', 'summar', 'on screen',
    'ಈ ಪರದೆ', 'ಈ ಪುಟ', 'ಇದೇನು', 'ಇದು ಏನು', 'ವಿವರಿಸಿ', 'ಸಾರಾಂಶ', 'यह स्क्रीन', 'इस स्क्रीन', 'यह पेज', 'इस पेज', 'स्क्रीन पर', 'यह क्या', 'समझाओ', 'समझाइए', 'बताओ', 'सार'];
  const THISWORDS = ['this', 'ಈ ', 'ಇದು', 'यह', 'इस'];

  function screenAnswer(q, soc) {
    const sc = screen(), explicit = has(q, SCREENWORDS);
    const onDetail = /^(bill|proposal|doc|meeting|notice)-$/.test(sc.name);
    if (!explicit && !(onDetail && has(q, THISWORDS))) return null;
    const m = S.latestMonth(soc), mo = S.month(soc, m), mn = U.monthName(m);
    if (sc.name === 'bill-') {
      const b = S.bill(sc.param); if (!b) return null;
      const h = b.hist || [], avg = h[1] || 0;   // hist = [last month, 3-month average, same month last year]
      const st = MS.t(b.status === 'hold' ? 'st.hold' : 'st.' + b.status);
      return { html: '<p>' + esc(tr('scrBill', { v: b.vendor, m: U.monthName(b.m), amt: U.inr(b.amount), avg: U.inr(avg), x: avg ? (b.amount / avg).toFixed(1) : '–', st })) + '</p>' +
        (b.flag ? '<p>' + esc(tr('flagged', { f: b.flag.title })) + '. ' + esc(b.flag.detail) + '</p>' + (LANG !== 'en' ? '<p class="how">' + esc(tr('docLang')) + '</p>' : '') : '') +
        '<table>' + ['hLast', 'hAvg', 'hYear'].map((k, i) => row2(esc(tr(k)), h[i] ? U.inr(h[i]) : '–')).join('') + row2(esc(U.monthName(b.m)), U.inr(b.amount), true) + '</table>' +
        (avg ? '<p class="how">' + esc(U.inr(b.amount) + ' ÷ ' + U.inr(avg) + ' = ' + (b.amount / avg).toFixed(2)) + '</p>' : ''),
        sources: [src('Bill ' + b.inv, '#bill-' + b.id)].concat(b.flag && b.flag.doc ? [src('Contract', '#doc-' + b.flag.doc)] : []) };
    }
    if (sc.name === 'proposal-') {
      const p = S.proposal(sc.param); if (!p) return null;
      const st = S.pollStats(p, soc);
      return { html: '<p>' + esc(tr('scrProp', { p: p.title, v: st.voted, t: st.total, n: st.needed, left: st.left ? tr('moreNeeded', { n: st.left }) : tr('reached'), c: U.date(p.closes) })) + '</p>' +
        '<table>' + row2(esc(MS.t('poll.yes')), p.tally.yes) + row2(esc(MS.t('poll.no')), p.tally.no) + row2(esc(MS.t('poll.abstain')), p.tally.abstain) + row2(esc(tr('aTotal')), st.voted, true) + '</table>' +
        '<p class="how">' + esc(soc.flats + ' × ' + p.thresholdPct + '% = ' + st.needed) + '</p>', sources: [src(p.title, '#proposal-' + p.id)] };
    }
    if (sc.name === 'doc-') {
      const d = S.doc(sc.param); if (!d) return null;
      if (d.figures && !explicit) return null;   // accounts questions go to the accounts answers
      const lines = (d.body || []).filter(l => !/^Sample text/.test(l));
      return { html: '<p>' + esc(tr('scrDoc', { d: d.title, p: d.pages, dt: U.date(d.date) })) + '</p><ul class="ask-list">' + lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' + (LANG !== 'en' ? '<p class="how">' + esc(tr('docLang')) + '</p>' : ''), sources: [src(d.title, '#doc-' + d.id)] };
    }
    if (!explicit) return null;
    if (sc.name === 'home') {
      return { html: '<p>' + esc(tr('scrHome', { soc: soc.name, m: mn, col: U.lakh(mo.collected), paid: mo.paid, flats: mo.flats, bills: U.lakh(mo.total), pend: U.lakh(mo.pending), res: U.lakh(mo.reserve) })) + '</p>' +
        '<p class="how">' + esc(mo.paid + ' × ' + U.inr(mo.perFlat) + ' = ' + U.inr(mo.collected)) + '</p>', sources: [src(mn, '#money')] };
    }
    if (sc.name === 'money') {
      const top = S.byCategory(soc, m).slice(0, 3).map(c => U.cat(c.cat) + ' ' + U.lakh(c.total)).join(', ');
      return { html: '<p>' + esc(tr('scrMoney', { soc: soc.name, m: mn, bills: U.lakh(mo.total), appr: U.lakh(mo.approved), held: U.lakh(mo.held), pend: U.lakh(mo.pending), top })) + '</p>' +
        '<p class="how">' + esc(U.inr(mo.approved) + ' + ' + U.inr(mo.held) + ' + ' + U.inr(mo.pending) + ' = ' + U.inr(mo.approved + mo.held + mo.pending)) + '</p>', sources: [src(mn, '#money')] };
    }
    if (sc.name === 'statement') {
      const f = S.myFlat(soc); if (!f) return null;
      const stm = MS.db.statement[soc.id + ':' + f.flat] || [];
      const inv = stm.filter(e => e.kind === 'invoice').reduce((a, e) => a + e.amount, 0), rec = stm.filter(e => e.kind === 'receipt').reduce((a, e) => a + e.amount, 0);
      return { html: '<p>' + esc(tr('scrStmt', { f: f.flat, inv: U.inr(inv), rec: U.inr(rec), due: inv - rec > 0 ? tr('dues', { a: U.inr(inv - rec) }) : tr('noDues') })) + '</p>' +
        '<p class="how">' + esc(U.inr(inv) + ' − ' + U.inr(rec) + ' = ' + U.inr(inv - rec) + '. ' + f.sqft.toLocaleString('en-IN') + ' × ₹' + soc.rate.toFixed(2) + ' × 3 = ' + U.inr(f.sqft * soc.rate * 3)) + '</p>', sources: [src(MS.navLabel('statement'), '#statement')] };
    }
    if (sc.name === 'neighbourhood' && S.near(soc)) {
      const p = S.nearPlaces(soc)[0], h = S.emergency(soc).find(x => x.type === 'hospital');
      return { html: '<p>' + esc(tr('scrNear', { soc: soc.name, p: p.name + ' (' + MS.t('near.walk', { n: p.min }) + ')', h: h ? h.name + ' (' + MS.t('sos.car', { n: h.car }) + ')' : '–' })) + '</p>', sources: [src(MS.navLabel('neighbourhood'), '#neighbourhood')] };
    }
    return { html: '<p>' + esc(tr('scrOther', { s: screenTitle(sc) })) + '</p>', sources: [] };
  }

  /* ---------- emergency and nearby places ---------- */
  function sosAnswer(q, soc) {
    const words = ['emergency', 'ambulance', 'hospital', 'doctor', 'police', 'fire station', 'fire brigade', 'accident', 'helpline', 'toll free', 'toll-free',
      'ತುರ್ತು', 'ಆಂಬ್ಯುಲೆನ್ಸ್', 'ಆಸ್ಪತ್ರೆ', 'ವೈದ್ಯ', 'ಪೊಲೀಸ್', 'ಅಗ್ನಿಶಾಮಕ', 'ಅಪಘಾತ', 'ಸಹಾಯವಾಣಿ', 'आपात', 'एम्बुलेंस', 'अस्पताल', 'डॉक्टर', 'पुलिस', 'फ़ायर', 'दुर्घटना', 'हेल्पलाइन'];
    if (!has(q, words)) return null;
    const em = S.emergency(soc);
    const want = has(q, ['police', 'ಪೊಲೀಸ್', 'पुलिस']) ? 'police' : has(q, ['fire', 'ಅಗ್ನಿ', 'फ़ायर', 'आग']) ? 'fire' : has(q, ['hospital', 'doctor', 'ಆಸ್ಪತ್ರೆ', 'ವೈದ್ಯ', 'अस्पताल', 'डॉक्टर']) ? 'hospital' : null;
    const list = (want ? em.filter(p => p.type === want) : ['hospital', 'police', 'fire'].map(t => em.find(p => p.type === t)).filter(Boolean)).slice(0, 3);
    const calls = (S.helplines(soc) || []).filter(h => h.main || (want === 'fire' && h.n === '101'));
    return {
      html: '<p><b>' + esc(tr('sosHead')) + '</b></p><p class="ask-acts">' + calls.map(h => '<a class="btn ask-call" href="tel:' + h.n + '">' + esc(h.n) + ', ' + esc(MS.t(h.k)) + '</a>').join('') + '</p>' +
        (list.length ? '<p>' + esc(tr('sosNear')) + '</p><table>' + list.map(p => row2(esc(p.name) + '<br><small class="faint">' + esc(p.kind) + (p.tollFree ? ', ' + esc(p.tollFree) : '') + '</small>', '<a href="' + esc(S.directions(soc, p.q)) + '" target="_blank" rel="noopener noreferrer">' + esc(MS.t('sos.car', { n: p.car })) + '</a><br><small class="faint">' + U.dist(p.km) + '</small>')).join('') + '</table>' : ''),
      sources: [src(MS.navLabel('neighbourhood'), '#neighbourhood')]
    };
  }
  function nearAnswer(q, soc) {
    if (!S.near(soc)) return null;
    const places = S.nearPlaces(soc);
    const generic = ['yelahanka', 'centre', 'group', 'junction', 'hospital'];
    const named = places.find(p => has(q, [p.name.toLowerCase()].concat(p.name.toLowerCase().split(' ').filter(w => w.length > 4 && !generic.includes(w)))));
    if (!named && !has(q, ['how far', 'distance', 'walk', 'nearby', 'near ', 'close to', 'school', 'lake', 'station', 'ದೂರ', 'ಹತ್ತಿರ', 'ನಡಿಗೆ', 'ಶಾಲೆ', 'ಕೆರೆ', 'दूर', 'पास', 'पैदल', 'स्कूल', 'झील', 'स्टेशन'])) return null;
    const pick = named || places.find(p => (has(q, ['school', 'ಶಾಲೆ', 'स्कूल']) && p.id === 'school') || (has(q, ['lake', 'ಕೆರೆ', 'झील']) && p.id === 'lake') || (has(q, ['station', 'ನಿಲ್ದಾಣ', 'स्टेशन']) && p.id === 'station'));
    const checked = places.filter(p => p.checkedBy).length;
    const how = '<p class="how">' + esc(tr('viaMaps', { n: checked, t: places.length })) + '</p>';
    if (pick) return { html: '<p>' + esc(tr('placeAns', { p: pick.name, w: MS.t('near.walk', { n: pick.min }).replace(/ walk$/, ''), d: U.dist(pick.km) })) + '</p>' + how + '<p class="ask-acts"><a class="btn" href="' + esc(S.directions(soc, pick.q, 'walking')) + '" target="_blank" rel="noopener noreferrer">' + I('pin') + esc(MS.t('sos.dir')) + '</a></p>', sources: [src(MS.navLabel('neighbourhood'), '#neighbourhood')] };
    return { html: '<p>' + esc(tr('placeList')) + '</p><table>' + places.map(p => row2(esc(p.name), esc(MS.t('near.walk', { n: p.min })) + '<br><small class="faint">' + U.dist(p.km) + '</small>')).join('') + '</table>' + how, sources: [src(MS.navLabel('neighbourhood'), '#neighbourhood')] };
  }

  /* ---------- audited accounts, with the working ---------- */
  const AUDITWORDS = ['audit', 'audited', 'annual account', 'last year', 'previous year', 'financial year', '2025-26', 'balance sheet', 'surplus', 'deficit', 'annual income', 'realis', 'collection rate', 'per flat', 'each flat', 'sinking fund',
    'ಲೆಕ್ಕಪರಿಶೋಧ', 'ಆಡಿಟ್', 'ವಾರ್ಷಿಕ', 'ಕಳೆದ ವರ್ಷ', 'ಆದಾಯ', 'ಉಳಿತಾಯ', 'ವಸೂಲಿ', 'ಪ್ರತಿ ಫ್ಲ್ಯಾಟ್', 'ಸಿಂಕಿಂಗ್',
    'ऑडिट', 'सालाना', 'पिछले साल', 'पिछला साल', 'आय', 'बचत', 'वसूली', 'हर फ्लैट', 'प्रति फ्लैट', 'सिंकिंग'];
  const CATWORDS = {
    housekeeping: ['housekeep', 'cleaning', 'ಸ್ವಚ್ಛ', 'हाउसकीपिंग', 'सफ़ाई', 'सफाई'], security: ['security', 'guard', 'ಭದ್ರತೆ', 'सुरक्षा'], electricity: ['electric', 'power', 'bescom', 'ವಿದ್ಯುತ್', 'बिजली'],
    water: ['water', 'tanker', 'ನೀರು', 'पानी'], plumbing: ['plumb', 'repair', 'ಕೊಳಾಯಿ', 'ದುರಸ್ತಿ', 'प्लंबिंग', 'मरम्मत'], salaries: ['salar', 'staff', 'ವೇತನ', 'वेतन'],
    stp: ['stp', 'sewage', 'ಒಳಚರಂಡಿ', 'सीवेज'], lift: ['lift', 'elevator', 'ಲಿಫ್ಟ್', 'लिफ़्ट', 'लिफ्ट'], garden: ['garden', 'ಉದ್ಯಾನ', 'बगीचा'],
    audit: ['audit fee', 'accountant', 'ಲೆಕ್ಕಿಗ', 'अकाउंटेंट'], admin: ['office', 'admin', 'stationery', 'ಕಚೇರಿ', 'दफ़्तर'], pest: ['pest', 'ಕೀಟ', 'कीट']
  };
  function auditAnswer(q, soc) {
    const sc = screen(), onAudit = sc.name === 'doc-' && S.doc(sc.param) && S.doc(sc.param).figures;
    if (!onAudit && !has(q, AUDITWORDS)) return null;
    const doc = S.docs(soc).find(d => d.figures);
    if (!doc) return { html: '<p>' + esc(tr('aNone', { soc: soc.name })) + '</p>', sources: [src(MS.navLabel('documents'), '#documents')] };
    const F = doc.figures, fy = F.fy, closes = U.date(F.closes), source = [src(tr('srcAudit', { fy }), '#doc-' + doc.id)], note = '<p class="how">' + esc(tr('aNote')) + '</p>';
    const L = U.lakh, sqft = soc.flats * soc.avgSqft;

    // collection rate
    if (has(q, ['collect', 'realis', 'billed', 'due for', 'ವಸೂಲಿ', 'ಸಂಗ್ರಹ', 'वसूली', 'वसूल'])) {
      const billed = Math.round(sqft * soc.rate * 12), pct = (F.maint / billed * 100).toFixed(1);
      return { html: '<p>' + esc(tr('aTitle', { fy, d: closes })) + '</p><table>' +
        row2(esc(tr('aBilled', { f: soc.flats, s: soc.avgSqft, r: soc.rate.toFixed(2), b: U.inr(billed) })), '') + row2(esc(tr('aInc')), U.inr(F.maint)) + '</table>' +
        '<p>' + esc(tr('aRate', { c: L(F.maint), b: L(billed), p: pct, g: L(billed - F.maint) })) + '</p><p class="how">' + esc(U.inr(F.maint) + ' ÷ ' + U.inr(billed) + ' × 100 = ' + pct + '%') + '</p>' + note, sources: source.concat([src(MS.navLabel('society'), '#society')]) };
    }
    // cost per flat
    if (has(q, ['per flat', 'each flat', 'per sq', 'per month', 'ಪ್ರತಿ ಫ್ಲ್ಯಾಟ್', 'ಪ್ರತಿ ಚ', 'हर फ्लैट', 'प्रति फ्लैट', 'प्रति वर्ग'])) {
      const pf = F.exp / soc.flats / 12, psq = pf / soc.avgSqft;
      return { html: '<p>' + esc(tr('aTitle', { fy, d: closes })) + '</p><p>' + esc(tr('aPerFlat', { e: U.inr(F.exp), f: soc.flats, p: U.inr(pf) })) + '</p><p>' + esc(tr('aPerSqft', { p: U.inr(pf), s: soc.avgSqft, q: psq.toFixed(2), r: soc.rate.toFixed(2) })) + '</p>' + note, sources: source };
    }
    // sinking fund, reconciled to today's reserves
    if (has(q, ['sinking', 'reserve', 'corpus', 'ಸಿಂಕಿಂಗ್', 'ಮೀಸಲು', 'सिंकिंग', 'रिज़र्व', 'रिजर्व'])) {
      const after = (MS.db.months[soc.id] || []).filter(x => x.m > F.closes.slice(0, 7));
      const moved = after.reduce((a, x) => a + (x.reserve || 0), 0), each = after.length ? after[0].reserve : 0, now = F.sinkClose + moved;
      return { html: '<p>' + esc(tr('aSinkNow', { d: closes, a: L(F.sinkClose), n: after.length, m: L(each), t: L(moved), b: L(now) })) + '</p>' +
        '<table>' + row2(esc(closes), U.inr(F.sinkClose)) + after.map(x => row2('+ ' + esc(U.monthName(x.m)), U.inr(x.reserve))).join('') + row2(esc(tr('aTotal')), U.inr(now), true) + '</table>' +
        (now === soc.reserves ? '<p class="how">' + esc(tr('aMatch')) + '</p>' : '') + note, sources: source.concat([src(MS.navLabel('money'), '#money')]) };
    }
    // one spending head
    const cat = Object.keys(CATWORDS).find(c => has(q, CATWORDS[c]));
    const head = cat && F.heads.find(h => h[0] === cat);
    if (head) {
      const pct = (head[1] / F.exp * 100).toFixed(1), m = S.latestMonth(soc), now = S.byCategory(soc, m).find(c => c.cat === cat);
      return { html: '<p>' + esc(tr('aHead', { c: U.cat(cat), fy, a: L(head[1]), p: pct, m: U.inr(head[1] / 12) })) + '</p>' +
        '<p class="how">' + esc(U.inr(head[1]) + ' ÷ ' + U.inr(F.exp) + ' × 100 = ' + pct + '%. ' + U.inr(head[1]) + ' ÷ 12 = ' + U.inr(head[1] / 12)) + '</p>' +
        (now ? '<p>' + esc(tr('aHeadNow', { mn: U.monthName(m), c: U.cat(cat), a: U.inr(now.total) })) + '</p>' : '') + note, sources: source.concat(now ? now.bills.map(b => src(b.vendor, '#bill-' + b.id)) : []) };
    }
    // biggest heads
    if (has(q, ['biggest', 'largest', 'top', 'most', 'break', 'head', 'where did', 'spent on', 'ಹೆಚ್ಚು', 'ವಿಭಜನೆ', 'ಎಲ್ಲಿಗೆ', 'सबसे', 'कहाँ गया', 'ब्योरा'])) {
      const top = F.heads.slice().sort((a, b) => b[1] - a[1]);
      return { html: '<p>' + esc(tr('aTop', { fy })) + '</p><table>' + top.map(h => row2(esc(U.cat(h[0])) + ' <small class="faint">' + (h[1] / F.exp * 100).toFixed(1) + '%</small>', U.inr(h[1]))).join('') + row2(esc(tr('aTotal')), U.inr(top.reduce((a, h) => a + h[1], 0)), true) + '</table>' + note, sources: source };
    }
    // the summary: income, spending, sinking fund and surplus
    const surplus = F.maint + F.other - F.exp - F.sink;
    return { html: '<p>' + esc(tr('aTitle', { fy, d: closes })) + '</p><table>' +
      row2(esc(tr('aInc')), U.inr(F.maint)) + row2(esc(tr('aOth')), U.inr(F.other)) + row2('− ' + esc(tr('aExp')), U.inr(F.exp)) + row2('− ' + esc(tr('aSink')), U.inr(F.sink)) + row2(esc(tr('aSurplus')), U.inr(surplus), true) + '</table>' +
      '<p class="how">' + esc(tr('aSurplusHow', { a: L(F.maint), b: L(F.other), c: L(F.exp), d: L(F.sink), e: L(surplus) })) + '</p>' + note, sources: source };
  }

  const SYN = {
    'मीटिंग': 'meeting', 'सभा': 'meeting', 'ಮೀಟಿಂಗ್': 'meeting', 'नोटिस': 'notice', 'ನೋಟಿಸ್': 'notice', 'बकाया': 'dues', 'देय': 'dues', 'ಬಾಕಿ': 'dues',
    'वोट': 'vote', 'मतदान': 'vote', 'ಮತದಾನ': 'vote', 'प्रस्ताव': 'proposal', 'ಪ್ರಸ್ತಾವನೆ': 'proposal', 'कैमरा': 'cctv', 'सीसीटीवी': 'cctv', 'ಸಿಸಿಟಿವಿ': 'cctv',
    'लाइसेंस': 'licence', 'ಪರವಾನಗಿ': 'licence', 'कार्यक्रम': 'event', 'ಕಾರ್ಯಕ್ರಮ': 'event', 'ख़र्च': 'spent', 'खर्च': 'spent', 'ಖರ್ಚು': 'spent', 'कीट': 'pest', 'ಕೀಟ': 'pest'
  };

  /* ---------- the wrapper ---------- */
  /* Order: exact helpers first (directions, this screen, emergency, audited sums, distances), then the agent's search
     across every record, then the original keyword answers as a last resort. Follow-ups reuse the last question. */
  MS.answer = function (raw) {
    const soc = S.soc(), agent = MS.agent;
    const ex = agent ? agent.expand(raw) : { q: raw, followUp: false };
    const full = ex.q, q = full.toLowerCase().trim();
    const prev = MS.lang; LANG = detect(raw); MS.lang = LANG;   // compose in the question's language, then restore
    MS.answerLang = LANG;   // voice.js reads the answer in this language
    const last = agent ? agent.last() : {};
    const done = (a) => { if (a && agent) agent.remember(full, a); return a; };
    try {
      const own = (q2) => MS.session.role !== 'tenant'
        ? navAnswer(q2) || screenAnswer(q2, soc) || sosAnswer(q2, soc) || auditAnswer(q2, soc) || nearAnswer(q2, soc)
        : navAnswer(q2) || sosAnswer(q2, soc);
      // Sums go straight to the calculator, before any record search can mistake "18" for clause 18
      const sumText = q.replace(/[?=]/g, ' ').replace(/^(what is|what's|calculate|compute|how much is)\s+/, '').trim();
      if (MS.calc && /\d/.test(sumText) && /^[\d\s.,₹%+\-*/×÷x()^]*((of|percent|plus|minus|times|into|divided by)[\d\s.,₹%+\-*/×÷x()^]*)*$/i.test(sumText)) {
        const expr = sumText.toLowerCase().replace(/[₹,\s]/g, '').replace(/(\d+(?:\.\d+)?)(%|percent)of/g, '($1/100)*').replace(/%/g, '/100')
          .replace(/plus/g, '+').replace(/minus/g, '-').replace(/times|into|[x×]/g, '*').replace(/dividedby|÷/g, '/');
        let v = NaN; try { v = MS.calc(expr); } catch (e) { /* not a sum after all */ }
        if (isFinite(v)) return done({ html: '<p><b class="num">' + esc(sumText) + ' = ' + (Math.round(v * 100) / 100).toLocaleString('en-IN') + '</b></p><p class="how">' + esc(tr('calcHow')) + ' ' + esc(expr.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ')) + '</p>', sources: [] });
      }
      let a = own(q);   // q is the full question, with the last one prepended for a follow-up
      if (a && last.lastHtml && a.html === last.lastHtml) a = null;   // never give the same answer twice in a row
      if (a) return done(a);
      const g = agent ? agent.answer(full, LANG, { followUp: ex.followUp }) : null;
      if (g && g.score >= 4) return done(g);
      // The original answers know a few Kannada and Hindi words; add English hints for common ones before handing over
      const hints = Object.keys(SYN).filter(w => q.includes(w)).map(w => SYN[w]).join(' ');
      const b = legacy ? legacy(hints ? full + ' ' + hints : full) : null;
      if (b && !(last.lastHtml && b.html === last.lastHtml) && !g) {
        if (LANG !== 'en') b.html = '<p class="how">' + esc(tr('englishOnly')) + '</p>' + b.html;
        return done(b);
      }
      return done(g || null);
    } finally { MS.lang = prev; }
  };

  /* ---------- suggestions for the screen you're on ---------- */
  const SUG = {
    home: [['What am I looking at?', 'ಈ ಪರದೆಯಲ್ಲಿ ಏನಿದೆ?', 'इस स्क्रीन पर क्या है?'], ['Nearest hospital?', 'ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ಯಾವುದು?', 'सबसे पास अस्पताल कौन सा है?'], ['Where do I see my statement?', 'ನನ್ನ ಖಾತೆ ವಿವರ ಎಲ್ಲಿ ನೋಡಬಹುದು?', 'मेरा हिसाब कहाँ दिखेगा?']],
    money: [['Explain this screen', 'ಈ ಪರದೆ ವಿವರಿಸಿ', 'यह स्क्रीन समझाइए'], ['What was last year’s surplus?', 'ಕಳೆದ ವರ್ಷದ ಉಳಿತಾಯ ಎಷ್ಟು?', 'पिछले साल की बचत कितनी थी?'], ['How much did security cost last year?', 'ಕಳೆದ ವರ್ಷ ಭದ್ರತೆಗೆ ಎಷ್ಟು ಖರ್ಚಾಯಿತು?', 'पिछले साल सुरक्षा पर कितना ख़र्च हुआ?']],
    'bill-': [['Why is this bill flagged?', 'ಈ ಬಿಲ್ ಏಕೆ ಗುರುತಿಸಲಾಗಿದೆ?', 'यह बिल क्यों चिह्नित है?'], ['Explain this bill', 'ಈ ಬಿಲ್ ವಿವರಿಸಿ', 'यह बिल समझाइए']],
    'proposal-': [['Explain this vote', 'ಈ ಮತದಾನ ವಿವರಿಸಿ', 'यह वोट समझाइए'], ['How do I vote?', 'ನಾನು ಹೇಗೆ ಮತ ಹಾಕುವುದು?', 'मैं वोट कैसे करूँ?']],
    'doc-': [['Summarise this document', 'ಈ ದಾಖಲೆಯ ಸಾರಾಂಶ', 'इस दस्तावेज़ का सार'], ['What was the surplus?', 'ಉಳಿತಾಯ ಎಷ್ಟು?', 'बचत कितनी थी?'], ['What share of maintenance was collected?', 'ಎಷ್ಟು ನಿರ್ವಹಣಾ ಶುಲ್ಕ ವಸೂಲಿ ಆಯಿತು?', 'कितना मेंटेनेंस वसूल हुआ?']],
    statement: [['Explain my statement', 'ನನ್ನ ಖಾತೆ ವಿವರ ವಿವರಿಸಿ', 'मेरा हिसाब समझाइए'], ['Where are my documents?', 'ನನ್ನ ದಾಖಲೆಗಳು ಎಲ್ಲಿವೆ?', 'मेरे दस्तावेज़ कहाँ हैं?']],
    neighbourhood: [['How far is the lake?', 'ಕೆರೆ ಎಷ್ಟು ದೂರ?', 'झील कितनी दूर है?'], ['Police station?', 'ಪೊಲೀಸ್ ಠಾಣೆ ಎಲ್ಲಿದೆ?', 'पुलिस थाना कहाँ है?']]
  };
  const DEFAULT_SUG = [['What am I looking at?', 'ಈ ಪರದೆಯಲ್ಲಿ ಏನಿದೆ?', 'इस स्क्रीन पर क्या है?'], ['What was last year’s surplus?', 'ಕಳೆದ ವರ್ಷದ ಉಳಿತಾಯ ಎಷ್ಟು?', 'पिछले साल की बचत कितनी थी?'], ['Ambulance number?', 'ಆಂಬ್ಯುಲೆನ್ಸ್ ಸಂಖ್ಯೆ?', 'एम्बुलेंस नंबर?']];
  MS.askSuggest = () => { const sc = screen(), i = L3[MS.lang] || 0; return (SUG[sc.name] || DEFAULT_SUG).map(r => r[i] || r[0]); };

  /* ---------- Ask as a sheet over the current screen ---------- */
  const logKey = () => MS.session.soc + ':' + MS.session.role;
  const logHtml = () => (MS.chats[logKey()] || []).map(MS.msgHtml).join('');
  MS.openAsk = function () {
    const sc = screen();
    LANG = MS.lang || 'en';
    const body = '<div class="ask-top"><div class="ask-ctx">' + I('eye') + '<span>' + esc(tr('reading', { s: screenTitle(sc) })) + '</span></div>' + (MS.voice ? MS.voice.speakToggle() : '') + '</div>' +
      '<div class="chat-log ask-log" id="ask-log" aria-live="polite"><div class="msg bot"><p>' + esc(tr('intro', { s: screenTitle(sc) })) + '</p><p class="how">' + esc(tr('langs')) + '</p></div>' + logHtml() + '</div>';
    const foot = '<div class="ask-foot"><div class="chat-suggest" aria-label="Suggested questions">' + MS.askSuggest().map(q => '<button data-act="suggest" data-q="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>' +
      '<form data-form="chat" class="ask-form"><label class="sr" for="chat-in">' + esc(MS.t('ask.ph')) + '</label><input class="input" id="chat-in" name="q" autocomplete="off" maxlength="300" placeholder="' + esc(MS.t('ask.ph')) + '">' + (MS.voice ? MS.voice.micButton() : '') + '<button class="btn btn-primary" type="submit" aria-label="Send" style="padding:0 18px">' + I('send') + '</button></form>' +
      '<p class="chat-rule">' + esc(MS.t('ask.rule')) + ' <a href="#assistant" data-act="sheet-close-go">' + esc(tr('fullPage')) + '</a></p></div>';
    U.sheet(MS.t('nav.assistant'), body, foot);
    document.querySelector('.sheet') && document.querySelector('.sheet').classList.add('ask-sheet');
    setTimeout(() => { const l = document.getElementById('ask-log'); if (l) l.scrollTop = l.scrollHeight; const inp = document.getElementById('chat-in'); if (inp) inp.focus({ preventScroll: true }); }, 60);
  };
  MS.refreshAsk = function () {
    const l = document.getElementById('ask-log'); if (!l) return;
    const intro = l.firstElementChild ? l.firstElementChild.outerHTML : '';
    l.innerHTML = intro + logHtml();
    l.scrollTop = l.scrollHeight;
    const sb = l.closest('.sheet-b'); if (sb) sb.scrollTop = sb.scrollHeight;
  };
})();
