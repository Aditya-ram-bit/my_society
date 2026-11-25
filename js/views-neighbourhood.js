/* Neighbourhood: the walk drawing plus every walking time with its source.
   Owners read it; the Secretary or President marks each time as checked (their name goes on the record)
   and chooses whether the walk shows on the owners' home band. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, S = MS.sel, t = MS.t, esc = U.esc, I = U.icon;
  const R = MS.routes = MS.routes || {};

  // "Not yet checked" or "Checked" chip for a place, with who and when
  MS.placeChip = (pl) => pl.checkedBy
    ? '<span class="tag ok">' + I('check') + esc(t('near.checked')) + '</span>'
    : '<span class="tag warn-tag">' + esc(t('near.unchecked')) + '</span>';
  MS.placeSource = (pl) => pl.checkedBy ? 'Confirmed by ' + pl.checkedBy + ', ' + U.date(pl.checkedAt.slice(0, 10)) : pl.src;

  /* Compact list for the owner home: the three nearest places */
  MS.nearPanel = (soc) => {
    const near = S.near(soc); if (!near) return '';
    const list = S.nearPlaces(soc).slice(0, 3), open = S.nearPlaces(soc).filter(p => !p.checkedBy).length;
    return '<section class="panel near-panel"><div class="panel-h"><h2>' + esc(t('near.around')) + '</h2>' +
      (open ? '<span class="tag warn-tag">' + esc(t('near.unchecked')) + '</span>' : '<span class="tag ok">' + I('check') + esc(t('near.checked')) + '</span>') + '</div>' +
      '<p class="panel-note">' + esc(t('near.from', { f: near.from.charAt(0).toLowerCase() + near.from.slice(1) })) + '</p>' +
      '<ul class="rows">' + list.map(pl => '<li><a class="row" href="#neighbourhood"><div class="row-ico">' + I('pin') + '</div><div class="row-main"><b>' + esc(pl.name) + '</b><small>' + esc(pl.kind) + '</small></div>' +
        '<div class="row-end num">' + esc(t('near.walk', { n: pl.min })) + '<small>' + pl.km.toFixed(1) + ' km</small></div></a></li>').join('') + '</ul>' +
      '<a class="panel-foot" href="#neighbourhood">' + esc(t('near.all')) + I('chev', 'chev') + '</a></section>';
  };

  R.neighbourhood = {
    title: () => t('nav.near'),
    render() {
      const soc = S.soc(), near = S.near(soc);
      const canEdit = ['chair', 'secretary'].includes(MS.session.role);
      if (!near) return '<div class="page">' + U.head(t('nav.near'), esc(soc.name), '', U.back('society', 'Society')) +
        U.empty('pin', 'No places on record yet', canEdit ? 'Add nearby places so owners can see what is around the society.' : 'The committee has not added nearby places for this society yet.') + '</div>';
      const places = S.nearPlaces(soc), done = places.filter(p => p.checkedBy).length;
      const rows = places.map(pl => '<tr><th scope="row"><b>' + esc(pl.name) + '</b><small>' + esc(pl.kind) + '</small></th>' +
        '<td class="num">' + esc(t('near.walk', { n: pl.min })) + '</td><td class="num">' + pl.km.toFixed(1) + ' km</td>' +
        '<td>' + MS.placeChip(pl) + '<small>' + esc(MS.placeSource(pl)) + '</small></td>' +
        (canEdit ? '<td class="act"><button class="btn ' + (pl.checkedBy ? 'btn-ghost' : 'btn-primary') + '" data-act="place-check" data-id="' + esc(pl.id) + '" aria-pressed="' + !!pl.checkedBy + '">' + (pl.checkedBy ? 'Undo' : 'Mark checked') + '</button></td>' : '') + '</tr>').join('');
      return '<div class="page near-page">' +
        U.head(t('nav.near'), esc(soc.name) + '. ' + esc(t('near.from', { f: near.from.charAt(0).toLowerCase() + near.from.slice(1) })), canEdit ? '<span class="tag gold">' + esc(S.person(soc, MS.session.role)) + '</span>' : '', U.back('society', 'Society')) +
        '<section class="panel walk-panel" aria-label="Drawing of the walk from the society">' + U.walkScene(soc) + '<p class="faint">' + esc(t('near.hint')) + '</p></section>' +
        '<section class="panel"><div class="panel-h" style="flex-wrap:wrap"><div><h2>Places and their sources</h2><p class="panel-note" style="margin:4px 0 0">' + done + ' of ' + places.length + ' checked. Owners see “' + esc(t('near.unchecked')) + '” on the rest.</p></div></div>' +
        '<div class="table-scroll"><table class="near-table"><thead><tr><th scope="col">Place</th><th scope="col" class="num">Walk</th><th scope="col" class="num">Distance</th><th scope="col">Source</th>' + (canEdit ? '<th scope="col"><span class="sr-only">Action</span></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>' +
        '<div class="grid-2 near-foot">' +
        (canEdit ? '<section class="panel pad stack"><h2>On owners’ screens</h2><label class="choice near-switch"><input type="checkbox" data-act="near-band"' + (near.showOnBand ? ' checked' : '') + '><span><b>Show the walk on the home band</b><small>Replaces the drawn towers. A cover photo still takes its place once added.</small></span></label>' +
          '<dl class="kv"><dt>Measured from</dt><dd>' + esc(near.from) + '</dd></dl></section>' : '') +
        '<section class="panel pad">' + U.note('<b>Why each time has a source.</b> Every number in MySociety opens where it came from. These times start as map estimates. Owners see “' + esc(t('near.unchecked')) + '” until the secretary walks or confirms them, and their name goes on the record.', '', 'info') + '</section>' +
        '</div></div>';
    }
  };
})();
