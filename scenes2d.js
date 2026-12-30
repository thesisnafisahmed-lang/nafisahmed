// Shared helpers, photo veils, moving background, thesis animation, interest animations.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const C = { cream: '#FAF6EE', char: '#23262B', gray: '#E3DFD8', mid: '#A7A298', org: '#D9541E' };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

// One loop for everything; each job runs only while its element is on screen.
const jobs = [];
const seen = new IntersectionObserver(es => es.forEach(e => { jobs.forEach(j => { if (j.el === e.target) j.on = e.isIntersecting; }); }), { rootMargin: '80px' });
function run(el, fn, always) { const j = { el, fn, on: !!always, n: 0 }; jobs.push(j); if (!always) seen.observe(el); return j; }
let last = 0;
function tick(ms) {
  const dt = Math.min(.05, (ms - last) / 1000); last = ms;
  for (const j of jobs) if (j.on) { try { j.fn(ms / 1000, dt, j.n++); } catch (e) { if (!j.bad) console.error(e); j.bad = 1; } }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
// Fit a 2D canvas to its box and return [ctx, width, height] in CSS pixels.
function fit(cv, max = 2) {
  const d = Math.min(devicePixelRatio || 1, max), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * d), H = Math.round(h * d);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return [c, w, h];
}
const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };
const line = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
const box = (c, x, y, w, h, r = 4) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const txt = (c, s, x, y, col = C.char, size = 14, al = 'left') => { c.font = `600 ${size}px Barlow,sans-serif`; c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); };

// Photo veils
$$('.veil').forEach(v => {
  const at = e => { const b = v.getBoundingClientRect(); v.style.setProperty('--x', e.clientX - b.left + 'px'); v.style.setProperty('--y', e.clientY - b.top + 'px'); };
  v.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { at(e); v.classList.add('on'); } });
  v.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { v.classList.remove('on'); } });
  v.addEventListener('click', e => { if (e.pointerType !== 'mouse') { at(e); v.classList.toggle('on'); } });
});
$$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text to copy'; }
  setTimeout(() => b.textContent = 'Copy', 1800);
}));

// Drawn parts reused by the background
function gear(c, x, y, r, n, a) {
  c.beginPath();
  for (let i = 0; i < n * 4; i++) { const t = a + i / (n * 4) * TAU, R = i % 4 < 2 ? r : r * .84; c.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R); }
  c.closePath(); c.moveTo(x + r * .32, y); c.arc(x, y, r * .32, 0, TAU);
}
function spiral(c, x, y, r, a) { c.beginPath(); for (let t = 0; t < TAU * 3.2; t += .15) { const R = r * (.15 + t / (TAU * 3.2) * .85); c.lineTo(x + Math.cos(t + a) * R, y + Math.sin(t + a) * R * .8); } }
function fan(c, x, y, r, a) {
  circ(c, x, y, r); c.stroke(); circ(c, x, y, r * .25); c.stroke();
  for (let i = 0; i < 18; i++) { const t = a + i / 18 * TAU; c.beginPath(); c.moveTo(x + Math.cos(t) * r * .25, y + Math.sin(t) * r * .25); c.quadraticCurveTo(x + Math.cos(t + .1) * r * .7, y + Math.sin(t + .1) * r * .7, x + Math.cos(t + .42) * r * .96, y + Math.sin(t + .42) * r * .96); c.stroke(); }
}
const beat = p => { p = ((p % 1) + 1) % 1; const g = (m, s, a) => a * Math.exp(-((p - m) ** 2) / (2 * s * s)); return g(.2, .025, .14) - g(.345, .009, .14) + g(.365, .011, 1) - g(.39, .011, .26) + g(.6, .045, .28); };

// Page background: the projects themselves, faint, drifting and turning.
{
  const cv = $('#bg'), pics = ['jet', 'cart', 'opener', 'room'].map(n => { const i = new Image(); i.src = `bg-${n}.webp`; return i; });
  const things = [];
  const kinds = [0, 'gear', 1, 'spiral', 'fan', 2, 'gear', 3, 'drops', 1, 'fan', 0, 'spiral', 2];
  kinds.forEach((k, i) => things.push({ k, x: (i * .382 + .06) % 1, y: i / kinds.length, d: .12 + (i % 4) * .07, s: 1 + (i % 3) * .25, w: i * 1.7 }));
  run(cv, (t, dt, n) => {
    if (n % 2 || (STILL && n > 40 && n % 30)) return;
    const [c, w, h] = fit(cv, 1.25), T = STILL ? 0 : t, sy = scrollY, H = h + 460;
    c.clearRect(0, 0, w, h); c.lineWidth = 2; c.strokeStyle = C.char;
    for (const o of things) {
      const y = ((((o.y * H * 1.25 - sy * o.d - T * 7 * o.s) % (H * 1.25)) + H * 1.25) % (H * 1.25)) - 230, x = o.x * w + Math.sin(T * .16 + o.w) * 46, z = clamp(w / 9, 70, 130) * o.s;
      if (y > h + 230) continue;
      c.globalAlpha = .13; c.save(); c.translate(x, y);
      if (typeof o.k === 'number') { const im = pics[o.k]; if (im.naturalWidth) { c.globalAlpha = .15; c.rotate(Math.sin(T * .2 + o.w) * .1); const k = z * 2 / Math.max(im.width, im.height); c.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); } }
      else if (o.k === 'gear') { gear(c, 0, 0, z * .8, 14, T * .25); c.stroke(); gear(c, z * 1.3, z * .5, z * .56, 10, -T * .35 + .16); c.stroke(); }
      else if (o.k === 'spiral') { spiral(c, 0, 0, z * .8, T * .15); c.stroke(); }
      else if (o.k === 'fan') fan(c, 0, 0, z * .85, T * .6);
      else for (let i = 0; i < 12; i++) { const p = (T * .12 + i / 12) % 1; c.fillStyle = C.org; circ(c, p * z * 2.4 - z, (i % 5 - 2) * p * 26, 3 + (i % 3) * 1.6); c.fill(); }
      c.restore();
    }
    // one long heartbeat crossing the page
    c.globalAlpha = .26; c.strokeStyle = C.org; c.beginPath();
    for (let x = 0; x <= w; x += 3) c.lineTo(x, h * .72 - beat(x / 330 - T * .22) * 70); c.stroke(); c.globalAlpha = 1;
  }, true);
}

// Smoke and ember on the coil photo (positions are fractions of the picture)
{
  const cv = $('#coil canvas');
  run(cv, t => {
    const [c, w, h] = fit(cv, 1.5), x0 = w * .687, y0 = h * .528; c.clearRect(0, 0, w, h);
    if (STILL) return;
    const g = c.createRadialGradient(x0, y0, 0, x0, y0, w * .045), a = .55 + .3 * Math.sin(t * 3); g.addColorStop(0, `rgba(255,120,40,${a})`); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(x0 - w * .05, y0 - w * .05, w * .1, w * .1);
    for (let i = 0; i < 26; i++) { const p = (t * .13 + i / 26) % 1, x = x0 + Math.sin(p * 7 + t * .6) * p * w * .05 + p * w * .03, r = w * (.006 + p * .035); c.fillStyle = `rgba(245,243,238,${.2 * (1 - p) * Math.min(1, p * 8)})`; circ(c, x, y0 - p * h * .52, r); c.fill(); }
  });
}

// Thesis: end view of a titanium bar being turned
{
  const cv = $('#mql'), st = { mode: 'mql', cas: 50, rpm: 45, heat: .5, ang: 0, film: 1 };
  const drops = [], chips = [];
  const say = {
    dry: 'Dry: nothing reaches the edge. Heat collects at the tool tip, friction stays high and the chip rubs as it leaves.',
    flood: 'Flood: a stream of coolant carries heat away, but it uses a lot of fluid that has to be pumped, filtered and disposed of.',
    mql: 'Oil mist: small droplets ride the air jet into the gap between chip and tool and leave a thin film that cuts friction where the heat is made.'
  };
  const upd = () => {
    $$('#cool button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === st.mode));
    const v = Math.exp(Math.log(250) * st.cas / 100 + Math.log(35) * (1 - st.cas / 100));
    st.v = v; $('#casl').textContent = `Castor ${st.cas}%, cottonseed ${100 - st.cas}%`;
    $('#mqt').textContent = say[st.mode] + (st.mode === 'mql' ? ` This blend: about ${Math.round(v / 5) * 5} mm²/s at 40 °C` + (v > 150 ? ', thick enough to cling but slow to break into fine drops.' : v < 60 ? ', easy to spray but a thinner film.' : ', between the two.') : '');
  };
  $$('#cool button').forEach(b => b.onclick = () => { st.mode = b.dataset.c; drops.length = 0; upd(); });
  $('#cas').oninput = e => { st.cas = +e.target.value; st.mode = 'mql'; upd(); };
  $('#rpm').oninput = e => st.rpm = +e.target.value; upd();
  run(cv, (t, dt) => {
    const [c, w, h] = fit(cv), small = w < 560, R = Math.min(h * .37, w * .25), cx = w * (small ? .32 : .36), cy = h * .56, tx = cx + R, ty = cy;
    if (STILL) dt = .016;
    const sp = st.rpm / 100; st.ang -= dt * sp * 5; // surface moves down at the tool on the right
    const want = { dry: 1, flood: .3, mql: .42 }[st.mode] * (.6 + sp * .55); st.heat += (want - st.heat) * dt * 1.4;
    const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#3b4048'); bg.addColorStop(1, '#24272c'); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // chuck behind the bar
    c.fillStyle = '#1b1d21'; circ(c, cx, cy, R * 1.22); c.fill(); c.save(); c.translate(cx, cy); c.rotate(st.ang);
    for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.fillStyle = '#4b5058'; box(c, R * .8, -R * .16, R * .42, R * .32, 4); c.fill(); } c.restore();
    // bar
    const g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, '#d9d6d0'); g.addColorStop(.5, '#a09d98'); g.addColorStop(1, '#6d6b69'); c.fillStyle = g; circ(c, cx, cy, R); c.fill();
    c.save(); c.translate(cx, cy); c.rotate(st.ang); c.strokeStyle = 'rgba(40,40,44,.28)'; c.lineWidth = 1.2;
    for (let i = 1; i < 8; i++) { circ(c, 0, 0, R * i / 8); c.stroke(); } c.lineWidth = 3; line(c, R * .35, 0, R * .9, 0); c.stroke(); line(c, -R * .35, 0, -R * .9, 0); c.stroke(); c.restore();
    // tool holder and insert
    c.fillStyle = '#15171a'; c.beginPath(); c.moveTo(tx + R * .22, ty + 3); c.lineTo(w + 5, ty + 3); c.lineTo(w + 5, ty + R * .55); c.lineTo(tx + R * .4, ty + R * .55); c.closePath(); c.fill();
    c.fillStyle = '#c8a24a'; c.beginPath(); c.moveTo(tx - 5, ty); c.lineTo(tx + R * .5, ty - 3); c.lineTo(tx + R * .46, ty + R * .2); c.lineTo(tx + R * .07, ty + R * .2); c.closePath(); c.fill();
    // heat
    const hr = R * (.22 + st.heat * .5), hg = c.createRadialGradient(tx, ty, 0, tx, ty, hr); hg.addColorStop(0, `rgba(255,${Math.round(215 - st.heat * 110)},110,${.35 + st.heat * .6})`); hg.addColorStop(.4, `rgba(232,84,30,${st.heat * .75})`); hg.addColorStop(1, 'rgba(217,84,30,0)'); c.fillStyle = hg; circ(c, tx, ty, hr); c.fill();
    // chip curling over the rake face
    const ph = (t * (.4 + sp)) % 1; c.lineCap = 'round'; c.strokeStyle = st.heat > .75 ? '#f0a06a' : '#cfccc6'; c.lineWidth = R * .05; c.beginPath();
    for (let i = 0; i <= 60; i++) { const k = i / 60, a = Math.PI * .9 + k * 8.2, rr = R * (.04 + k * .17) * (1 - k * .25); const x = tx + R * .07 + k * R * .5 + Math.cos(a) * rr, y = ty - R * .1 - k * R * .2 - Math.sin(a) * rr; i ? c.lineTo(x, y) : c.moveTo(tx, ty); }
    c.stroke(); c.setLineDash([3, 9]); c.lineDashOffset = -ph * 120; c.strokeStyle = 'rgba(35,38,43,.55)'; c.lineWidth = R * .03; c.stroke(); c.setLineDash([]);
    if (Math.random() < dt * (3 + sp * 6)) chips.push({ x: tx + R * .55, y: ty - R * .3, vx: 60 + Math.random() * 90, vy: -90 - Math.random() * 60, a: 0 });
    for (let i = chips.length; i--;) { const q = chips[i]; q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += dt * 9; if (q.y > h + 20) { chips.splice(i, 1); continue; } c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.strokeStyle = '#d8d3c8'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 6, 0, 4); c.stroke(); c.restore(); }
    // nozzle
    const nx = cx + R * 1.55, ny = Math.max(R * .5, cy - R * 1.12), an = Math.atan2(ty - ny, tx - nx), L = Math.hypot(tx - nx, ty - ny);
    if (st.mode !== 'dry') {
      c.save(); c.translate(nx, ny); c.rotate(an); c.fillStyle = '#8a8f97'; c.beginPath(); c.moveTo(-R * .45, -R * .1); c.lineTo(0, -R * .1); c.lineTo(R * .24, -R * .035); c.lineTo(R * .24, R * .035); c.lineTo(0, R * .1); c.lineTo(-R * .45, R * .1); c.fill(); c.restore();
      const m = st.mode === 'mql', size = m ? 1.2 + st.v / 85 : 4.5;
      for (let i = 0; i < (m ? 5 : 9); i++) if (Math.random() < dt * 60) { const s = (Math.random() - .5) * (m ? .3 : .1); drops.push({ x: nx + Math.cos(an) * R * .24, y: ny + Math.sin(an) * R * .24, vx: Math.cos(an + s), vy: Math.sin(an + s), r: size * (.6 + Math.random() * .8), l: 0, o: Math.random() * 100 < st.cas }); }
      for (let i = drops.length; i--;) { const d = drops[i]; d.l += dt; const v = m ? 330 : 420; d.x += d.vx * v * dt; d.y += (d.vy * v + (m ? 0 : d.l * 500)) * dt; if (d.l > (m ? (L - R * .24) / 330 : 1.6) || (!m && Math.hypot(d.x - cx, d.y - cy) < R && Math.random() < .5)) { drops.splice(i, 1); continue; } c.fillStyle = m ? (d.o ? 'rgba(240,140,70,.9)' : 'rgba(250,232,170,.9)') : 'rgba(170,205,220,.6)'; circ(c, d.x, d.y, d.r); c.fill(); }
      if (m) { c.strokeStyle = `rgba(245,190,110,${.55 + .2 * Math.sin(t * 4)})`; c.lineWidth = 1.5 + st.v / 60; line(c, tx - 2, ty - 3, tx + R * .42, ty - 6); c.stroke(); }
    }
    const s = small ? 13 : 15;
    txt(c, 'Ti-6Al-4V bar', cx, cy + R * .5, C.char, s, 'center'); txt(c, 'Cutting insert', Math.min(tx + R * .5, w - 100), ty + R * .38, C.cream, s);
    if (st.mode !== 'dry') txt(c, st.mode === 'mql' ? 'Mist nozzle' : 'Coolant nozzle', small ? nx - R * .1 : nx + R * .35, ny - R * .3 + 6, C.cream, s, small ? 'right' : 'left');
    if (st.mode === 'mql' && !small) { const x = w - 206, y = h - 44; [['rgb(240,140,70)', 'Castor'], ['rgb(250,232,170)', 'Cottonseed']].forEach(([k, n], i) => { c.fillStyle = k; circ(c, x + i * 84, y, 6); c.fill(); txt(c, n, x + 12 + i * 84, y + 5, C.cream, 15); }); }
    const bw = small ? 90 : 150; txt(c, 'Heat at the edge', 18, 28, C.cream, s); c.fillStyle = '#1a1c20'; box(c, 18, 38, bw, 10, 5); c.fill(); c.fillStyle = C.org; box(c, 18, 38, Math.max(12, bw * clamp(st.heat, 0, 1)), 10, 5); c.fill();
  });
}

// Areas of interest
{
  const cart = (c, x, y, s) => { c.fillStyle = C.org; box(c, x, y - 20 * s, 34 * s, 17 * s, 2); c.fill(); c.fillStyle = C.char; box(c, x + 35 * s, y - 14 * s, 13 * s, 11 * s, 2); c.fill(); for (const k of [8, 27, 42]) { circ(c, x + k * s, y - 1, 4 * s); c.fill(); } };
  const D = [
    ['Industrial engineering', 'Share the work evenly so no station keeps the others waiting.', (c, w, h, t) => {
      const p = ease(clamp(Math.sin(t * .8) * .9 + .5, 0, 1)), base = h - 40, bw = w * .15, takt = h * .4; const from = [108, 40, 52], to = [67, 67, 66], k = h / 210;
      c.setLineDash([6, 5]); c.strokeStyle = C.org; c.lineWidth = 2; line(c, w * .08, takt + 12, w * .94, takt + 12); c.stroke(); c.setLineDash([]); txt(c, 'Target pace', w * .92, takt + 4, '#B23F10', 13, 'right');
      from.forEach((f, i) => { const H = mix(f, to[i], p) * k, x = w * (.12 + i * .26); c.fillStyle = H > base - takt - 11 ? C.org : C.char; box(c, x, base - H, bw, H, 4); c.fill(); txt(c, 'Station ' + 'ABC'[i], x + bw / 2, h - 18, C.char, 13, 'center'); });
    }],
    ['Product design', 'From an outline to something that can be built and held.', (c, w, h, t) => {
      const e = ease(clamp(Math.sin(t * .7) * .9 + .5, 0, 1)), a = t * .5, cx = w / 2, cy = h * .56, S = h / 175; const P = (x, y, z) => { const X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a); return [cx + X * S, cy - (y - Z * .35) * S]; };
      const B = (x, y, z, W, H, D2, col) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [P(x + i * W, y - H, z + j * D2), P(x + i * W, y + H, z + j * D2)]); c.strokeStyle = C.char; c.lineWidth = 1.5; const F = q.map((s, i) => { const n = q[(i + 1) % 4]; return [s[0], n[0], n[1], s[1]]; }).sort((m, n) => m[0][1] + m[1][1] - n[0][1] - n[1][1]); F.push(q.map(s => s[1])); F.forEach((f, i) => { c.beginPath(); f.forEach(p => c.lineTo(...p)); c.closePath(); c.globalAlpha = (1 - e) * (i === 4 ? 1 : .85); c.fillStyle = i === 4 ? col : i % 2 ? '#bdb8ae' : '#cfcac0'; c.fill(); c.globalAlpha = 1; c.stroke(); }); };
      B(0, -48 - e * 8, 0, 34, 12, 28, C.gray); B(0, -8, -14, 6, 28, 6, C.char); B(0, 8 + e * 16, 6, 26, 9, 20, C.gray); B(0, 32 + e * 30, 4, 36, 3, 28, C.org);
    }],
    ['Production planning and control', 'Decide what runs when, and re-plan when one job slips.', (c, w, h, t) => {
      const T = (t * .09) % 1, late = ease(clamp((T - .35) * 8, 0, 1)) * .1, rows = [[[.02, .28], [.34, .26, 1], [.66, .2]], [[.1, .22], [.4, .3], [.76, .18]], [[.02, .16], [.24, .3], [.64, .28]]], x0 = 74, W = w - x0 - 16;
      rows.forEach((r, i) => { const y = 34 + i * (h - 60) / 3; txt(c, 'Line ' + (i + 1), 16, y + 20, C.char, 14); r.forEach(([s, l, d], j) => { if (d) l += late; if (i === 0 && j === 2) s += late; const x = x0 + s * W, L = Math.min(l * W, w - 12 - x), f = clamp((T - s) / l, 0, 1); c.fillStyle = '#c6c1b6'; box(c, x, y, L, 30, 4); c.fill(); if (f > .02) { c.save(); box(c, x, y, L, 30, 4); c.clip(); c.fillStyle = d && late ? C.org : C.char; c.fillRect(x, y, L * f, 30); c.restore(); } }); });
      c.fillStyle = C.org; c.fillRect(x0 + T * W, 16, 2.5, h - 36);
    }],
    ['Supply chain management', 'Keep goods moving, with enough stock and not too much.', (c, w, h, t) => {
      const y = h * .74, X = [.14, .5, .86].map(k => k * w); c.fillStyle = C.char; c.fillRect(0, y, w, 4); const n = ['Supplier', 'Factory', 'Shop'];
      X.forEach((x, i) => { c.fillStyle = '#b8b3a8'; if (i === 1) { c.beginPath(); c.moveTo(x - 32, y); c.lineTo(x - 32, y - 50); c.lineTo(x - 11, y - 66); c.lineTo(x - 11, y - 50); c.lineTo(x + 10, y - 66); c.lineTo(x + 10, y - 50); c.lineTo(x + 32, y - 66); c.lineTo(x + 32, y); c.fill(); } else { box(c, x - 27, y - 46, 54, 46, 3); c.fill(); c.fillStyle = C.char; c.fillRect(x - 31, y - 52, 62, 8); } txt(c, n[i], x, h - 18, C.char, 14, 'center'); const st = Math.round(2.5 + 1.5 * Math.sin(t * 1.05 + i * 2)); for (let k = 0; k < st; k++) { c.fillStyle = C.org; c.fillRect(x - 24 + k * 13, y - 88, 10, 10); } });
      for (let i = 0; i < 2; i++) { const p = (t * .22 + i * .5) % 1; cart(c, mix(X[i] + 8, X[i + 1] - 50, ease(p)), y, .8); }
    }],
    ['Process optimization', 'Find the narrow point in the flow, then widen it.', (c, w, h, t) => {
      const o = ease(clamp(Math.sin(t * .6) * 1.2 + .5, 0, 1)), m = h * .48, g = mix(9, 34, o), N = Math.round(mix(12, 34, o));
      c.fillStyle = '#c9c4b9'; c.beginPath(); c.moveTo(0, m - 44); c.lineTo(w * .36, m - 44); c.bezierCurveTo(w * .45, m - 44, w * .43, m - g, w * .5, m - g); c.bezierCurveTo(w * .57, m - g, w * .55, m - 44, w * .64, m - 44); c.lineTo(w, m - 44); c.lineTo(w, m + 44); c.lineTo(w * .64, m + 44); c.bezierCurveTo(w * .55, m + 44, w * .57, m + g, w * .5, m + g); c.bezierCurveTo(w * .43, m + g, w * .45, m + 44, w * .36, m + 44); c.lineTo(0, m + 44); c.fill();
      for (let i = 0; i < 34; i++) { const p = (t * .13 + i / 34) % 1; let x = p * w; const out = x > w * .5; if (out && i >= N) continue; const d = Math.abs(x / w - .5), f = Math.min(1, (g - 5) / 38 + ease(clamp((d - .03) / .13, 0, 1))); c.fillStyle = out ? C.org : C.char; circ(c, x, m + ((i * 7) % 11 / 5 - 1) * 36 * f, 5); c.fill(); }
      txt(c, o > .5 ? 'Flowing' : 'Bottleneck', w / 2, h - 18, C.char, 14, 'center');
    }],
    ['Quality control', 'Tell normal variation from a real problem, early.', (c, w, h, t) => {
      const m = h * .5, L = h * .27; [[m - L, 'Upper limit'], [m + L, 'Lower limit']].forEach(([y, s], i) => { c.setLineDash([6, 5]); c.strokeStyle = C.org; c.lineWidth = 2; line(c, 0, y, w, y); c.stroke(); txt(c, s, 14, i ? y + 19 : y - 8, '#B23F10', 13); }); c.setLineDash([]); c.strokeStyle = C.mid; line(c, 0, m, w, m); c.stroke();
      const o = t * 1.2, s = Math.floor(o), g = 26, pt = []; for (let i = -1; i < w / g + 1; i++) { const k = s + i, bad = k % 13 === 0, r = Math.sin(k * 12.99) * 43758.5; pt.push([(i - (o - s)) * g + 8, bad ? m - L * 1.32 : m + ((r - Math.floor(r)) * 2 - 1) * L * .72, bad]); }
      c.strokeStyle = C.char; c.lineWidth = 2; c.beginPath(); pt.forEach(p => c.lineTo(p[0], p[1])); c.stroke(); pt.forEach(p => { c.fillStyle = p[2] ? C.org : C.char; circ(c, p[0], p[1], p[2] ? 7 : 4); c.fill(); if (p[2]) { c.strokeStyle = C.org; circ(c, p[0], p[1], 11 + Math.sin(t * 6) * 2); c.stroke(); } });
    }]
  ];
  $('#ints').innerHTML = D.map(d => `<article><canvas aria-hidden="true"></canvas><div><h3>${d[0]}</h3><p>${d[1]}</p></div></article>`).join('');
  $$('#ints canvas').forEach((cv, i) => run(cv, (t, dt, n) => { if (STILL && n > 3 && n % 60) return; const [c, w, h] = fit(cv); c.fillStyle = 'rgba(250,246,238,.75)'; c.clearRect(0, 0, w, h); c.fillRect(0, 0, w, h); D[i][2](c, w, h, STILL ? 4 : t + i * 3); }));
}

// Free time
{
  const cv = $('#off'), hill = (c, w, h, y, a, f, o, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, y + Math.sin((x + o) * f) * a + Math.sin((x + o) * f * 2.3) * a * .4); c.lineTo(w, h); c.fill(); };
  run(cv, t => {
    if (STILL) t = 5; const [c, w, h] = fit(cv), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f3d9c2'); g.addColorStop(1, '#f7efe0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ea8a55'; circ(c, w * .76, h * .42, 38); c.fill(); hill(c, w, h, h * .56, 20, .008, t * 10, '#d9c9b6'); hill(c, w, h, h * .68, 15, .012, t * 26, '#b5a897');
    c.fillStyle = C.char; c.fillRect(0, h - 46, w, 46); c.fillStyle = C.cream; for (let x = -((t * 190) % 80); x < w; x += 80) c.fillRect(x, h - 20, 38, 3);
    const px = ((t * 46) % (w + 200)) - 100, py = h * .2 + Math.sin(t * .8) * 5; c.save(); c.translate(px, py); c.fillStyle = C.char; c.beginPath(); c.moveTo(-34, -2); c.lineTo(-42, -17); c.lineTo(-33, -17); c.lineTo(-22, -5); c.lineTo(26, -5); c.quadraticCurveTo(42, 0, 26, 5); c.lineTo(-28, 5); c.fill(); c.beginPath(); c.moveTo(4, 1); c.lineTo(-16, 19); c.lineTo(-7, 19); c.lineTo(16, 1); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; line(c, -50, 0, -150, 0); c.stroke(); c.restore();
    // motorbike and rider
    const x = w * .34, y = h - 50 + Math.sin(t * 11) * .8; c.strokeStyle = '#15171a'; c.lineCap = c.lineJoin = 'round';
    for (const k of [-34, 36]) { c.lineWidth = 7; circ(c, x + k, y, 17); c.stroke(); c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = t * 13 + i * Math.PI / 3; line(c, x + k - Math.cos(a) * 13, y - Math.sin(a) * 13, x + k + Math.cos(a) * 13, y + Math.sin(a) * 13); c.stroke(); } }
    c.lineWidth = 6; line(c, x + 36, y, x + 24, y - 38, x + 15, y - 41); c.stroke(); c.fillStyle = C.org; c.beginPath(); c.moveTo(x - 42, y - 30); c.lineTo(x - 6, y - 26); c.quadraticCurveTo(x + 8, y - 42, x + 24, y - 31); c.lineTo(x + 12, y - 8); c.lineTo(x - 18, y - 6); c.closePath(); c.fill();
    c.strokeStyle = '#3f454e'; c.lineWidth = 11; line(c, x - 14, y - 34, x + 8, y - 22, x + 1, y - 4); c.stroke(); c.lineWidth = 15; line(c, x - 14, y - 38, x - 3, y - 64); c.stroke(); c.lineWidth = 7; line(c, x - 1, y - 62, x + 9, y - 48, x + 19, y - 42); c.stroke(); c.fillStyle = C.cream; circ(c, x + 3, y - 80, 11); c.fill(); c.fillStyle = C.char; box(c, x + 5, y - 85, 10, 8, 3); c.fill();
    // football
    const bx = w * .66, by = h - 58 - Math.abs(Math.sin(t * 2.6)) * 46; c.save(); c.translate(bx, by); c.rotate(t * 5); c.fillStyle = '#fff'; circ(c, 0, 0, 13); c.fill(); c.strokeStyle = C.char; c.lineWidth = 1.6; c.stroke(); c.fillStyle = C.char; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(Math.cos(i / 5 * TAU) * 5, Math.sin(i / 5 * TAU) * 5); c.fill(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; line(c, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 13, Math.sin(a) * 13); c.stroke(); } c.restore();
  });
}
