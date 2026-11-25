/* Neighbourhood: the walk drawing plus every walking time with its source, and emergency services.
   Owners read it; the Secretary or President marks each time as checked (their name goes on the record)
   and chooses whether the walk shows on the owners' home band.
   Every time opens its route in Google Maps, so the number links to where it came from. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, t = MS.t, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};
  const ext = (href, html, cls, label) => '<a class="' + (cls || '') + '" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + html + '</a>';

  // "Not yet checked" or "Checked" chip for a place, with who and when
  MS.placeChip = (pl) => pl.checkedBy
    ? '<span class="tag ok">' + I('check') + esc(t('near.checked')) + '</span>'
    : '<span class="tag warn-tag">' + esc(t('near.unchecked')) + '</span>';
  MS.placeSource = (pl) => pl.checkedBy ? 'Confirmed by ' + pl.checkedBy + ', ' + U.date(pl.checkedAt.slice(0, 10)) : pl.src;
  const fromText = (near) => near.from.charAt(0).toLowerCase() + near.from.slice(1);

  /* Compact list for the owner home: the three nearest places */
  MS.nearPanel = (soc) => {
    const near = S.near(soc); if (!near) return '';
    const list = S.nearPlaces(soc).slice(0, 3), open = S.nearPlaces(soc).filter(p => !p.checkedBy).length;
    return '<section class="panel near-panel"><div class="panel-h"><h2>' + esc(t('near.around')) + '</h2>' +
      (open ? '<span class="tag warn-tag">' + esc(t('near.unchecked')) + '</span>' : '<span class="tag ok">' + I('check') + esc(t('near.checked')) + '</span>') + '</div>' +
      '<p class="panel-note">' + esc(t('near.from', { f: fromText(near) })) + '</p>' +
      '<ul class="rows">' + list.map(pl => '<li><a class="row" href="#neighbourhood"><div class="row-ico">' + I('pin') + '</div><div class="row-main"><b>' + esc(pl.name) + '</b><small>' + esc(pl.kind) + '</small></div>' +
        '<div class="row-end num">' + esc(t('near.walk', { n: pl.min })) + '<small>' + U.dist(pl.km) + '</small></div></a></li>').join('') + '</ul>' +
      '<a class="panel-foot" href="#neighbourhood">' + esc(t('near.all')) + I('chev', 'chev') + '</a></section>';
  };

  /* Owner home: call buttons for 112 and 108, then the nearest hospital, police and fire station by road */
  const callBtn = (h, big) => '<a class="sos-call' + (big ? ' main' : '') + '" href="tel:' + h.n + '"><span class="sos-n">' + esc(h.n) + '</span><span class="sos-l">' + esc(t(h.k)) + '</span></a>';
  MS.sosPanel = (soc) => {
    const em = S.emergency(soc), lines = S.helplines(soc).filter(h => h.main);
    const first = type => em.find(p => p.type === type);
    const rows = [['hospital', 'sos.hospital'], ['police', 'sos.police'], ['fire', 'sos.fire']].map(([type, k]) => {
      const p = first(type); if (!p) return '';
      return '<li class="row sos-row"><div class="row-ico">' + I(type === 'hospital' ? 'plus' : type === 'police' ? 'shield' : 'flag') + '</div><div class="row-main"><small>' + esc(t(k)) + '</small><b>' + esc(p.name) + '</b></div>' +
        '<div class="row-end">' + ext(S.directions(soc, p.q), '<span class="num">' + esc(t('sos.car', { n: p.car })) + '</span><small>' + esc(t('sos.dir')) + '</small>', 'sos-dir', p.name + ', ' + t('sos.car', { n: p.car }) + '. ' + t('sos.dir')) + '</div></li>';
    }).join('');
    return '<section class="panel sos-panel" aria-labelledby="sos-h"><div class="panel-h"><h2 id="sos-h">' + esc(t('sos.title')) + '</h2></div>' +
      '<div class="sos-calls">' + lines.map(h => callBtn(h, true)).join('') + '</div><p class="panel-note">' + esc(t('sos.free')) + '</p>' +
      (rows ? '<ul class="rows">' + rows + '</ul>' : '') +
      '<a class="panel-foot" href="#neighbourhood">' + esc(t('sos.all')) + I('chev', 'chev') + '</a></section>';
  };

  R.neighbourhood = {
    title: () => t('nav.near'),
    render() {
      const soc = S.soc(), near = S.near(soc), em = S.emergency(soc);
      const canEdit = ['chair', 'secretary'].includes(MS.session.role);
      const checkBtn = pl => canEdit ? '<td class="act"><button class="btn ' + (pl.checkedBy ? 'btn-ghost' : 'btn-primary') + '" data-act="place-check" data-id="' + esc(pl.id) + '" aria-pressed="' + !!pl.checkedBy + '">' + (pl.checkedBy ? 'Undo' : 'Mark checked') + '</button></td>' : '';
      const src = pl => '<td>' + MS.placeChip(pl) + '<small>' + esc(MS.placeSource(pl)) + '</small></td>';

      // Emergency: helplines (tap to call) and nearby services by road
      const helpGrid = '<div class="sos-grid">' + S.helplines(soc).map(h => callBtn(h, h.main)).join('') + '</div>';
      const emRows = em.map(p => '<tr><th scope="row"><b>' + esc(p.name) + '</b><small>' + esc(p.kind) + (p.tollFree ? ' · Toll-free <a href="tel:' + p.tollFree.replace(/\s/g, '') + '">' + esc(p.tollFree) + '</a>' : '') + '</small></th>' +
        '<td class="num">' + ext(S.directions(soc, p.q), esc(t('sos.car', { n: p.car })), 'src-link') + '</td><td class="num">' + U.dist(p.km) + '</td>' + src(p) + checkBtn(p) + '</tr>').join('');
      const emSection = '<section class="panel" id="emergency" aria-labelledby="em-h"><div class="panel-h"><h2 id="em-h">' + esc(t('sos.title')) + '</h2></div>' +
        '<p class="panel-note">' + esc(t('sos.free')) + '</p><div class="pad-x">' + helpGrid + '</div>' +
        (em.length ? '<div class="table-scroll"><table class="near-table"><thead><tr><th scope="col">Nearby service</th><th scope="col" class="num">By car</th><th scope="col" class="num">Distance</th><th scope="col">Source</th>' + (canEdit ? '<th scope="col"><span class="sr-only">Action</span></th>' : '') + '</tr></thead><tbody>' + emRows + '</tbody></table></div>' : '') + '</section>';

      if (!near) return '<div class="page near-page">' + U.head(t('nav.near'), esc(soc.name), '', U.back('society', 'Society')) +
        (em.length ? '' : U.empty('pin', 'No places on record yet', canEdit ? 'Add nearby places so owners can see what is around the society.' : 'The committee has not added nearby places for this society yet.')) + emSection + '</div>';

      const places = S.nearPlaces(soc), all = places.concat(em), done = all.filter(p => p.checkedBy).length;
      const rows = places.map(pl => '<tr><th scope="row"><b>' + esc(pl.name) + '</b><small>' + esc(pl.kind) + '</small></th>' +
        '<td class="num">' + ext(S.directions(soc, pl.q, 'walking'), esc(t('near.walk', { n: pl.min })), 'src-link') + '</td><td class="num">' + U.dist(pl.km) + '</td>' + src(pl) + checkBtn(pl) + '</tr>').join('');
      return '<div class="page near-page">' +
        U.head(t('nav.near'), esc(soc.name) + '. ' + esc(t('near.from', { f: fromText(near) })), canEdit ? '<span class="tag gold">' + esc(S.person(soc, MS.session.role)) + '</span>' : '', U.back('society', 'Society')) +
        '<section class="panel walk-panel" aria-label="Drawing of the walk from the society">' + U.walkScene(soc) + '<p class="faint">' + esc(t('near.hint')) + '</p></section>' +
        emSection +
        '<section class="panel"><div class="panel-h" style="flex-wrap:wrap"><div><h2>Places and their sources</h2><p class="panel-note" style="padding:0;margin:4px 0 0">' + done + ' of ' + all.length + ' times checked. Owners see “' + esc(t('near.unchecked')) + '” on the rest. Each time opens its route in Google Maps.</p></div></div>' +
        '<div class="table-scroll"><table class="near-table"><thead><tr><th scope="col">Place</th><th scope="col" class="num">On foot</th><th scope="col" class="num">Distance</th><th scope="col">Source</th>' + (canEdit ? '<th scope="col"><span class="sr-only">Action</span></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>' +
        '<div class="grid-2 near-foot">' +
        (canEdit ? '<section class="panel pad stack"><h2>On owners’ screens</h2><label class="choice near-switch"><input type="checkbox" data-act="near-band"' + (near.showOnBand ? ' checked' : '') + '><span><b>Show the walk on the home band</b><small>Replaces the drawn towers. A cover photo still takes its place once added.</small></span></label>' +
          '<dl class="kv"><dt>Measured from</dt><dd>' + esc(near.from) + '</dd></dl></section>' : '') +
        '<section class="panel pad">' + U.note('<b>Why each time has a source.</b> Every number in MySociety opens where it came from. These times come from Google Maps routes. Owners see “' + esc(t('near.unchecked')) + '” until the secretary walks or confirms them, and their name goes on the record.', '', 'info') + '</section>' +
        '</div></div>';
    }
  };
})();
