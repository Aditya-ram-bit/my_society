/* Demo data. Everything here is fictional: people, phone numbers, vendors, amounts and document text.
   The data model is generic (one shape for every society), as agreed in the 7 Nov meeting.
   Change a society's flat count, area or rate here and every derived figure updates. */
window.MS = window.MS || {};

MS.seed = function () {
  const U = (src, alt, name, user, caption) => ({ src: 'img/' + src + '.jpg', alt, caption: caption || '', credit: { name, url: 'https://unsplash.com/@' + user } });
  const KH = [U('kh-cover', 'Apartment building among green trees', 'extrastu', 'extrastu'), U('kh-tower', 'Residential tower in morning fog', 'Rohit Bhusan', 'rohitbhusan'), U('kh-balconies', 'Balconies with plants', 'Nguyen Minh', 'ngminh8895')];
  return {
    version: 10,

    // National helplines, free from any phone in India. Shown on every society's emergency panel.
    helplines: [
      { n: '112', k: 'help.112', main: true },
      { n: '108', k: 'help.108', main: true },
      { n: '101', k: 'help.101' },
      { n: '1091', k: 'help.1091' },
      { n: '1098', k: 'help.1098' }
    ],
    societies: [
      {
        id: 'vv', name: 'Veracious Vanivillas', initials: 'VV', city: 'Bengaluru', state: 'Karnataka',
        law: 'To be confirmed (Karnataka Apartment Ownership Act, 1972 or Societies Registration Act)',
        regNo: 'To be confirmed', wings: ['A', 'B', 'C', 'D', 'E'],
        flats: 460,              // KNOB: charter says 460, treasurer's figures used about 250. Still to confirm.
        residentOwners: 88, avgSqft: 870, rate: 3.75, billing: 'Quarterly', fy: 'April to March',
        quorumPct: 33,           // set by bye-laws; to confirm
        languages: ['en', 'kn', 'hi'], status: 'verified', since: '2026-11-02', otherApp: 'MyGate',
        committee: { chair: 'K. Murthy', secretary: 'R. Hegde', treasurer: 'S. Narayan', office: 'Lakshmi Rao' },
        reserves: 4860000,
        photos: { cover: null, gallery: [] },  // add { src: 'img/vv-cover.jpg', alt: '...' } once real photos arrive
        // Neighbourhood walk (js/walk.js). Walking routes from Google Maps (26 Nov 2026), shown as "Not yet checked"
        // until the secretary confirms them. `id` picks the drawing: school | station | gate | hospital | lake.
        // `at` is the society's map pin, used only to open directions in Google Maps.
        near: {
          from: 'Main gate, Doddaballapura Main Road',
          at: '13.1216631,77.5771658',
          showOnBand: true,
          places: [
            { id: 'school', name: 'Kendriya Vidyalaya CRPF', kind: 'School', km: 0.95, min: 13, q: 'Kendriya Vidyalaya CRPF, Yelahanka', src: 'Google Maps walking route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'station', name: 'Yelahanka Junction', kind: 'Railway station', km: 4.3, min: 58, q: 'Yelahanka Junction railway station', src: 'Google Maps walking route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'gate', name: 'CRPF Group Centre', kind: 'Landmark, main gate', km: 0.35, min: 6, q: 'GC CRPF Bangalore Yelahanka', src: 'Google Maps walking route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'hospital', name: 'SLV Prasad Hospital', kind: 'Multispeciality hospital, open 24 hours', km: 2.4, min: 33, q: 'SLV Prasad Multispeciality Hospital, Yelahanka', src: 'Google Maps walking route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'lake', name: 'Puttanahalli Lake', kind: 'Lake and bird area', km: 2.8, min: 38, q: 'Puttanahalli Lake, Yelahanka', src: 'Google Maps walking route, 26 Nov 2026', checkedBy: null, checkedAt: null }
          ]
        },
        // Emergency services by road (Google Maps driving routes, 26 Nov 2026). Local numbers besides the national helplines.
        emergency: {
          local: [{ n: '1912', k: 'help.1912' }, { n: '1916', k: 'help.1916' }],
          places: [
            { id: 'e-slv', type: 'hospital', name: 'SLV Prasad Multispeciality Hospital', kind: 'Open 24 hours', km: 3.1, car: 7, q: 'SLV Prasad Multispeciality Hospital, Yelahanka', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'e-neha', type: 'hospital', name: 'Neha Prakash Hospital', kind: 'Open 24 hours', km: 3.5, car: 8, q: 'Neha Prakash Hospital, Yelahanka', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'e-gh', type: 'hospital', name: 'General Hospital Yelahanka', kind: 'Government hospital. Outpatients from 9:30 am', km: 4.7, car: 8, q: 'General Hospital Yelahanka', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'e-manipal', type: 'hospital', name: 'Manipal Hospital Yelahanka', kind: 'Open 24 hours', km: 9.3, car: 15, tollFree: '1800 102 4647', q: 'Manipal Hospital Yelahanka', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'e-police', type: 'police', name: 'Yelahanka New Town Police Station', kind: 'Police station', km: 3.4, car: 8, q: 'Yelahanka New Town Police Station', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null },
            { id: 'e-fire', type: 'fire', name: 'Yelahanka Fire Station', kind: 'Fire and emergency services', km: 8.5, car: 15, q: 'Yelahanka Fire Station', src: 'Google Maps driving route, 26 Nov 2026', checkedBy: null, checkedAt: null }
          ]
        }
      },
      {
        id: 'kh', name: 'Kadamba Heights', initials: 'KH', city: 'Hyderabad', state: 'Telangana',
        law: 'To be confirmed', regNo: 'To be confirmed', wings: ['North', 'South'],
        flats: 180, residentOwners: 74, avgSqft: 1150, rate: 3.2, billing: 'Monthly', fy: 'April to March',
        quorumPct: 33, languages: ['en', 'hi'], status: 'verified', since: '2026-11-12', otherApp: 'None',
        committee: { chair: 'P. Reddy', secretary: 'A. Varma', treasurer: 'N. Chowdary', office: 'Srinu K.' },
        reserves: 2215000,
        photos: { cover: KH[0], gallery: KH }   // stock photos from Unsplash: Kadamba Heights is a made-up society
      }
    ],

    me: { name: 'Meera Kulkarni', lives: 'Dubai', flats: [{ soc: 'vv', flat: 'B-304', sqft: 1040, since: '2015' }] },

    // Paid flats per month: collected = paid flats x average flat maintenance
    months: {
      vv: [
        { m: '2026-05', paid: 438, bills: 1286417, reserve: 100000 },
        { m: '2026-06', paid: 428, bills: 1312893, reserve: 100000 },
        { m: '2026-07', paid: 442, bills: 1298642, reserve: 100000 },
        { m: '2026-08', paid: 431, bills: 1345218, reserve: 100000 },
        { m: '2026-09', paid: 440, bills: 1552906, reserve: 100000 },
        { m: '2026-10', paid: 433, bills: null, reserve: 100000 }
      ],
      kh: [
        { m: '2026-08', paid: 172, bills: 541036, reserve: 50000 },
        { m: '2026-09', paid: 175, bills: 552318, reserve: 50000 },
        { m: '2026-10', paid: 171, bills: null, reserve: 50000 }
      ]
    },
    otherIncome: { vv: { '2026-10': { label: 'Stall rentals', amount: 18450 } } },

    bills: [
      // Bills carry pre-tax lines plus tax: { gst %, tds { sec, rate } }. `amount` is the invoice total with GST.
      // Tax rates are illustrative for this fictional demo; a real society confirms them with its accountant.
      { id: "hk-oct", soc: "vv", m: "2026-10", cat: "housekeeping", vendor: "Swachh Facility Services", inv: "SFS/26-27/0712", date: "2026-11-03", amount: 235736, status: "approved", hist: [235736, 233918, 217604], lines: [["Housekeeping staff, 16 people, October", 16, 12486]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "el-oct", soc: "vv", m: "2026-10", cat: "electricity", vendor: "BESCOM", inv: "Common meter 7781 (demo)", date: "2026-11-04", amount: 220580, status: "approved", hist: [228914, 224377, 203116], lines: [["Energy charges, 27,312 units", 27312, 7.95], ["Fixed charges, 85 kW", 1, 3450]], tax: {"gst": 0, "tds": null} },
      { id: "wb-oct", soc: "vv", m: "2026-10", cat: "water", vendor: "BWSSB", inv: "Connection 55-0912 (demo)", date: "2026-11-04", amount: 43091, status: "approved", hist: [44812, 45907, 40986], lines: [["Water charges, 1,512 kL", 1512, 28.4], ["Meter rent", 1, 150]], tax: {"gst": 0, "tds": null} },
      { id: "wt-oct", soc: "vv", m: "2026-10", cat: "water", vendor: "Kaveri Water Tankers", inv: "KWT-1031", date: "2026-11-02", amount: 80750, status: "approved", hist: [95000, 87400, 71250], lines: [["Tanker loads, 12,000 litres each", 17, 4750]], tax: {"gst": 0, "tds": null} },
      { id: "stp-oct", soc: "vv", m: "2026-10", cat: "stp", vendor: "Aqua Clean STP Operators", inv: "ACS/1026", date: "2026-11-03", amount: 96760, status: "approved", hist: [96760, 96760, 88146], lines: [["STP operation, October", 1, 74500], ["Lab tests, 4 samples", 4, 1875]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "sal-oct", soc: "vv", m: "2026-10", cat: "salaries", vendor: "Society payroll, 9 staff", inv: "PAY-2026-10", date: "2026-11-01", amount: 145052, status: "approved", hist: [145052, 144309, 133871], lines: [["Salaries: manager, accountant, electricians, plumber, supervisors", 1, 138640], ["Employer PF and ESI", 1, 6412]], tax: {"gst": 0, "tds": null} },
      { id: "aud-oct", soc: "vv", m: "2026-10", cat: "audit", vendor: "Rao and Iyer, Chartered Accountants", inv: "RI/26/311", date: "2026-11-05", amount: 23010, status: "approved", hist: [23010, 23010, 20532], lines: [["Accounts entry and monthly audit visits", 1, 19500]], tax: {"gst": 18, "tds": {"sec": "194J", "rate": 10}} },
      { id: "adm-oct", soc: "vv", m: "2026-10", cat: "admin", vendor: "Office expenses", inv: "PETTY-10", date: "2026-11-06", amount: 17748, status: "approved", hist: [16912, 17388, 15764], lines: [["Cleaning supplies", 1, 13407], ["Stationery", 1, 2316], ["Internet, October", 1, 1179], ["Courier and printing", 1, 846]], tax: {"gst": 0, "tds": null} },
      { id: "sec-oct", soc: "vv", m: "2026-10", cat: "security", vendor: "Nandi Shield Security", inv: "NSS/1026", date: "2026-11-10", amount: 189921, status: "pending", hist: [189743, 187652, 171986], lines: [["Guard shifts, October, 10 posts", 300, 536.5]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}}, flag: {"kind": "attendance", "title": "Billed shifts do not match attendance", "detail": "The bill charges 300 guard shifts. The gate attendance register shows 292 shifts for October. The difference, with GST, is ₹5,065.", "expected": 184856, "register": 292, "rule": "Bills for people are checked against daily attendance before sign-off.", "hl": 0} },
      { id: "pc-oct", soc: "vv", m: "2026-10", cat: "pest", vendor: "Kavach Pest Control", inv: "KPC/2611", date: "2026-11-18", amount: 36031, status: "pending", hist: [18061, 18061, 17452], lines: [["Pest control visits, October (daily)", 31, 985]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}}, flag: {"kind": "jump", "title": "Double the usual amount", "detail": "This bill is 2.0 times the 3-month average. Visits changed from twice a week to daily. The contract says twice a week, and no committee approval for the change was found.", "expected": 18061, "rule": "A bill is flagged when it is more than 1.3 times its 3-month average.", "hl": 0, "doc": "d-pest"} },
      { id: "pl-oct", soc: "vv", m: "2026-10", cat: "plumbing", vendor: "Jalamitra Plumbing Works", inv: "JPW/045", date: "2026-11-14", amount: 257570, status: "pending", hist: [0, 0, 0], lines: [["Wing D riser: CPVC pipes and fittings, job card JC-0817", 1, 112480], ["Labour, 4 plumbers for 14 days", 56, 1450], ["Scaffolding hire", 1, 24600]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}}, flag: {"kind": "advance", "title": "Advance not deducted", "detail": "An advance of ₹2,00,000 was paid for this job on 12 September (payment P-0912). The final bill charges the full ₹2,57,570. Expected payable: ₹57,570.", "expected": 57570, "advance": 200000, "rule": "Final bills are matched against advances paid to the same vendor.", "hl": 0} },
      { id: "lf-oct", soc: "vv", m: "2026-10", cat: "lift", vendor: "Vertex Elevator Care", inv: "VEC/AMC/10", date: "2026-11-08", amount: 57997, status: "pending", hist: [57997, 57997, 54044], lines: [["Lift maintenance contract, 10 lifts, October", 10, 4915]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "gd-oct", soc: "vv", m: "2026-10", cat: "garden", vendor: "Hasiru Landscapes", inv: "HL-2210", date: "2026-11-09", amount: 31954, status: "pending", hist: [29870, 30914, 27706], lines: [["Garden upkeep, October", 1, 22400], ["Seasonal plants, 120 pots", 120, 39]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "dg-sep", soc: "vv", m: "2026-09", cat: "electricity", vendor: "Sai Fuels", inv: "SF/0930", date: "2026-10-08", amount: 87828, status: "approved", hist: [41120, 45873, 38914], lines: [["Diesel for generator, 980 litres", 980, 89.62]], tax: {"gst": 0, "tds": null} },
      { id: "kh-hk", soc: "kh", m: "2026-10", cat: "housekeeping", vendor: "Neat and Clean Services", inv: "NCS-88", date: "2026-11-04", amount: 109575, status: "approved", hist: [109575, 107712, 98806], lines: [["Housekeeping, October", 1, 92860]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "kh-sec", soc: "kh", m: "2026-10", cat: "security", vendor: "Golconda Guards", inv: "GG/10", date: "2026-11-05", amount: 120385, status: "approved", hist: [120385, 120385, 111927], lines: [["Guard shifts, October", 186, 548.5]], tax: {"gst": 18, "tds": {"sec": "194C", "rate": 2}} },
      { id: "kh-el", soc: "kh", m: "2026-10", cat: "electricity", vendor: "TGSPDCL", inv: "Common meter (demo)", date: "2026-11-06", amount: 95009, status: "approved", hist: [98712, 96941, 90180], lines: [["Energy charges, 11,940 units", 11940, 7.85], ["Fixed charges", 1, 1280]], tax: {"gst": 0, "tds": null} },
      { id: "kh-ws", soc: "kh", m: "2026-10", cat: "water", vendor: "HMWSSB", inv: "Connection (demo)", date: "2026-11-06", amount: 60238, status: "pending", hist: [42118, 43914, 40206], lines: [["Water charges, 2,146 kL", 2146, 28], ["Meter rent", 1, 150]], tax: {"gst": 0, "tds": null}, flag: {"kind": "jump", "title": "Higher than usual", "detail": "This bill is 1.4 times the 3-month average.", "expected": 43914, "rule": "A bill is flagged when it is more than 1.3 times its 3-month average.", "hl": 0} }
    ],

    // Append-only decision log. A change of mind is a new entry, never an edit.
    decisions: [
      { id: 'e1', soc: 'vv', bill: 'dg-sep', act: 'hold', by: 'S. Narayan, Treasurer', at: '2026-10-09T18:20', note: 'Litres billed (1,200) do not match the generator log (980). Asked vendor to correct.' },
      { id: 'e2', soc: 'vv', bill: 'dg-sep', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-10-15T11:05', note: 'Released after the vendor corrected the bill to 980 litres.', reverses: 'e1' },
      { id: 'e3', soc: 'vv', bill: 'sal-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-01T17:40', note: '' },
      { id: 'e4', soc: 'vv', bill: 'wt-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-03T09:12', note: 'Loads match the gate entry log.' },
      { id: 'e5', soc: 'vv', bill: 'hk-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-04T19:02', note: '' },
      { id: 'e6', soc: 'vv', bill: 'stp-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-04T19:05', note: '' },
      { id: 'e7', soc: 'vv', bill: 'el-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-05T08:30', note: '' },
      { id: 'e8', soc: 'vv', bill: 'wb-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-05T08:31', note: '' },
      { id: 'e9', soc: 'vv', bill: 'aud-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-06T10:15', note: '' },
      { id: 'e10', soc: 'vv', bill: 'adm-oct', act: 'approve', by: 'S. Narayan, Treasurer', at: '2026-11-07T12:48', note: '' },
      { id: 'e11', soc: 'kh', bill: 'kh-hk', act: 'approve', by: 'N. Chowdary, Treasurer', at: '2026-11-05T09:00', note: '' },
      { id: 'e12', soc: 'kh', bill: 'kh-sec', act: 'approve', by: 'N. Chowdary, Treasurer', at: '2026-11-06T09:00', note: '' },
      { id: 'e13', soc: 'kh', bill: 'kh-el', act: 'approve', by: 'N. Chowdary, Treasurer', at: '2026-11-07T09:00', note: '' }
    ],

    proposals: [
      {
        id: 'cctv', soc: 'vv', title: 'Replace the Wing B CCTV system', by: 'K. Murthy, President', created: '2026-11-18', closes: '2026-12-13', status: 'open',
        reason: 'Wing B’s 16 cameras record to a unit installed in 2018. In the last 90 days, 9 cameras went offline at least once and 41 hours of footage were lost. The installer no longer stocks parts for this recorder.',
        series: { label: 'Camera hours offline, Wing B', unit: 'hours', data: [['Jun', 12], ['Jul', 18], ['Aug', 26], ['Sep', 41], ['Oct', 63], ['Nov', 88]], doc: 'd-cctv-log' },
        quotes: [
          { vendor: 'Netra Secure', amount: 485000, note: '16 cameras and recorder, 3-year warranty', pick: true },
          { vendor: 'Drishti Systems', amount: 520000, note: '16 cameras and recorder, 3-year warranty' },
          { vendor: 'Pixel Guard', amount: 440000, note: '16 cameras, reuses old recorder, 1-year warranty' }
        ],
        quotesDoc: 'd-cctv-quotes',
        funding: 'Paid from the sinking fund. No extra charge to owners.',
        thresholdPct: 50, tally: { yes: 168, no: 31, abstain: 13 }, myVote: null,
        photos: [U('cctv-1', 'Security camera on a brick wall', 'Avesta', 'avesta1', 'Example photo for the demo. Replace with the committee’s photo of camera B-07.'), U('cctv-2', 'White CCTV camera on a brick wall', 'Israel Fuentes', 'isfuentes', 'Example photo for the demo.')]
      },
      {
        id: 'cauvery', soc: 'vv', title: 'Reimbursement plan for the Cauvery water connection', by: 'K. Murthy, President', created: '2026-09-01', closes: '2026-09-27', status: 'closed',
        reason: 'The society paid the connection deposit from reserves. This plan recovers it from flats over 12 months, in line with each flat’s area.',
        quotes: [], funding: 'Recovered over 12 months, by flat area.',
        thresholdPct: 50, tally: { yes: 251, no: 64, abstain: 20 }, myVote: 'yes'
      },
      {
        id: 'kh-solar', soc: 'kh', title: 'Install rooftop solar on the North block', by: 'P. Reddy, President', created: '2026-11-15', closes: '2026-12-20', status: 'open',
        reason: 'Common-area electricity is the largest bill after security. A 40 kW rooftop system would cover about a third of it.',
        quotes: [{ vendor: 'Surya Rooftops', amount: 1960000, note: '40 kW, 5-year maintenance', pick: true }],
        funding: 'Half from reserves, half as a one-time charge by flat area.',
        thresholdPct: 50, tally: { yes: 61, no: 22, abstain: 6 }, myVote: null,
        photos: [U('solar', 'Rooftop solar panels seen from above', 'JVDE', 'jvde0ff', 'Example of a rooftop installation.')]
      }
    ],

    meetings: [
      {
        id: 'sgbm-dec', soc: 'vv', title: 'Special general body meeting', when: '2026-12-13T18:30', where: 'Online on Google Meet, and in the clubhouse', status: 'upcoming',
        agenda: ['Replace the Wing B CCTV system (vote)', 'Cauvery water reimbursement: progress', 'STP licence renewal before 15 January', 'Questions from owners'],
        proposal: 'cctv', joined: 146,
        questions: [
          ['Why not the cheapest quote for the CCTV?', 'en', 'A-203'],
          ['Will the new cameras cover the basement parking?', 'en', 'B-110'],
          ['CCTV ಗೆ ಮೀಸಲು ನಿಧಿಯಿಂದ ಹಣ ತೆಗೆದರೆ ಮುಂದೆ ತೊಂದರೆ ಆಗುವುದಿಲ್ಲವೇ?', 'kn', 'C-402'],
          ['Who maintains the cameras after the warranty ends?', 'en', 'D-1101'],
          ['कैमरा की रिकॉर्डिंग कितने दिन रखी जाएगी?', 'hi', 'E-305'],
          ['When will the Cauvery reimbursement reach owners?', 'en', 'A-904'],
          ['ಕಾವೇರಿ ನೀರಿನ ಹಣ ಯಾವಾಗ ವಾಪಸ್ ಬರುತ್ತದೆ?', 'kn', 'B-506'],
          ['Is the Cauvery connection working for all wings now?', 'en', 'C-108'],
          ['What happens if the STP licence renewal is late?', 'en', 'D-702'],
          ['Can owners see the last STP inspection report?', 'en', 'E-1002'],
          ['Please share the CCTV vendor comparison before the vote', 'en', 'B-207'],
          ['क्या पार्किंग में भी कैमरे लगेंगे?', 'hi', 'A-605']
        ],
        answered: []
      },
      { id: 'mc-nov', soc: 'vv', title: 'Managing committee meeting', when: '2026-11-08T19:00', where: 'Society office', status: 'done', agenda: ['October bills and cash flow', 'Wing B CCTV quotations', 'STP licence renewal'], minutes: 'd-mc-nov' },
      { id: 'agm-sep', soc: 'vv', title: 'Annual general body meeting', when: '2026-09-27T10:30', where: 'Clubhouse and online', status: 'done', agenda: ['Audited accounts for 2025-26', 'Cauvery water reimbursement plan (vote)', 'Budget for 2026-27'], minutes: 'd-agm' },
      { id: 'kh-dec', soc: 'kh', title: 'General body meeting', when: '2026-12-20T11:00', where: 'Online on Google Meet', status: 'upcoming', agenda: ['Rooftop solar (vote)', 'Water bill increase'], proposal: 'kh-solar', joined: 0, questions: [], answered: [] }
    ],

    events: [
      { id: 'ev1', soc: 'vv', title: 'Children’s art afternoon', when: '2026-12-06T16:00', where: 'Clubhouse' },
      { id: 'ev2', soc: 'vv', title: 'Sunday yoga on the lawn', when: '2026-11-29T07:00', where: 'Central lawn, every Sunday' }
    ],

    notices: [
      { id: 'n1', soc: 'vv', date: '2026-11-24', by: 'R. Hegde, Secretary', title: 'Water shutdown in Wing B on Friday 27 November', body: 'Water supply to Wing B will be off from 10 am to 2 pm while the riser valve is replaced. Please store water the night before.', photo: U('pipes', 'Water pipes and valves', 'Compagnons', 'sigmund') },
      { id: 'n2', soc: 'vv', date: '2026-11-20', by: 'R. Hegde, Secretary', title: 'Special general body meeting on Sunday 13 December', body: 'The meeting starts at 6:30 pm, online on Google Meet and in the clubhouse. Agenda: Wing B CCTV, Cauvery water update and STP licence renewal. Your personal joining link appears in the app on the day.' },
      { id: 'n3', soc: 'vv', date: '2026-11-15', by: 'R. Hegde, Secretary', title: 'STP licence renewal under way', body: 'Our consent to operate the sewage treatment plant is valid until 15 January 2027. The renewal application is being prepared. The current licence is in Documents.' },
      { id: 'n4', soc: 'vv', date: '2026-11-02', by: 'R. Hegde, Secretary', title: 'Thank you for the Diwali lights', body: 'Thank you to the volunteers from all five wings who put up the lights this year.', photo: U('diyas', 'A row of lit diyas', 'Phalguni Mestry', 'phalguni_mestry') },
      { id: 'n5', soc: 'kh', date: '2026-11-18', by: 'A. Varma, Secretary', title: 'General body meeting on 20 December', body: 'Rooftop solar and the water bill are on the agenda.' }
    ],

    docs: [
      { id: 'd-bylaws', soc: 'vv', scope: 'society', type: 'Bye-laws', title: 'Bye-laws of the association', date: '2019-06-10', pages: 24, body: ['Bye-laws of Veracious Vanivillas Owners’ Association, as amended at the general body meeting of 2023.', 'Clause 12. A general body meeting shall be called with at least fourteen days’ notice to all members.', 'Clause 18. The managing committee may approve urgent repairs up to ₹50,000 and shall place them before the next general body meeting.', 'Clause 21. Each apartment shall have one vote.'] },
      { id: 'd-audit', soc: 'vv', scope: 'society', type: 'Accounts', title: 'Audited accounts, 2025-26', date: '2026-08-30', pages: 31, body: ['Rao and Iyer, Chartered Accountants. Auditor’s report to the members of Veracious Vanivillas Owners’ Association for the year ended 31 March 2026.', 'Income from maintenance: ₹1.74 crore. Other income: ₹2.1 lakh.', 'Expenditure: ₹1.61 crore. Transfer to sinking fund: ₹12 lakh.', 'Sinking fund balance at 31 March 2026: ₹42.6 lakh.',
          'Expenditure by head: housekeeping ₹28.4 lakh, electricity ₹27.1 lakh, security ₹22.3 lakh, staff salaries ₹16.8 lakh, water ₹14.9 lakh, repairs and plumbing ₹13.5 lakh, sewage treatment ₹11.2 lakh, other ₹9.5 lakh, lift maintenance ₹6.8 lakh, garden ₹3.6 lakh, audit ₹2.7 lakh, office ₹2.1 lakh, pest control ₹2.1 lakh.'],
        // The same figures as data, so the assistant can show its working (js/assistant-plus.js). Keep in step with `body`.
        figures: { fy: '2025-26', closes: '2026-03-31', maint: 17412640, other: 210450, exp: 16107315, sink: 1200000, sinkClose: 4263118,
          heads: [['housekeeping', 2841206], ['electricity', 2709884], ['security', 2231519], ['salaries', 1679940], ['water', 1492377], ['plumbing', 1348716], ['stp', 1121604], ['other', 949812], ['lift', 680349], ['garden', 359268], ['audit', 270000], ['admin', 211563], ['pest', 211077]] } },
      { id: 'd-agm', soc: 'vv', scope: 'society', type: 'Minutes', title: 'Minutes of the AGM, 27 September 2026', date: '2026-09-29', pages: 6, body: ['Annual general meeting held on Sunday 27 September 2026 at 10:30 am, in the clubhouse and online. Chaired by the president.', 'Present: 118 flats in person, 61 online. Quorum confirmed by the secretary.', 'Item 2. Cauvery reimbursement plan: in favour 251 flats, against 64, abstained 20. Carried (advisory count alongside the show of hands).', 'Item 3. Budget for 2026-27 approved with maintenance unchanged at ₹3.75 per sq ft.'] },
      { id: 'd-mc-nov', soc: 'vv', scope: 'society', type: 'Minutes', title: 'Minutes of the managing committee, 8 November 2026', date: '2026-11-10', pages: 3, body: ['Managing committee meeting held on Sunday 8 November 2026 at 7 pm in the society office. Six of seven members present.', 'Item 1. October bills reviewed. The treasurer asked for attendance checks on all people-related bills before sign-off.', 'Item 2. Three quotations for the Wing B CCTV were compared. The committee recommends Netra Secure at ₹4,85,000 for its 3-year warranty that includes the recorder. To be put to owners at a special general body meeting.', 'Item 3. STP licence renewal to be filed by 15 December.'] },
      { id: 'd-stp', soc: 'vv', scope: 'society', type: 'Licence', title: 'STP consent to operate', date: '2025-01-16', pages: 2, expires: '2027-01-15', body: ['Consent to operate the sewage treatment plant (400 kL a day). Conditions: monthly lab reports, a sludge disposal log, and treated water used only for gardens and flushing.', 'Consent to operate the sewage treatment plant of 300 KLD capacity.', 'Valid until 15 January 2027.'] },
      { id: 'd-fire', soc: 'vv', scope: 'society', type: 'Licence', title: 'Fire safety certificate', date: '2024-08-21', pages: 2, expires: '2027-08-20', body: ['Fire safety certificate for Wings A to E and the clubhouse. Conditions: a fire drill every year and extinguisher refills recorded in the log.', 'Fire safety certificate for residential towers A to E.', 'Valid until 20 August 2027.'] },
      { id: 'd-lift', soc: 'vv', scope: 'society', type: 'Licence', title: 'Lift safety certificates, Wings A to E', date: '2026-03-04', pages: 10, expires: '2027-03-03', body: ['Lift safety certificates for 10 lifts, issued after the annual inspection. One certificate per lift, Wings A to E.', 'Ten passenger lifts inspected and certified.', 'Valid until 3 March 2027.'] },
      { id: 'd-cctv-quotes', soc: 'vv', scope: 'society', type: 'Quotations', title: 'Wing B CCTV quotations', date: '2026-11-05', pages: 7, body: ['Three sealed quotations for replacing the Wing B CCTV system, opened at the managing committee meeting on 8 November 2026.', 'Netra Secure: ₹4,85,000 for 16 cameras and a new recorder, 3-year warranty.', 'Drishti Systems: ₹5,20,000 for 16 cameras and a new recorder, 3-year warranty.', 'Pixel Guard: ₹4,40,000 for 16 cameras reusing the existing recorder, 1-year warranty.'] },
      { id: 'd-cctv-log', soc: 'vv', scope: 'society', type: 'Log', title: 'Wing B camera fault log, June to November', date: '2026-11-16', pages: 4, body: ['Fault log kept by the security supervisor. Each entry shows the camera, the date, what failed and who was told.', 'Camera hours offline: June 12, July 18, August 26, September 41, October 63, November (to 16th) 88.', '9 of 16 cameras went offline at least once in the last 90 days. 41 hours of footage were lost in total.'] },
      { id: 'd-pest', soc: 'vv', scope: 'committee', type: 'Contract', title: 'Pest control contract, Kavach Pest Control', date: '2026-04-01', pages: 3, body: ['Annual contract with Kavach Pest Control, 1 April 2026 to 31 March 2027. Signed by the secretary and the vendor.', 'Scope: common areas of Wings A to E.', 'Frequency: twice a week. Monthly charge: ₹18,000.', 'Any change in frequency needs written approval from the managing committee.'] },
      { id: 'd-deed', soc: 'vv', scope: 'flat', flat: 'B-304', type: 'Ownership', title: 'Sale deed, flat B-304', date: '2015-03-12', pages: 18, masked: true, body: ['Sale deed for flat B-304, Wing B, 1,040 sq ft super built-up area. Registered in 2015. Personal details are masked in this copy.', 'Sale deed for apartment B-304, Veracious Vanivillas, carpet area 1,040 sq ft.', 'Purchaser: Meera Kulkarni. Aadhaar: [masked]. PAN: [masked].'] },
      { id: 'd-khata', soc: 'vv', scope: 'flat', flat: 'B-304', type: 'Ownership', title: 'e-Khata, flat B-304', date: '2026-05-02', pages: 1, body: ['Property tax and khata extract for flat B-304. Personal details are masked in this copy.', 'Digitally signed e-Khata. Owner: Meera Kulkarni.'] },
      { id: 'd-share', soc: 'vv', scope: 'flat', flat: 'B-304', type: 'Membership', title: 'Share certificate, flat B-304', date: '2015-06-01', pages: 1, body: ['Share certificate of Veracious Vanivillas Owners’ Association for flat B-304. Signed by the secretary and the treasurer.', 'Certificate number 0412 (demo). Member: Meera Kulkarni.'] },
      { id: 'kh-bylaws', soc: 'kh', scope: 'society', type: 'Bye-laws', title: 'Bye-laws of the association', date: '2018-01-10', pages: 20, body: ['Bye-laws of Kadamba Heights Residents’ Welfare Association, as adopted at its first general body meeting.'] }
    ],

    statement: {
      'vv:B-304': [
        { id: 'i1', kind: 'invoice', date: '2026-04-01', label: 'Maintenance, April to June 2026', amount: 11700, ref: 'INV-26Q1-B304' },
        { id: 'r1', kind: 'receipt', date: '2026-04-06', label: 'Bank transfer received', amount: 11700, ref: 'R-26-04-0412' },
        { id: 'i2', kind: 'invoice', date: '2026-07-01', label: 'Maintenance, July to September 2026', amount: 11700, ref: 'INV-26Q2-B304' },
        { id: 'r2', kind: 'receipt', date: '2026-07-04', label: 'Bank transfer received', amount: 11700, ref: 'R-26-07-0731' },
        { id: 'i3', kind: 'invoice', date: '2026-10-01', label: 'Maintenance, October to December 2026', amount: 11700, ref: 'INV-26Q3-B304' },
        { id: 'r3', kind: 'receipt', date: '2026-10-09', label: 'Bank transfer received', amount: 11700, ref: 'R-26-10-0688' }
      ]
    },

    viewLog: [
      { who: 'Lakshmi Rao, Office manager', what: 'Opened your flat statement to answer a dues query', at: '2026-11-21T10:42' },
      { who: 'S. Narayan, Treasurer', what: 'Viewed dues for Wing B, which includes your flat', at: '2026-11-18T19:05' },
      { who: 'R. Hegde, Secretary', what: 'Checked your ownership record during the register review', at: '2026-10-30T16:20' },
      { who: 'You', what: 'Viewed your July receipt', at: '2026-10-09T08:14' }
    ],

    household: [
      { name: 'Meera Kulkarni', rel: 'Owner (you)', access: 'Everything for flat B-304, including voting' },
      { name: 'Arjun Kulkarni', rel: 'Family', access: 'Can see documents and finances. Cannot vote.' },
      { name: 'Rahul Shetty', rel: 'Tenant', access: 'Notices and events only' }
    ],

    requests: [
      { id: 'q1', soc: 'vv', title: 'Copy of the Wing B lift maintenance contract', created: '2026-11-22', status: 'Office is preparing it', due: '2026-11-29', by: 'Meera Kulkarni' }
    ],

    // Owner register (fictional sample). Matching is on flat plus phone.
    register: {
      vv: [
        { flat: 'B-304', name: 'Meera Kulkarni', type: 'owner', phone: '+971 •• ••• 4411', cert: '0412' },
        { flat: 'C-1102', name: 'Rohan Mehta', type: 'owner', phone: '+91 ••••• •2781', cert: '0518' },
        { flat: 'D-101', name: 'Sunita Pai', type: 'owner', phone: '+91 ••••• •0934', cert: '0607' },
        { flat: 'E-1203', name: 'Farah Siddiqui', type: 'owner', phone: '+971 •• ••• 2208', cert: '0790' },
        { flat: 'A-203', name: 'Gopal Iyengar', type: 'owner', phone: '+91 ••••• •5520', cert: '0033' }
      ],
      kh: [
        { flat: 'N-702', name: 'Meera Kulkarni', type: 'owner', phone: '+971 •• ••• 4411', cert: 'KH-122' }
      ]
    },

    ownerQueue: [
      { id: 'oq1', soc: 'vv', name: 'Rohan Mehta', flat: 'C-1102', claim: 'Owner', evidence: 'e-Khata, digitally signed', via: 'DigiLocker', at: '2026-11-23T09:10', status: 'pending' },
      { id: 'oq2', soc: 'vv', name: 'Vikram Pai', flat: 'D-101', claim: 'Owner', evidence: 'Sale deed (scan)', via: 'PAN check', at: '2026-11-22T21:40', status: 'pending' },
      { id: 'oq3', soc: 'vv', name: 'Farah Siddiqui', flat: 'E-1203', claim: 'Owner', evidence: 'Encumbrance certificate', via: 'DigiLocker', at: '2026-11-21T14:05', status: 'pending', note: 'Lives abroad. Code sent by email.' },
      { id: 'oq4', soc: 'kh', name: 'Meera Kulkarni', flat: 'N-702', claim: 'Owner', evidence: 'Sale deed (scan)', via: 'DigiLocker', at: '2026-11-24T20:15', status: 'pending', mine: true }
    ]
  };
};

/* Categories, in the order owners see them */
MS.CATS = {
  housekeeping: ['Housekeeping', 'ಸ್ವಚ್ಛತೆ ಮತ್ತು ನಿರ್ವಹಣೆ', 'हाउसकीपिंग'],
  security:     ['Security', 'ಭದ್ರತೆ', 'सुरक्षा'],
  electricity:  ['Common-area electricity', 'ಸಾಮಾನ್ಯ ಪ್ರದೇಶದ ವಿದ್ಯುತ್', 'कॉमन एरिया बिजली'],
  water:        ['Water', 'ನೀರು', 'पानी'],
  plumbing:     ['Plumbing repairs', 'ಕೊಳಾಯಿ ದುರಸ್ತಿ', 'प्लंबिंग मरम्मत'],
  salaries:     ['Staff salaries', 'ಸಿಬ್ಬಂದಿ ವೇತನ', 'स्टाफ़ वेतन'],
  stp:          ['Sewage treatment plant', 'ಒಳಚರಂಡಿ ಸಂಸ್ಕರಣಾ ಘಟಕ', 'सीवेज ट्रीटमेंट प्लांट'],
  lift:         ['Lift maintenance', 'ಲಿಫ್ಟ್ ನಿರ್ವಹಣೆ', 'लिफ़्ट रखरखाव'],
  pest:         ['Pest control', 'ಕೀಟ ನಿಯಂತ್ರಣ', 'कीट नियंत्रण'],
  garden:       ['Garden', 'ಉದ್ಯಾನ', 'बगीचा'],
  audit:        ['Audit and accounts', 'ಲೆಕ್ಕಪರಿಶೋಧನೆ', 'ऑडिट और लेखा'],
  admin:        ['Office and admin', 'ಕಚೇರಿ ವೆಚ್ಚ', 'दफ़्तर का ख़र्च']
};

/* Demo roles. One person per role, so the pitch can switch views. */
MS.ROLES = {
  owner:     { label: 'Owner', person: 'me' },
  treasurer: { label: 'Treasurer', person: 'treasurer' },
  secretary: { label: 'Secretary', person: 'secretary' },
  chair:     { label: 'President', person: 'chair' },
  office:    { label: 'Office staff', person: 'office' },
  tenant:    { label: 'Tenant', person: 'Rahul Shetty' },
  team:      { label: 'MySociety team', person: 'Verification desk' }
};
