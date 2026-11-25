/* Neighbourhood walk: a line drawing of the society and the places around it, from soc.near in seed.js.
   Used on the owner home band (until the society adds a cover photo) and on the Neighbourhood page.
   Colours come from CSS variables in css/walk.css, so one drawing serves the plum band, light and dark pages.
   Hover, keyboard focus or a tap on a place lifts it and swaps its walking time for its distance. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, esc = U.esc, t = MS.t;

  // Where each drawing sits (viewBox 0 0 1200 300, ground line at y 262): hit box and label anchor.
  const SLOT = {
    school: { hit: [204, 104, 126, 160], lbl: [267, 126] },
    station: { hit: [352, 116, 162, 148], lbl: [435, 136] },
    gate: { hit: [560, 126, 120, 138], lbl: [620, 142] },
    temple: { hit: [722, 112, 170, 152], lbl: [805, 130] },
    lake: { hit: [920, 120, 270, 144], lbl: [1065, 200] }
  };
  const ROUTE = 'M100 262C100 274 112 279 130 279L920 279C944 279 956 272 962 264';

  const r = (cls, x, y, w, h, extra) => '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (extra || '') + '/>';
  const p = (cls, d) => '<path class="' + cls + '" d="' + d + '"/>';

  function drawings(motion) {
    const blink = (dur) => motion ? '<animate attributeName="fill-opacity" values="1;.55;1" dur="' + dur + '" repeatCount="indefinite"/>' : '';
    return {
      // Kendriya Vidyalaya: school block, gabled centre with a clock, flag on a pole
      school: r('w-wall', 214, 200, 106, 62) + r('w-wall', 248, 182, 38, 80) + p('w-roof', 'M240 184L267 164L294 184Z') +
        '<circle class="w-thin" cx="267" cy="197" r="5"/>' + p('w-thin', 'M267 194V197H270') +
        [[222, 210, 1], [236, 210, 0], [288, 210, 0], [302, 210, 1], [222, 232, 0], [236, 232, 0], [288, 232, 1], [302, 232, 0]]
          .map(w => r(w[2] ? 'w-lit' : 'w-win', w[0], w[1], 10, 12, ' rx="1.5"')).join('') +
        r('w-door', 259, 238, 16, 24, ' rx="2"') + p('w-line', 'M230 200V150') + p('w-lit w-flag', 'M230 151H247L243 156L247 161H230Z'),
      // Yelahanka Junction: gabled hall, clock tower, yellow name board, arched doors
      station: r('w-wall', 370, 206, 130, 56) + p('w-roof', 'M362 208L380 190H490L508 208Z') + r('w-wall', 426, 170, 18, 20) +
        p('w-roof', 'M421 172L435 158L449 172Z') + '<circle class="w-thin" cx="435" cy="181" r="4"/>' +
        r('w-lit', 405, 213, 60, 12, ' rx="1"') + p('w-thin', 'M413 219H457') +
        p('w-win', 'M380 262V244Q388 233 396 244V262Z') + p('w-lit', 'M427 262V244Q435 233 443 244V262Z') +
        '<path class="w-lit" d="M474 262V244Q482 233 490 244V262Z">' + blink('3.2s') + '</path>',
      // CRPF campus: stone pillars with flags, arched name band, barred gate
      gate: r('w-stone', 574, 190, 16, 72) + r('w-stone', 650, 190, 16, 72) + r('w-wall', 571, 184, 22, 6) + r('w-wall', 647, 184, 22, 6) +
        p('w-roof', 'M590 198Q620 176 650 198V208Q620 188 590 208Z') +
        p('w-thin', 'M590 224H650M590 244H650M598 224V262M606 224V262M614 224V262M622 224V262M630 224V262M638 224V262M646 224V262') +
        p('w-line', 'M582 184V164M658 184V164') + p('w-lit w-flag', 'M582 165H595L592 169L595 173H582Z') + p('w-lit w-flag', 'M658 165H645L648 169L645 173H658Z'),
      // Venugopala Swamy temple: tiered gopuram, compound wall, small vimana, flag mast with a lamp
      temple: r('w-stone', 730, 246, 150, 16) + r('w-wall', 738, 226, 134, 20) +
        p('w-wall', 'M777 246V214H833V246Z') + p('w-wall', 'M781 214V200H829V214Z') + p('w-wall', 'M786 200V188H824V200Z') +
        p('w-wall', 'M791 188V178H819V188Z') + p('w-wall', 'M796 178V170H814V178Z') + p('w-roof', 'M792 171Q805 156 818 171Z') +
        p('w-line', 'M799 164V159M805 161V154M811 164V159') + p('w-thin', 'M786 220V240M824 220V240M790 204V210M820 204V210') +
        p('w-door', 'M796 246V231Q805 222 814 231V246Z') + r('w-wall', 846, 214, 20, 12) + p('w-roof', 'M843 215L856 204L869 215Z') +
        p('w-line', 'M752 226V188') + p('w-thin', 'M747 194H757M748 201H756') +
        '<circle class="w-lit w-bulb" cx="752" cy="185" r="2.6">' + blink('2.6s') + '</circle>',
      // Puttenahalli Lake: water on a low bank, trees, a wading bird, birds overhead
      lake: p('w-hill', 'M900 262C930 246 980 240 1060 240C1130 240 1170 248 1200 262Z') +
        p('w-water', 'M960 262C975 252 1010 248 1060 248C1110 248 1150 252 1172 262Z') + p('w-thin', 'M996 256H1020M1066 253H1096M1118 258H1138') +
        p('w-line', 'M936 262V236M956 262V244M1182 262V238') +
        '<circle class="w-leaf" cx="936" cy="226" r="12"/><circle class="w-leaf" cx="956" cy="236" r="9"/><circle class="w-leaf" cx="1182" cy="228" r="11"/>' +
        p('w-line', 'M1146 262V246M1150 262V246') + p('w-wall', 'M1138 241Q1147 232 1158 240Q1147 247 1138 241Z') +
        p('w-line', 'M1154 238Q1160 226 1156 219') + '<circle class="w-wall" cx="1157" cy="218" r="2.6"/>' + p('w-line', 'M1159 218L1167 221') +
        '<g class="w-thin">' + (motion ? '<animateTransform attributeName="transform" type="translate" values="0 0;30 -6;0 0" dur="14s" repeatCount="indefinite"/>' : '') +
        '<path d="M1000 140q6-6 12 0q6-6 12 0"/><path d="M1040 124q5-5 10 0q5-5 10 0"/><path d="M1078 146q4-4 8 0q4-4 8 0"/></g>'
    };
  }

  // The society's own block, with the pin carrying its name
  function home(soc, motion) {
    const lit = { '50,106': 1, '128,106': 1, '89,138': 1, '128,170': 1, '50,202': 1, '89,202': 1 };
    let w = '';
    [106, 138, 170, 202].forEach(y => [50, 89, 128].forEach(x => {
      const on = lit[x + ',' + y], tw = motion && on && (x + y) % 4 === 0;
      w += '<rect class="' + (on ? 'w-lit' : 'w-win') + '" x="' + x + '" y="' + y + '" width="22" height="16" rx="2">' + (tw ? '<animate attributeName="fill-opacity" values="1;.55;1" dur="3.6s" repeatCount="indefinite"/>' : '') + '</rect>';
    }));
    const name = soc.name, pw = Math.max(120, Math.round(name.length * 8.4) + 28);
    return '<g aria-hidden="true">' + r('w-wall', 40, 100, 120, 162) + r('w-stone', 34, 94, 132, 7) +
      p('w-thin', 'M40 132H160M40 164H160M40 196H160M40 228H160') +
      p('w-thin', 'M47 128H75M86 128H114M125 128H153M47 160H75M86 160H114M125 160H153M47 192H75M86 192H114M125 192H153M47 224H75M86 224H114M125 224H153') +
      w + r('w-win', 50, 236, 22, 16, ' rx="2"') + r('w-lit', 128, 236, 22, 16, ' rx="2"') + r('w-door', 86, 232, 28, 30, ' rx="3"') +
      '<g class="w-pin"><rect x="' + (100 - pw / 2) + '" y="56" width="' + pw + '" height="26" rx="13"/><path d="M94 82L100 90L106 82Z"/>' +
      '<text x="100" y="74" text-anchor="middle">' + esc(name) + '</text></g></g>';
  }

  /* U.walkScene(soc) → SVG markup, or '' when the society has no places on record */
  U.walkScene = (soc) => {
    const near = MS.sel.near(soc); if (!near) return '';
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const D = drawings(motion);
    const places = near.places.filter(pl => SLOT[pl.id]);
    const spots = places.map(pl => {
      const s = SLOT[pl.id], walk = t('near.walk', { n: pl.min }), dist = t('near.km', { n: pl.km.toFixed(1) });
      return '<g class="spot" data-act="walk-spot" tabindex="0" role="button" aria-pressed="false" aria-label="' + esc(pl.name + ', ' + walk + ', ' + dist) + '">' +
        '<rect class="w-hit" x="' + s.hit[0] + '" y="' + s.hit[1] + '" width="' + s.hit[2] + '" height="' + s.hit[3] + '"/>' +
        '<g class="w-lift">' + D[pl.id] + '</g>' +
        '<g class="w-lbl" text-anchor="middle"><text class="w-name" x="' + s.lbl[0] + '" y="' + s.lbl[1] + '">' + esc(pl.name) + '</text>' +
        '<text class="w-sub w-walk" x="' + s.lbl[0] + '" y="' + (s.lbl[1] + 16) + '">' + esc(walk) + '</text>' +
        '<text class="w-sub w-km" x="' + s.lbl[0] + '" y="' + (s.lbl[1] + 16) + '">' + esc(dist) + '</text></g></g>';
    }).join('');
    const clouds = '<g class="w-cloud" aria-hidden="true"><path d="M900 58a14 14 0 0 0-26-6a11 11 0 0 0-19 8h45z">' + (motion ? '<animateTransform attributeName="transform" type="translate" values="0 0;-40 0;0 0" dur="36s" repeatCount="indefinite"/>' : '') + '</path>' +
      '<path d="M380 44a16 16 0 0 0-30-7a12 12 0 0 0-21 9h51z">' + (motion ? '<animateTransform attributeName="transform" type="translate" values="0 0;36 0;0 0" dur="44s" repeatCount="indefinite"/>' : '') + '</path></g>';
    const walkers = motion ? [0, -7].map(b => '<circle class="w-walker" r="4"><animateMotion dur="16s" begin="' + b + 's" repeatCount="indefinite" path="' + ROUTE + '"/></circle>').join('') : '';
    const label = soc.name + ' and nearby places: ' + places.map(pl => pl.name).join(', ');
    return '<svg class="walk" viewBox="0 0 1200 300" role="group" aria-label="' + esc(label) + '">' + clouds +
      '<g class="w-art">' + spots + home(soc, motion) +
      '<path class="w-ground" d="M0 262H1200"/>' +
      '<path class="w-route" d="' + ROUTE + '">' + (motion ? '<animate attributeName="stroke-dashoffset" from="0" to="-22" dur="2.4s" repeatCount="indefinite"/>' : '') + '</path>' +
      walkers + '</g></svg>';
  };

  /* Tap or Enter on a place: keep it lifted (touch has no hover). Only one at a time. */
  U.walkToggle = (el) => {
    const on = !el.classList.contains('on');
    el.closest('.walk').querySelectorAll('.spot.on').forEach(s => { s.classList.remove('on'); s.setAttribute('aria-pressed', 'false'); });
    if (on) { el.classList.add('on'); el.setAttribute('aria-pressed', 'true'); }
  };
})();
