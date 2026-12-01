/* Photos. The society's own pictures (cover and gallery), site photos on proposals, a photo on a notice,
   and the real scan of a bill. Photos that ship with the demo live under img/ and are referenced in seed.js.
   Photos uploaded in the app are resized on the device and kept in this browser (IndexedDB).
   A photo reference looks like { src: 'img/cover.jpg' } or { id: 'm-xyz' }, plus alt text and an optional caption. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, esc = U.esc;
  const M = MS.media = { urls: new Map(), meta: new Map(), persistent: false };
  MS.drafts = { notice: null, bill: null, proposal: [] };   // photos picked in a form before it is sent
  const DBN = 'mysociety-media', ST = 'photos';
  let db = null;

  /* KNOBS: longest side and JPEG quality for uploads */
  const MAX_SIDE = 1600, QUALITY = 0.82;

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  M.init = async () => {
    try {
      db = await new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const all = await req(db.transaction(ST).objectStore(ST).getAll());
      all.forEach(x => { M.urls.set(x.id, URL.createObjectURL(x.blob)); M.meta.set(x.id, { w: x.w, h: x.h, color: x.color }); });
      M.persistent = true;
    } catch (e) { db = null; M.persistent = false; }
  };

  /* Resize on the device, keep the average colour as a placeholder while it loads */
  M.put = async (file) => {
    if (!file || !/^image\//.test(file.type)) throw new Error('Choose a photo: JPEG, PNG or WebP.');
    if (file.size > 25e6) throw new Error('That photo is larger than 25 MB.');
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const one = document.createElement('canvas'); one.width = one.height = 1;
    const ox = one.getContext('2d'); ox.drawImage(c, 0, 0, 1, 1);
    const d = ox.getImageData(0, 0, 1, 1).data, color = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
    const id = 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (db) { try { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put({ id, blob, w, h, color }); await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { /* storage full: keep for this visit only */ } }
    M.urls.set(id, URL.createObjectURL(blob)); M.meta.set(id, { w, h, color });
    return { id, w, h, color, kb: Math.round(blob.size / 1024) };
  };
  M.remove = (id) => {
    const u = M.urls.get(id); if (u) URL.revokeObjectURL(u);
    M.urls.delete(id); M.meta.delete(id);
    if (db) { try { db.transaction(ST, 'readwrite').objectStore(ST).delete(id); } catch (e) { /* ignore */ } }
  };
  M.clearAll = () => { M.urls.forEach(u => URL.revokeObjectURL(u)); M.urls.clear(); M.meta.clear(); if (db) { try { db.transaction(ST, 'readwrite').objectStore(ST).clear(); } catch (e) { /* ignore */ } } };
  /* Shipped photos count only once their file is listed in img/manifest.js */
  const staticInfo = ref => { const k = (ref.src || '').replace(/^img\//, '').replace(/\.jpg$/, ''); return (MS.STATIC_IMG || {})[k] || null; };
  M.src = ref => !ref ? '' : ref.id ? (M.urls.get(ref.id) || '') : (staticInfo(ref) ? ref.src : '');
  M.dims = ref => !ref ? null : ref.id ? (M.meta.get(ref.id) || null) : staticInfo(ref);
  M.has = ref => !!M.src(ref);
  const color = ref => (ref && (ref.color || (M.dims(ref) || {}).color)) || 'var(--plum-700)';
  /* Credit line for stock photos, as Unsplash asks */
  U.credit = (ref, cls) => ref && ref.credit ? '<p class="credit ' + (cls || '') + '">Photo by <a href="' + esc(ref.credit.url) + '?utm_source=mysociety_demo&utm_medium=referral">' + esc(ref.credit.name) + '</a> on <a href="https://unsplash.com/?utm_source=mysociety_demo&utm_medium=referral">Unsplash</a></p>' : '';

  /* <figure> with a colour placeholder that fades to the photo once it has loaded */
  U.photo = (ref, o) => {
    o = o || {};
    const src = M.src(ref);
    if (!src) return o.fallback || '';
    return '<figure class="ph ' + (o.cls || '') + '" style="' + (o.ratio ? 'aspect-ratio:' + o.ratio + ';' : '') + '--ph:' + color(ref) + '"' + (o.act ? ' data-act="' + o.act + '" data-src="' + esc(src) + '" data-alt="' + esc(ref.alt || '') + '" data-cap="' + esc(ref.caption || '') + '" data-cn="' + esc(ref.credit ? ref.credit.name : '') + '" data-cu="' + esc(ref.credit ? ref.credit.url : '') + '" role="button" tabindex="0" aria-label="Open photo: ' + esc(ref.alt || 'photo') + '"' : '') + '>' +
      '<img src="' + esc(src) + '" alt="' + esc(ref.alt || '') + '" loading="' + (o.eager ? 'eager' : 'lazy') + '" decoding="async">' +
      (o.caption && ref.caption ? '<figcaption>' + esc(ref.caption) + '</figcaption>' : '') + '</figure>';
  };
  document.addEventListener('load', e => { const t = e.target; if (t.tagName === 'IMG' && t.parentNode && t.parentNode.classList.contains('ph')) t.parentNode.classList.add('in'); }, true);
  document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.parentNode && t.parentNode.classList.contains('ph')) t.parentNode.classList.add('err'); }, true);
  M.reveal = root => root.querySelectorAll('.ph img').forEach(i => { if (i.complete && i.naturalWidth) i.parentNode.classList.add('in'); });

  /* Drawn elevation of the society's own wings, used until the committee adds a photo.
     Each wing becomes a tower; heights and lit windows come from the society id, so every society looks different. */
  U.elevation = (soc, o) => {
    o = o || {};
    let seed = 0; for (const ch of soc.id + soc.name) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; seed = seed || 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const wings = (soc.wings && soc.wings.length ? soc.wings : ['A']).slice(0, 6);
    const W = 820, H = 260, ground = H - 6;
    const tw = Math.min(104, Math.max(70, 520 / wings.length)), gap = Math.max(18, tw * 0.24);
    let x = W - 24 - wings.length * tw - (wings.length - 1) * gap;
    let svg = '';
    wings.forEach((wg, i) => {
      const th = 150 + Math.round(rnd() * 80), y = ground - th;
      svg += '<g><rect x="' + x + '" y="' + y + '" width="' + tw + '" height="' + th + '" fill="#8c9799" stroke="#edafb8" stroke-opacity=".55" stroke-width="1"/>';
      svg += '<rect x="' + (x + tw * 0.32) + '" y="' + (y - 12) + '" width="' + (tw * 0.36) + '" height="12" fill="#6b7779" stroke="#edafb8" stroke-opacity=".4" stroke-width=".8"/>';
      for (let r = y + 12; r < ground - 22; r += 15) {
        for (let cx = x + 9; cx < x + tw - 12; cx += 13) {
          const lit = rnd() < 0.2;
          svg += '<rect x="' + cx.toFixed(1) + '" y="' + r + '" width="6" height="8" rx="1" fill="' + (lit ? '#f7e1d7' : '#f7e1d7') + '" fill-opacity="' + (lit ? 0.9 : 0.1) + '"/>';
        }
      }
      svg += '<rect x="' + (x + tw / 2 - 9) + '" y="' + (ground - 18) + '" width="18" height="18" fill="#4a5759" stroke="#edafb8" stroke-opacity=".5" stroke-width=".8"/>';
      svg += '</g>';
      // a tree or two between towers
      if (i < wings.length - 1 && rnd() < 0.8) { const tx = x + tw + gap / 2, tr = 9 + rnd() * 5; svg += '<line x1="' + tx + '" y1="' + ground + '" x2="' + tx + '" y2="' + (ground - 14) + '" stroke="#edafb8" stroke-opacity=".35"/><circle cx="' + tx + '" cy="' + (ground - 14 - tr) + '" r="' + tr.toFixed(1) + '" fill="#6b7779" stroke="#edafb8" stroke-opacity=".35" stroke-width=".8"/>'; }
      x += tw + gap;
    });
    svg += '<line x1="0" y1="' + ground + '" x2="' + W + '" y2="' + ground + '" stroke="#edafb8" stroke-opacity=".6" stroke-width="1.2"/>';
    return '<svg class="elev ' + (o.cls || '') + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMaxYMax ' + (o.slice ? 'slice' : 'meet') + '" role="img" aria-label="Drawing of ' + esc(soc.name) + ', ' + wings.length + ' wing' + (wings.length > 1 ? 's' : '') + '">' + svg + '</svg>';
  };

  /* Cover: the society's photo if it has one, else its drawn elevation on plum */
  U.cover = (soc, o) => {
    o = o || {};
    const ref = soc.photos && soc.photos.cover;
    if (M.has(ref)) return U.photo(ref, { ratio: o.ratio, cls: 'cover ' + (o.cls || ''), eager: o.eager });
    // No photo yet: the society's name set in the heading face on the sage field, not a drawing
    return '<div class="ph cover named ' + (o.cls || '') + '" style="' + (o.ratio ? 'aspect-ratio:' + o.ratio : '') + '"><span>' + U.esc(soc.name || '') + '</span></div>';
  };
})();
