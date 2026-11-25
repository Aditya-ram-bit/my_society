/* Wake: a faint field of monospace glyphs. The pointer leaves a trail that fades back to rest:
   fast moves leave a thin, quick trail, slow moves a fuller one that lingers.
   Mounted on any element with [data-wake] after each render (sign-in and the owner home band).
   Desktop with a mouse only; with reduced motion it shows the still field. Glyph colour is the host's CSS `color`.
   Based on the WakeGlyph component (background-ascii-wake), rewritten without React. */
window.MS = window.MS || {};
(function () {
  const RAMP = ' .:-=+*#%@';
  const live = new Set();
  const pointer = { x: 0, y: 0, moved: false };
  let raf = 0, last = 0;

  const fine = () => matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function make(host) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const cell = +host.dataset.cell || 12;
    const alpha = host.dataset.alpha != null ? +host.dataset.alpha : 0.5;
    const font = (getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim()) || 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
    const w = { host, cv, ctx, cell, alpha, cols: 0, rows: 0, W: 0, H: 0, heat: null, rate: null, amb: null, prev: null };

    w.resize = () => {
      const rc = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      w.W = rc.width; w.H = rc.height;
      cv.width = Math.max(1, Math.round(w.W * dpr)); cv.height = Math.max(1, Math.round(w.H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = (cell * 0.85) + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      w.cols = Math.max(1, Math.ceil(w.W / cell)); w.rows = Math.max(1, Math.ceil(w.H / cell));
      const n = w.cols * w.rows;
      w.heat = new Float32Array(n); w.rate = new Float32Array(n).fill(1.4); w.amb = new Float32Array(n);
      let seed = (0xa53f9c1 ^ (w.cols * 71 + w.rows)) % 2147483647 || 7;
      const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) if (rnd() < 0.035) w.amb[i] = 0.08 + rnd() * 0.14;
      w.draw();
    };
    w.draw = () => {
      ctx.clearRect(0, 0, w.W, w.H);
      ctx.fillStyle = getComputedStyle(host).color;
      for (let gy = 0; gy < w.rows; gy++) for (let gx = 0; gx < w.cols; gx++) {
        const i = gy * w.cols + gx, lum = Math.max(w.amb[i], w.heat[i]);
        if (lum <= 0.03) continue;
        const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(lum * (RAMP.length - 1)))];
        if (ch === ' ') continue;
        ctx.globalAlpha = Math.min(1, 0.15 + lum * 0.85) * w.alpha;
        ctx.fillText(ch, gx * cell + cell / 2, gy * cell + cell / 2);
      }
      ctx.globalAlpha = 1;
    };
    w.stamp = (px, py, rad, dec) => {
      const cx = px / cell, cy = py / cell, R = Math.max(0.6, rad);
      for (let gy = Math.max(0, Math.floor(cy - R)); gy <= Math.min(w.rows - 1, Math.ceil(cy + R)); gy++)
        for (let gx = Math.max(0, Math.floor(cx - R)); gx <= Math.min(w.cols - 1, Math.ceil(cx + R)); gx++) {
          const d = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy); if (d > R) continue;
          const f = 1 - d / R, i = gy * w.cols + gx;
          if (f > w.heat[i]) { w.heat[i] = f; w.rate[i] = dec; }
        }
    };
    w.move = (now) => {
      const rc = cv.getBoundingClientRect(), x = pointer.x - rc.left, y = pointer.y - rc.top;
      if (x < 0 || y < 0 || x > rc.width || y > rc.height) { w.prev = null; return; }
      if (w.prev) {
        const dx = x - w.prev.x, dy = y - w.prev.y, dist = Math.hypot(dx, dy), speed = dist / Math.max(1, now - w.prev.t);
        const rad = Math.max(0.6, Math.min(2.6, 2.4 / (1 + speed * 1.6))), dec = Math.max(0.8, Math.min(4.5, 1 + speed * 3.2));
        const steps = Math.max(1, Math.ceil(dist / (cell * 0.5)));
        for (let s = 1; s <= steps; s++) w.stamp(w.prev.x + dx * s / steps, w.prev.y + dy * s / steps, rad, dec);
      } else w.stamp(x, y, 1.4, 1.4);
      w.prev = { x, y, t: now };
    };
    w.ro = new ResizeObserver(() => w.resize());
    w.ro.observe(cv);
    w.resize();
    return w;
  }

  function loop(now) {
    const dt = last ? Math.min(64, now - last) / 1000 : 1 / 60; last = now;
    live.forEach(w => {
      if (!w.host.isConnected) { w.ro.disconnect(); live.delete(w); return; }   // its screen was replaced
      if (pointer.moved) w.move(now);
      for (let i = 0; i < w.heat.length; i++) if (w.heat[i] > 0) { w.heat[i] -= w.rate[i] * dt; if (w.heat[i] < 0) w.heat[i] = 0; }
      w.draw();
    });
    pointer.moved = false;
    raf = live.size ? requestAnimationFrame(loop) : 0;
    if (!raf) last = 0;
  }

  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = true;
  }, { passive: true });

  MS.wake = {
    /* Find [data-wake] hosts under root and start them. Safe to call after every render. */
    mountAll(root) {
      if (!fine()) return;
      (root || document).querySelectorAll('[data-wake]').forEach(host => {
        if (host.dataset.wakeOn) return;
        host.dataset.wakeOn = '1';
        const w = make(host);
        if (still()) return;   // still field only, nothing follows the pointer
        live.add(w);
        if (!raf) raf = requestAnimationFrame(loop);
      });
    }
  };
})();
