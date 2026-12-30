// The laptop on the workstation: five small working apps. All data is simulated.
{
  const apps = [['beds', 'Patients'], ['ecg', 'ECG'], ['echo', 'Echo'], ['xray', 'X-ray'], ['vit', 'Vitals']];
  const beds = [
    { bed: 'Bed 1', why: 'Routine check', hr: 74, rhy: 'n', sp: 98, sys: 118, dia: 76, rr: 15 },
    { bed: 'Bed 2', why: 'Irregular pulse', hr: 112, rhy: 'a', sp: 95, sys: 134, dia: 84, rr: 19 },
    { bed: 'Bed 3', why: 'Resting athlete', hr: 48, rhy: 'n', sp: 99, sys: 112, dia: 68, rr: 12 },
    { bed: 'Bed 4', why: 'Skipped beats', hr: 82, rhy: 'p', sp: 97, sys: 126, dia: 80, rr: 16 }
  ];
  const S = { app: 'beds', bed: 0, hr: 74, rhy: 'n', mm: 25, gain: 10, frz: false, mode: '2d', T: 0, cal: null, cuff: 0 };
  const list = $('#os [role=tablist]');
  list.innerHTML = apps.map(([k, n]) => `<button role="tab" id="t-${k}" aria-controls="p-${k}">${n}</button>`).join('') + '<small>Simulated data. Not for medical use.</small>';
  function show(k) { S.app = k; for (const [a] of apps) { $('#p-' + a).hidden = a !== k; $('#t-' + a).setAttribute('aria-selected', a === k); } }
  apps.forEach(([k]) => $('#t-' + k).onclick = () => show(k));

  // Beat times are generated ahead and trimmed behind, so changing the rate never rewrites the past.
  let R = [0, .8], pvc = [0, 0], k = 0;
  function need(t) {
    while (R[R.length - 1] < t + 2) { const rr = 60 / S.hr, n = ++k, rnd = Math.abs(Math.sin(n * 78.233) * 43758.5) % 1; let d = rr, v = 0; if (S.rhy === 'a') d = rr * (.65 + rnd * .75); if (S.rhy === 'p') { const m = n % 5; if (m === 3) { d = rr * .62; v = 1; } if (m === 4) d = rr * 1.38; } R.push(R[R.length - 1] + d); pvc.push(v); }
    while (R[0] < t - 25) { R.shift(); pvc.shift(); }
  }
  const LEAD = { II: [.15, -.08, 1.1, -.2, .3], I: [.1, -.06, .7, -.1, .22], aVR: [-.12, .05, -.85, .12, -.24], V1: [.06, 0, .25, -.95, -.08], V5: [.1, -.12, 1.4, -.25, .38] };
  function mv(t) {
    const L = LEAD[$('#lead').value]; let y = .015 * Math.sin(t * 1.9);
    for (let i = 0; i < R.length; i++) { const d = t - R[i]; if (d < -.35 || d > .7) continue; const g = (m, s, a) => a * Math.exp(-((d - m) ** 2) / (2 * s * s)); if (pvc[i]) { y += g(0, .042, L[2] * 1.25) + g(.1, .05, -L[2] * .5) + g(.3, .06, -L[4] * 1.5); continue; } if (S.rhy !== 'a') y += g(-.16, .024, L[0]); y += g(-.03, .009, L[1]) + g(0, .011, L[2]) + g(.03, .011, L[3]) + g(.27, .045, L[4]); }
    if (S.rhy === 'a') y += .035 * Math.sin(t * 37) + .03 * Math.sin(t * 51 + 1); return y;
  }
  function phase(t) { let i = R.length - 1; while (i > 0 && R[i] > t) i--; const rr = (R[i + 1] || R[i] + 60 / S.hr) - R[i]; return [t - R[i], rr]; }
  // 0 = relaxed, 1 = fully squeezed
  function squeeze(t) { const [d, rr] = phase(t), s = Math.min(.34, rr * .48); return d < s ? ease(d / s) : 1 - ease(clamp((d - s) / Math.min(.2, rr - s), 0, 1)); }

  function sync() { $('#hr').value = S.hr; $('#rhy').value = S.rhy; }
  function choose(i) { S.bed = i; Object.assign(S, { hr: beds[i].hr, rhy: beds[i].rhy, cal: null, cuff: 0 }); sync(); R = R.filter(r => r <= S.T + .1); pvc.length = R.length; if (!R.length) { R = [S.T]; pvc = [0]; } $('#cuffo').textContent = ''; $('#v3').textContent = '--'; list2(); }
  function list2() { $('#p-beds').innerHTML = '<div style="padding:4px 2px">Pick a sample patient, then open a scan or trace.</div>' + beds.map((b, i) => `<button data-i="${i}" aria-pressed="${i === S.bed}"><b>${b.bed}</b><span>${b.why}</span><span>${b.hr} bpm</span></button>`).join('') + '<div class="row"><button data-go="ecg" style="display:block;width:auto;min-height:40px">Open ECG</button><button data-go="echo" style="display:block;width:auto;min-height:40px">Open echo</button></div>'; }
  $('#p-beds').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) show(b.dataset.go); else choose(+b.dataset.i); };
  choose(0); show('ecg');

  $('#hr').oninput = e => { S.hr = +e.target.value; R = R.filter(r => r <= S.T + .1); pvc.length = R.length; };
  $('#rhy').onchange = e => { S.rhy = e.target.value; R = R.filter(r => r <= S.T + .1); pvc.length = R.length; };
  $('#spd').onclick = e => { S.mm = S.mm === 25 ? 50 : 25; S.cal = null; e.target.textContent = S.mm + ' mm/s'; };
  $('#gn').onclick = e => { S.gain = { 5: 10, 10: 20, 20: 5 }[S.gain]; e.target.textContent = S.gain + ' mm/mV'; };
  $('#frz').onclick = e => { S.frz = !S.frz; S.cal = null; e.target.setAttribute('aria-pressed', S.frz); };
  $$('#emode button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; $$('#emode button').forEach(q => q.setAttribute('aria-pressed', q === b)); });
  $('#cuff').onclick = () => { if (!S.cuff) S.cuff = .001; };
  // Caliper: drag on a frozen trace. offsetX already accounts for the screen's tilt.
  const ec = $('#ecg'); let down = false;
  ec.onpointerdown = e => { ec.setPointerCapture(e.pointerId); if (!S.frz) $('#frz').click(); S.cal = [e.offsetX, e.offsetX]; down = true; };
  ec.onpointermove = e => { if (down && S.cal) S.cal[1] = e.offsetX; }; ec.onpointerup = ec.onpointercancel = () => down = false;

  const MM = 5; let froze = 0;
  function ecg(t) {
    if (S.frz) { if (!froze) froze = t; t = froze; } else froze = 0;
    const [c, w, h] = fit(ec); if (w < 10) return; c.fillStyle = '#fbeee6'; c.fillRect(0, 0, w, h);
    for (let i = 0, x = 0; x <= w; x += MM, i++) { c.fillStyle = i % 5 ? 'rgba(217,84,30,.13)' : 'rgba(217,84,30,.38)'; c.fillRect(x, 0, 1, h); } for (let i = 0, y = 0; y <= h; y += MM, i++) { c.fillStyle = i % 5 ? 'rgba(217,84,30,.13)' : 'rgba(217,84,30,.38)'; c.fillRect(0, y, w, 1); }
    const pps = S.mm * MM, head = (t * pps) % w, m = h * .6; c.strokeStyle = '#17191d'; c.lineWidth = 1.8; c.lineJoin = 'round'; c.beginPath(); let pen = false;
    for (let x = 0; x < w; x++) { const back = (head - x + w) % w; if (back > w - 16) { pen = false; continue; } const y = m - mv(t - back / pps) * S.gain * MM; pen ? c.lineTo(x, y) : c.moveTo(x, y); pen = true; } c.stroke();
    if (!S.frz) { c.fillStyle = C.org; circ(c, head, m - mv(t) * S.gain * MM, 4); c.fill(); }
    let o = `Lead ${$('#lead').value}, ${S.rhy === 'a' ? 'irregular, about ' : ''}${S.hr} bpm. Drag on the trace to measure.`;
    if (S.cal) { const [a, b] = S.cal; c.fillStyle = 'rgba(35,38,43,.14)'; c.fillRect(Math.min(a, b), 0, Math.abs(b - a), h); c.fillStyle = '#23262B'; c.fillRect(a, 0, 2, h); c.fillRect(b, 0, 2, h); const ms = Math.round(Math.abs(b - a) / pps * 1000); if (ms > 20) o = `${ms} ms, which is ${Math.round(60000 / ms)} bpm beat to beat`; }
    $('#ecgo').textContent = o;
  }

  // Echo
  const noise = document.createElement('canvas'); noise.width = noise.height = 300; { const c = noise.getContext('2d'), d = c.createImageData(300, 300); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() ** 2 * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 150; } c.putImageData(d, 0, 0); }
  function heart(c, s, colour, t) {
    // unit space: apex at the top, x -1..1, y 0..2; the left heart is on the viewer's right
    const E = (x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, TAU); };
    c.fillStyle = '#6d6d6d'; E(.05, .95, .68, .8); c.fill(); c.fillStyle = '#8c8c8c'; E(.05, .9, .6, .7); c.fill();
    const lv = .27 - .1 * s, rv = .17 - .06 * s, la = .22 + .05 * s, ra = .2 + .04 * s;
    c.fillStyle = '#0b0b0b'; E(.3, .74 + s * .03, lv, .42 - .08 * s, .1); c.fill(); E(-.28, .82 + s * .03, rv, .33 - .06 * s, -.18); c.fill(); E(.27, 1.42, la, .2); c.fill(); E(-.26, 1.42, ra, .19); c.fill();
    c.fillStyle = '#0b0b0b'; const op = 1 - clamp(s * 4, 0, 1); c.fillRect(.14, 1.08, .27, .2); c.fillRect(-.38, 1.06, .24, .22);
    if (colour) { const y = op > .5 ? 1 : 0; for (let i = 0; i < 26; i++) { const p = (t * 1.7 + i / 26) % 1, a = i * 2.4; if (y) { c.fillStyle = `rgba(225,${50 + i * 5},30,${.5 * op})`; E(.28 + Math.sin(a) * .1, 1.36 - p * .62, .06, .07); c.fill(); E(-.27 + Math.sin(a) * .08, 1.34 - p * .5, .05, .06); c.fill(); } else { c.fillStyle = 'rgba(50,110,235,.4)'; E(.13 + Math.sin(a) * .05, .6 + p * .48, .05, .07); c.fill(); } } }
    c.strokeStyle = '#eee'; c.lineWidth = .022; c.lineCap = 'round'; const a = op * 1.15; for (const [x, w] of [[.275, .15], [-.26, .13]]) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * w, 1.18); c.lineTo(x + d * w - d * Math.cos(a) * w * .97, 1.18 - Math.sin(a) * w); c.stroke(); }
    c.strokeStyle = 'rgba(245,245,245,.8)'; c.lineWidth = .03; c.beginPath(); c.arc(.05, .95, .72, .5, 2.7); c.stroke();
  }
  function echo(t) {
    const cv = $('#echo'), [c, w, h] = fit(cv, 1.5); if (w < 10) return; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const mm = S.mode === 'mm', Hs = mm ? h * .56 : h, s = squeeze(t), g = $('#eg').value / 100, z = 100 / $('#ed').value, U = Hs / 1.95 * z, cx = mm ? w * .3 : w / 2;
    c.save(); c.beginPath(); c.moveTo(cx, 4); c.arc(cx, 4, Hs * .97, Math.PI / 2 - .68, Math.PI / 2 + .68); c.closePath(); c.clip(); c.fillStyle = '#161616'; c.fillRect(0, 0, w, h);
    c.save(); c.translate(cx, 4); c.scale(U, U); heart(c, s, S.mode === 'col', t); c.restore();
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = .62; const j = (Math.floor(t * 18) * 53) % 90; for (let x = cx - Hs; x < cx + Hs; x += 300) for (let y = -j; y < Hs; y += 300) c.drawImage(noise, x - j, y); c.globalCompositeOperation = g > 1 ? 'color-dodge' : 'multiply'; c.globalAlpha = 1; const q = Math.round((g > 1 ? (g - 1) * .8 : g) * 255); c.fillStyle = `rgb(${q},${q},${q})`; c.fillRect(0, 0, w, h); c.restore();
    if (!mm) { const L = (n, x, y) => txt(c, n, cx + x * U, y * U + 4, '#ffcfb5', 14, 'center'); L('LV', .3, .72); L('RV', -.29, .84); L('LA', .27, 1.46); L('RA', -.27, 1.46); if (S.mode === 'col') { txt(c, 'Red: toward the probe', 8, h - 26, '#ff9a7a', 13); txt(c, 'Blue: away', 8, h - 9, '#9cc0ff', 13); } }
    else { c.strokeStyle = C.org; c.lineWidth = 1.5; c.setLineDash([4, 4]); const tx = .5; line(c, cx, 4, cx + Math.sin(-tx) * -Hs * .55, 4 + Math.cos(tx) * Hs * .95); c.stroke(); c.setLineDash([]); const y0 = Hs + 14, H = h - y0 - 6; const V = (f, col) => { c.fillStyle = col; for (let x = 0; x < w; x += 2) { const [a, b] = f(squeeze(t - (w - x) / 110)); c.fillRect(x, y0 + a * H, 2, (b - a) * H); } }; c.fillStyle = '#0c0c0c'; c.fillRect(0, y0, w, H); V(q => [.16 + q * .08, .27 + q * .1], '#8d8d8d'); V(q => [.74 - q * .16, .88 - q * .14], '#a8a8a8'); V(q => [.93, .97], '#eee'); txt(c, 'Septum', 8, y0 + H * .13, '#ffcfb5', 13); txt(c, 'Back wall', 8, y0 + H * .7, '#ffcfb5', 13); }
    $('#echoo').textContent = s > .5 ? 'Squeezing' : 'Filling';
  }

  // X-ray, drawn once
  const xr = $('#xr'); {
    const c = xr.getContext('2d'), W = 520, H = 560; c.fillStyle = '#050505'; c.fillRect(0, 0, W, H); const B = (f, col, blur) => { c.save(); c.filter = `blur(${blur}px)`; c.fillStyle = c.strokeStyle = col; c.beginPath(); f(); c.restore(); };
    B(() => { c.moveTo(200, 0); c.lineTo(320, 0); c.quadraticCurveTo(330, 60, 440, 82); c.quadraticCurveTo(505, 110, 508, 300); c.lineTo(490, 560); c.lineTo(30, 560); c.lineTo(12, 300); c.quadraticCurveTo(15, 110, 80, 82); c.quadraticCurveTo(190, 60, 200, 0); c.fill(); }, '#8c8c8c', 8);
    for (const s of [-1, 1]) B(() => { const X = x => 260 + s * x; c.moveTo(X(34), 120); c.bezierCurveTo(X(60), 58, X(130), 80, X(160), 190); c.bezierCurveTo(X(190), 300, X(196), 380, X(190), 440); c.quadraticCurveTo(X(120), s < 0 ? 372 : 392, X(36), 424); c.closePath(); c.fill(); }, '#1d1d1d', 7);
    B(() => { c.moveTo(236, 150); c.quadraticCurveTo(300, 170, 312, 250); c.quadraticCurveTo(385, 330, 372, 412); c.lineTo(226, 424); c.quadraticCurveTo(208, 300, 236, 150); c.fill(); }, '#a9a9a9', 9);
    for (let i = 0; i < 15; i++) B(() => { c.rect(243, 6 + i * 37, 34, 29); c.fill(); }, 'rgba(225,225,225,.28)', 2);
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) B(() => { const y = 92 + i * 38, r = 105 + Math.min(i, 5) * 17; c.lineWidth = 11; c.moveTo(260 + s * 24, y); c.bezierCurveTo(260 + s * r, y - 36, 260 + s * (r + 72), y + 24, 260 + s * (r + 28), y + 78); c.stroke(); }, 'rgba(225,225,225,.17)', 1.5); B(() => { c.lineWidth = 15; c.moveTo(260 + s * 30, 104); c.bezierCurveTo(260 + s * 90, 72, 260 + s * 140, 92, 260 + s * 208, 62); c.stroke(); }, 'rgba(235,235,235,.42)', 2); for (let i = 0; i < 9; i++) B(() => { c.lineWidth = 3; c.moveTo(260 + s * 46, 250); c.quadraticCurveTo(260 + s * 90, 225 + i * 14, 260 + s * (105 + i % 3 * 22), 150 + i * 28); c.stroke(); }, 'rgba(200,200,200,.17)', 2); }
    c.globalAlpha = .1; for (let y = 0; y < H; y += 300) for (let x = 0; x < W; x += 300) c.drawImage(noise, x, y); c.globalAlpha = 1; txt(c, 'R', 26, 46, '#fff', 28);
  }
  const xf = () => { xr.style.filter = `brightness(${$('#xb').value}%) contrast(${$('#xc').value}%) invert(${$('#xi').getAttribute('aria-pressed') === 'true' ? 1 : 0})`; xr.style.transform = `scale(${$('#xz').value / 100})`; };
  ['xb', 'xc', 'xz'].forEach(i => $('#' + i).oninput = xf); $('#xi').onclick = e => { e.target.setAttribute('aria-pressed', e.target.getAttribute('aria-pressed') !== 'true'); xf(); }; xf();
  $('#xwrap').onpointermove = e => { const b = e.currentTarget; xr.style.transformOrigin = `${e.offsetX / b.clientWidth * 100}% ${e.offsetY / b.clientHeight * 100}%`; };

  function vitals(t, dt) {
    const b = beds[S.bed], cv = $('#ple'), [c, w, h] = fit(cv); $('#v1').textContent = S.hr; $('#v2').textContent = b.sp; $('#v4').textContent = b.rr;
    if (S.cuff) { S.cuff += dt; if (S.cuff < 2) { $('#cuffo').textContent = `Inflating, ${Math.round(S.cuff / 2 * 170)} mmHg`; } else if (S.cuff < 5.5) $('#cuffo').textContent = `Releasing, ${Math.round(170 - (S.cuff - 2) / 3.5 * 110)} mmHg`; else { S.cuff = 0; $('#v3').textContent = `${b.sys}/${b.dia}`; $('#cuffo').textContent = 'Reading saved'; } }
    c.fillStyle = '#0d0f12'; c.fillRect(0, 0, w, h); c.strokeStyle = C.org; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x < w; x += 2) { const [d, rr] = phase(t - (w - x) / 120), p = d / rr, y = Math.exp(-((p - .28) ** 2) / .012) + .42 * Math.exp(-((p - .56) ** 2) / .014); c.lineTo(x, h * .86 - y * h * .66); } c.stroke(); txt(c, 'Pulse', 10, 20, '#d5d1c8', 14);
  }
  run($('#ws'), (t, dt) => { if (!STILL || S.app !== 'ecg') S.T += dt; else if (!S.T) S.T = 8; need(S.T); if (S.app === 'ecg') ecg(S.T); if (S.app === 'echo') echo(S.T); if (S.app === 'vit') vitals(S.T, dt); });
}
