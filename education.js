// Education as a production line: one workpiece is shaped a little more at every step.
{
  const cv = $('#line'), steps = $$('#steps button'), N = 5; let i = STILL ? 3 : 0, pos = i, wait = 0, hold = 0, sparks = [];
  const pick = (k, user) => { i = k; wait = 0; if (user) hold = 9; steps.forEach((b, n) => { b.setAttribute('aria-pressed', n === k); b.classList.toggle('done', n < k); }); };
  steps.forEach((b, k) => b.onclick = () => { pick(k, true); if (STILL) pos = k; }); pick(i);
  // Outline radius: square block, then round blank, then gear teeth growing to full depth
  const rad = (a, p) => { const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * .86, r = mix(sq, 1, ease(clamp(p, 0, 1))), d = ease(clamp((p - 1) / 2, 0, 1)) * .2, u = (a / TAU * 12 % 1 + 1) % 1; return r - d * (u > .5 ? 1 : 0); };
  const piece = (c, x, y, R, p, rot) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); for (let k = 0; k <= 192; k++) { const a = k / 192 * TAU, r = rad(a, p) * R; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
    const h = ease(clamp(p - .7, 0, 1)); if (h > .02) { c.moveTo(R * .2 * h, 0); c.arc(0, 0, R * .2 * h, 0, TAU, true); }
    const g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#e9e5dc'); g.addColorStop(.5, '#b3aea4'); g.addColorStop(1, '#827e77'); c.fillStyle = g; c.fill('evenodd'); c.strokeStyle = C.char; c.lineWidth = 2; c.stroke();
    const o = clamp(p - 2, 0, 1); if (o > 0) { c.globalAlpha = o; c.strokeStyle = C.org; c.lineWidth = R * .13; circ(c, 0, 0, R * .48); c.stroke(); } c.restore();
    const cap = ease(clamp((p - 3.35) / .65, 0, 1)); if (cap > 0) { c.save(); c.translate(x, y - R * 1.02 - (1 - cap) * 46); c.globalAlpha = cap; c.fillStyle = C.char; c.fillRect(-R * .42, -R * .12, R * .84, R * .3); c.beginPath(); c.moveTo(-R * .9, -R * .16); c.lineTo(0, -R * .5); c.lineTo(R * .9, -R * .16); c.lineTo(0, R * .16); c.fill(); c.strokeStyle = C.org; c.lineWidth = 2.5; line(c, 0, -R * .16, R * .62, -R * .03, R * .62, R * .36); c.stroke(); c.fillStyle = C.org; circ(c, R * .62, R * .4, 4); c.fill(); c.restore(); }
  };
  run(cv, (t, dt) => {
    const [c, w, h] = fit(cv), gap = Math.max(w / N, 215), span = gap * N; if (hold > 0) hold -= dt;
    const d = i - pos, moving = Math.abs(d) > .004; if (moving) pos += STILL ? d : Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(.55, Math.abs(d) * 1.3)); else { pos = i; wait += dt; if (!STILL && hold <= 0 && wait > 2.8) pick((i + 1) % N); }
    const X = k => gap * (k + .5), by = h * .74, R = Math.min(34, h * .125), pan = clamp(X(pos) - w / 2, 0, Math.max(0, span - w)), work = !moving && !STILL ? Math.sin(clamp(wait / 1.7, 0, 1) * Math.PI) : 0;
    c.clearRect(0, 0, w, h); c.save(); c.translate(-pan, 0);
    // belt and rollers
    const sh = pos * gap; c.fillStyle = '#3a3f47'; box(c, 6, by, span - 12, 24, 12); c.fill(); c.strokeStyle = '#777b82'; c.lineWidth = 2; for (let x = ((sh % 26) + 26) % 26 + 14; x < span - 14; x += 26) { line(c, x, by + 2, x, by + 6); c.stroke(); }
    for (let x = 32; x < span - 14; x += 43) { c.fillStyle = '#a7a298'; circ(c, x, by + 14, 7); c.fill(); c.strokeStyle = C.char; const a = sh / 7; line(c, x - Math.cos(a) * 5, by + 14 - Math.sin(a) * 5, x + Math.cos(a) * 5, by + 14 + Math.sin(a) * 5); c.stroke(); }
    c.fillStyle = C.mid; for (let k = 0; k < N; k++) for (const s of [-1, 1]) c.fillRect(X(k) + s * gap * .4 - 4, by + 24, 8, h);
    // stations
    ['2019', '2020–21', '2023', '2026', '2027'].forEach((y, k) => {
      const x = X(k), W = Math.min(gap * .39, 84), top = 40, on = k === i && !moving, soon = k === 4; c.lineWidth = 8; c.strokeStyle = on ? C.org : '#a7a298'; c.setLineDash(soon && !on ? [12, 8] : []); line(c, x - W, by - 2, x - W, top, x + W, top, x + W, by - 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = on ? '#B23F10' : C.char; box(c, x - 50, top - 24, 100, 40, 6); c.fill(); c.font = "700 25px 'Saira Condensed',sans-serif"; c.fillStyle = C.cream; c.textAlign = 'center'; c.fillText(y, x, top + 5);
      const reach = by - R * 2 - top - 30, yy = top + 16 + (k === i ? work : 0) * reach; if (k < 4) { c.fillStyle = '#6b6f76'; c.fillRect(x - 5, top + 14, 10, yy - top); c.fillStyle = C.char; if (k === 0) box(c, x - 26, yy, 52, 12, 3); else if (k === 1) { c.beginPath(); c.moveTo(x - 9, yy); c.lineTo(x + 9, yy); c.lineTo(x, yy + 20); } else if (k === 2) gear(c, x, yy + 6, 15, 8, t * 8); else box(c, x - 11, yy, 22, 15, 3); c.fill(); }
      if (k === i && work > .85 && k < 4) for (let q = 0; q < 2; q++) sparks.push({ x, y: by - R * 2, vx: (Math.random() - .5) * 190, vy: -70 - Math.random() * 90, l: 0, m: k === 3 });
    });
    piece(c, X(pos), by - R - 1, R, pos, pos > 1 ? (pos - 1) * 2.1 : 0);
    sparks = sparks.filter(s => (s.l += dt) < .6); for (const s of sparks) { s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; c.fillStyle = `rgba(217,84,30,${1 - s.l / .6})`; circ(c, s.x, s.y, s.m ? 3.4 : 2.2); c.fill(); } c.restore();
  });
}
