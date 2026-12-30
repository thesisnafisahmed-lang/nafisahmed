// 3D stages: medical workstation, jet engine, CNC room, bottle opener.
if (window.THREE) {
  const T3 = THREE, col = h => new T3.Color(h).convertSRGBToLinear();
  const mat = (h, r = .6, m = 0, o = {}) => new T3.MeshStandardMaterial({ color: col(h), roughness: r, metalness: m, ...o });
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

  // Models are quantised CAD tessellations: o = origin, s = size, p = positions, n = normals, i = triangles.
  function geo(d) {
    const q = new Int16Array(bytes(d.p)), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 32767 * d.s + d.o[i % 3];
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3));
    if (d.n) g.setAttribute('normal', new T3.BufferAttribute(new Int8Array(bytes(d.n)), 3, true));
    g.setIndex(new T3.BufferAttribute(d.w ? new Uint32Array(bytes(d.i)) : new Uint16Array(bytes(d.i)), 1)); return g;
  }
  async function get(url, note, size) {
    const r = await fetch(url), rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (note) note.textContent = `Loading model, ${Math.min(99, Math.round(n / size * 100))}%`; }
    if (note) note.textContent = 'Drag to turn'; return JSON.parse(await new Blob(parts).text());
  }
  let jetP; const jetData = n => jetP = jetP || get('jet.json', n, 675000);

  // Renderer, lights, and a drag-to-orbit camera around `at`.
  class Stage {
    constructor(el, o) {
      this.el = el; this.cv = el.querySelector('canvas'); this.note = el.querySelector('.load');
      const r = this.r = new T3.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true }); r.outputEncoding = T3.sRGBEncoding; r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      this.s = new T3.Scene(); this.cam = new T3.PerspectiveCamera(o.fov || 32, 1, .01, 60); Object.assign(this, { th: 0, ph: .2, d: 3, at: new T3.Vector3(), auto: 0, lim: [-9, 9], pl: [-.1, 1.3] }, o); this.go = { th: this.th, ph: this.ph, d: this.d, at: this.at.clone() };
      this.s.add(new T3.HemisphereLight(0xffffff, 0x8a7f72, .6)); const k = this.key = new T3.DirectionalLight(0xfff4e6, .85); k.position.set(2.5, 4, 3.5); this.s.add(k, k.target); const f = new T3.DirectionalLight(0xffc9a8, .35); f.position.set(-4, 1, -2); this.s.add(f);
      let p = null; const c = this.cv;
      c.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); this.auto = 0; });
      c.addEventListener('pointermove', e => { if (p && !this.lock) { this.go.th = clamp(this.go.th - (e.clientX - p[0]) * .008, ...this.lim); if (e.pointerType === 'mouse') this.go.ph = clamp(this.go.ph + (e.clientY - p[1]) * .006, ...this.pl); p = [e.clientX, e.clientY]; } this.hover && this.hover(e, !!p); });
      const up = () => p = null; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      run(el, (t, dt) => { this.size(); if (this.auto && !STILL) this.go.th += this.auto * dt; const k2 = STILL ? 1 : 1 - Math.exp(-dt * 6); this.th += (this.go.th - this.th) * k2; this.ph += (this.go.ph - this.ph) * k2; this.d += (this.go.d - this.d) * k2; this.at.lerp(this.go.at, k2); this.place(); this.tick && this.tick(t, dt); this.r.render(this.s, this.cam); this.after && this.after(); });
    }
    size() { const b = this.box || this.el, w = b.clientWidth, h = b.clientHeight; if (w !== this.W || h !== this.H) { this.W = w; this.H = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.resized && this.resized(); } }
    place() { const f = this.keep ? 1 : Math.max(1, (this.wide || 1.25) / this.cam.aspect), d = this.d * f; this.cam.position.set(this.at.x + Math.sin(this.th) * Math.cos(this.ph) * d, this.at.y + Math.sin(this.ph) * d, this.at.z + Math.cos(this.th) * Math.cos(this.ph) * d); this.cam.lookAt(this.at); }
  }
  const lost = (id, img) => { const e = $(id); e.style.background = `var(--gray) url(${img}) center/62% no-repeat`; const n = e.querySelector('.load'); if (n) n.textContent = '3D is not available in this browser'; };
  const attempt = async (id, img, f) => { try { await f(); } catch (e) { console.error(e); lost(id, img); } };
  const near = (el, f) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: '700px' }); o.observe(el); };
  const jetMats = () => ({ fan: mat('#b9b6b0', .35, .55, { side: 2 }), shaft: mat('#8d8a86', .4, .6), text: mat('#23262B', .7), lip: mat('#D9541E', .4, .2), shell: mat('#d8d3c9', .45, .3, { side: 2 }) });
  // Engine axis runs along z through this point; the fan faces +z.
  const AX = [.27846, .10539];
  function buildJet(j, mats) {
    const g = {}, root = new T3.Group(); for (const [n, m] of j.inst) { const me = new T3.Mesh(geo(j.parts[n]), mats[n]); me.applyMatrix4(new T3.Matrix4().fromArray(m)); me.position.x -= AX[0]; me.position.y -= AX[1]; me.position.z += .4; const p = new T3.Group(); p.add(me); root.add(p); g[n] = p; } return [root, g];
  }

  // Medical workstation
  attempt('#ws', 'bg-cart.webp', async () => {
    const el = $('#ws'), os = $('#os'), open = $('#open'), lbl = $('#lbl'), sitB = $('#sit');
    const HOME = { th: .42, ph: .17, d: 3.75, at: new T3.Vector3(0, .84, 0) };
    const st = new Stage(el, { fov: 32, ...HOME, at: HOME.at.clone(), lim: [-1.15, 1.15], pl: [.02, .75], wide: 1.05 }); st.go.at = HOME.at.clone();
    const { s, r } = st; r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap; const K = st.key; K.castShadow = true; K.shadow.mapSize.set(1024, 1024); Object.assign(K.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 12 }); K.shadow.bias = -.0008; K.shadow.normalBias = .02; s.background = col('#ddd6ca'); K.intensity = .72; s.children[0].intensity = .56;
    const M = { white: mat('#efece5', .45), dark: mat('#2c3036', .5), mid: mat('#9b9891', .5), wood: mat('#b8743c', .55), wall: mat('#e6ddcf', .95), wall2: mat('#c9bfae', .95), floor: mat('#cfc7b9', .7), sheet: mat('#faf6ee', .9), org: mat('#D9541E', .7), steel: mat('#c9c7c2', .3, .7), rub: mat('#1a1c1f', .8), glass: new T3.MeshBasicMaterial({ color: 0xfdf6e8 }) };
    const put = (g, geom, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new T3.Mesh(geom, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    const B = (w, h, d) => new T3.BoxGeometry(w, h, d), Cy = (a, b, h, n = 24) => new T3.CylinderGeometry(a, b, h, n);
    const RB = (w, h, d, rad = .03) => { const k = new T3.Shape(), x = w / 2 - rad, y = d / 2 - rad; k.absarc(x, y, rad, 0, Math.PI / 2); k.absarc(-x, y, rad, Math.PI / 2, Math.PI); k.absarc(-x, -y, rad, Math.PI, Math.PI * 1.5); k.absarc(x, -y, rad, Math.PI * 1.5, TAU); const g = new T3.ExtrudeGeometry(k, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); return g; };
    // --- hospital room
    const room = new T3.Group(); s.add(room);
    const fl = put(room, new T3.PlaneGeometry(14, 12), M.floor, 0, 0, 1, -Math.PI / 2); fl.castShadow = false;
    put(room, B(14, 1.05, .1), M.wall2, 0, .52, -2.3); put(room, B(14, 2.6, .08), M.wall, 0, 2.3, -2.3); put(room, B(14, .07, .16), M.org, 0, 1.05, -2.26);
    put(room, B(1.7, 1.2, .06), M.white, -1.55, 1.95, -2.24); put(room, B(1.56, 1.06, .04), M.glass, -1.55, 1.95, -2.21).castShadow = false; for (let i = 0; i < 9; i++) put(room, B(1.56, .035, .05), M.sheet, -1.55, 2.42 - i * .07, -2.17, .5);
    { // bed
      const b = new T3.Group(); b.position.set(1.75, 0, -1.15); room.add(b); put(b, B(1, .12, 2), M.mid, 0, .45, 0); put(b, RB(.95, .16, 1.95, .08), M.sheet, 0, .59, 0); put(b, RB(.97, .09, 1.15, .06), M.org, 0, .68, .4); put(b, RB(.62, .13, .36, .06), M.sheet, 0, .73, -.72); put(b, B(1, .75, .06), M.wood, 0, .74, -1.02); put(b, B(1, .5, .06), M.wood, 0, .6, 1.02); for (const x of [-.42, .42]) for (const z of [-.85, .85]) { put(b, Cy(.03, .03, .4, 10), M.steel, x, .22, z); put(b, Cy(.06, .06, .04, 14), M.rub, x, .06, z, 0, 0, Math.PI / 2); } for (const y of [.8, .92]) put(b, Cy(.014, .014, 1.1, 8), M.steel, -.51, y, -.1, Math.PI / 2);
    }
    { // drip stand and bedside monitor
      put(room, Cy(.014, .014, 1.9, 10), M.steel, .95, .97, -1.75); put(room, Cy(.2, .22, .04, 20), M.dark, .95, .03, -1.75); put(room, Cy(.012, .012, .3, 8), M.steel, .95, 1.9, -1.75, 0, 0, Math.PI / 2); st.bag = put(room, RB(.13, .22, .05, .02), new T3.MeshStandardMaterial({ color: col('#ffe3cf'), transparent: true, opacity: .8 }), .83, 1.74, -1.75);
      put(room, B(.62, .42, .08), M.dark, 1.75, 1.62, -2.2); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 170; st.wall = [cv, new T3.CanvasTexture(cv)]; put(room, new T3.PlaneGeometry(.56, .36), new T3.MeshBasicMaterial({ map: st.wall[1] }), 1.75, 1.62, -2.155);
    }
    { const k = new T3.PlaneGeometry(1.5, 2.1, 90, 1), p = k.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34) * .045); k.computeVertexNormals(); st.cur = put(room, k, mat('#e2b79c', .95, 0, { side: 2 }), 3.05, 1.2, -.4, 0, -1.1); put(room, Cy(.012, .012, 3, 8), M.steel, 2.9, 2.27, -.6, Math.PI / 2, 0, 1.1 * 0); }
    // --- the trolley. Each part: [name, exploded offset, builder]
    const cart = new T3.Group(), parts = []; s.add(cart); const part = (name, dx, dy, dz, f) => { const g = new T3.Group(); f(g); g.traverse(o => o.userData.n = name); cart.add(g); parts.push([g, new T3.Vector3(dx, dy, dz)]); return g; };
    part('Base with battery', 0, 0, 0, g => {
      const b = new T3.CylinderGeometry(.33, .40, .25, 4, 1); b.rotateY(Math.PI / 4); b.scale(1, 1, 1.02); put(g, b, M.white, 0, .29, 0); put(g, RB(.48, .03, .49, .03), M.white, 0, .425, 0); for (let i = 0; i < 6; i++) put(g, B(.012, .15, .012), M.dark, -.13 + i * .024, .29, .268, -.17); put(g, B(.12, .09, .01), M.org, .12, .29, .268, -.17);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(g, RB(.085, .045, .32, .02), M.dark, x * .29, .15, z * .29, 0, Math.atan2(x, z)); const X = x * .39, Z = z * .39; put(g, Cy(.022, .022, .05, 12), M.steel, X, .115, Z); put(g, Cy(.05, .05, .035, 20), M.rub, X, .05, Z, 0, 0, Math.PI / 2); put(g, Cy(.024, .024, .04, 16), M.steel, X, .05, Z, 0, 0, Math.PI / 2); }
    });
    part('Column', 0, .12, -.55, g => { put(g, RB(.2, .06, .17, .02), M.dark, 0, .47, -.13); put(g, RB(.13, .78, .1, .015), M.dark, 0, .86, -.17, -.05); put(g, B(.02, .7, .006), M.mid, 0, .86, -.117, -.05); });
    const dr = []; part('Lower drawers', -.62, .02, .28, g => { put(g, RB(.44, .25, .34, .025), M.white, 0, .71, .03); for (const x of [-.107, .107]) { const q = new T3.Group(); put(q, RB(.195, .2, .3, .01), M.mid, x, .71, .06); put(q, B(.2, .215, .014), M.dark, x, .71, .213); put(q, Cy(.013, .013, .02, 14), M.steel, x, .68, .23, Math.PI / 2); g.add(q); dr.push(q); } });
    part('Main drawer housing', 0, .16, 0, g => { put(g, RB(.54, .15, .42, .03), M.white, 0, 1.03, 0); put(g, B(.34, .1, .012), M.mid, 0, 1.03, .214); put(g, Cy(.013, .013, .02, 14), M.steel, 0, 1.03, .23, Math.PI / 2); });
    const tray = part('Keyboard tray', .1, .02, .6, g => { put(g, RB(.44, .018, .2, .01), M.wood, 0, .925, .2); const k = put(g, RB(.38, .014, .12, .008), M.dark, 0, .942, .21); for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) put(g, B(.023, .006, .019), M.mid, -.16 + j * .029, .951, .173 + i * .025).castShadow = false; });
    part('Cup and tool holder', .5, .14, .05, g => { put(g, B(.07, .02, .05), M.mid, .3, 1.05, .06); const c = new T3.CylinderGeometry(.052, .043, .13, 26, 1, true); put(g, c, mat('#d9d5cc', .5, 0, { side: 2 }), .375, 1.05, .06); put(g, Cy(.043, .043, .006, 26), M.mid, .375, .99, .06); put(g, Cy(.006, .006, .17, 8), M.org, .385, 1.09, .055, .1, 0, -.15); put(g, Cy(.006, .006, .16, 8), M.dark, .363, 1.09, .07, .12, 0, .14); });
    part('Rear basket', 0, .1, -.95, g => { put(g, RB(.34, .1, .11, .02), M.mid, 0, 1.0, -.29); });
    part('Worktop with handles', 0, .4, 0, g => { put(g, RB(.62, .028, .48, .035), M.wood, 0, 1.12, .01); for (const x of [-.19, .19]) put(g, RB(.15, .004, .03, .014), M.dark, x, 1.136, .215); });
    // laptop on top; the screen plane carries the live HTML
    const LW = .375, LH = LW / 1.6, scr = new T3.Object3D(); part('Laptop', 0, .62, 0, g => {
      put(g, RB(.39, .014, .265, .012), M.mid, 0, 1.142, .005); put(g, RB(.35, .003, .115, .004), M.dark, 0, 1.15, -.03); put(g, RB(.11, .003, .068, .004), M.steel, 0, 1.15, .085);
      const h = new T3.Group(); h.position.set(0, 1.15, -.125); h.rotation.x = -.26; put(h, B(.39, LH + .026, .009), M.dark, 0, (LH + .026) / 2, 0); scr.position.set(0, (LH + .026) / 2, .0056); h.add(scr); g.add(h);
    });
    // --- live screen: map the HTML rectangle onto the projected screen corners
    let sit = false, uw = 900, uh = 562, dock = false; const v = new T3.Vector3(), n = new T3.Vector3(), cw = new T3.Vector3();
    const solve = p => { // square-to-quad homography as a CSS matrix3d
      const [a, b, c, d] = p, dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1], q = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / q, h = (dx1 * sy - sx * dy1) / q;
      return [(b[0] - a[0] + g * b[0]) / uw, (b[1] - a[1] + g * b[1]) / uw, 0, g / uw, (d[0] - a[0] + h * d[0]) / uh, (d[1] - a[1] + h * d[1]) / uh, 0, h / uh, 0, 0, 1, 0, a[0], a[1], 0, 1];
    };
    st.resized = () => { const W = st.W, H = st.H; dock = W < 620; uw = Math.round(clamp(Math.min(W * .95, (H - 84) * 1.6), 560, 1000)); uh = Math.round(uw / 1.6); os.style.width = uw + 'px'; os.style.height = uh + 'px'; os.classList.toggle('dock', dock && sit); if (sit) aim(); };
    const aim = () => { cart.updateMatrixWorld(true); scr.getWorldPosition(cw); n.set(0, 0, 1).transformDirection(scr.matrixWorld); const half = Math.tan(st.cam.fov * Math.PI / 360), H = LH / 2 / half * (st.H / uh); st.go.th = Math.atan2(n.x, n.z); st.go.ph = Math.asin(n.y); st.go.d = H; st.go.at.copy(cw); st.go.at.y += 22 / st.H * H * half * 2; };
    const setSit = f => { sit = f; el.classList.toggle('sit', f); os.inert = !f; st.lock = f; st.keep = f; lbl.textContent = ''; sitB.textContent = f ? 'Step back' : 'Use the laptop'; os.classList.toggle('dock', f && dock); if (f) { $('#exw').value = 0; ex = 0; exn = 0; st.d *= Math.max(1, st.wide / st.cam.aspect); aim(); } else { st.d /= Math.max(1, st.wide / st.cam.aspect); Object.assign(st.go, { th: .3, ph: HOME.ph, d: HOME.d }); st.go.at.copy(HOME.at); } };
    let ex = 0, exn = 0; $('#exw').oninput = e => ex = e.target.value / 100; sitB.onclick = open.onclick = () => setSit(!sit); addEventListener('keydown', e => { if (e.key === 'Escape' && sit) setSit(false); });
    const ray = new T3.Raycaster(), pt = new T3.Vector2(); st.hover = (e, drag) => { if (sit || drag || e.pointerType !== 'mouse') { lbl.textContent = ''; return; } pt.set(e.offsetX / st.W * 2 - 1, 1 - e.offsetY / st.H * 2); ray.setFromCamera(pt, st.cam); const h = ray.intersectObject(cart, true)[0]; lbl.textContent = h ? h.object.userData.n : ''; lbl.style.left = Math.min(e.offsetX, st.W - 190) + 'px'; lbl.style.top = e.offsetY + 'px'; }; st.cv.addEventListener('pointerleave', () => lbl.textContent = '');
    st.tick = (t, dt) => {
      exn += (ex - exn) * (STILL ? 1 : 1 - Math.exp(-dt * 7)); for (const [g, o] of parts) g.position.copy(o).multiplyScalar(exn); if (!sit) { st.go.at.y = HOME.at.y + ex * .22; st.go.d = HOME.d + ex * .9; }
      if (!STILL) { const u = ease(clamp(Math.sin(t * .5) * 2 - 1, 0, 1)); dr[0].position.z = u * .16; tray.position.z += (1 - u) * .05; st.bag.rotation.y = Math.sin(t * .7) * .12; st.cur.rotation.y = -1.1 + Math.sin(t * .4) * .03; }
      const [wc, tx] = st.wall, c = wc.getContext('2d'); c.fillStyle = '#14171b'; c.fillRect(0, 0, 256, 170); c.lineWidth = 4; ['#ff8a55', '#f2e4c4'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); for (let x = 0; x < 256; x += 3) c.lineTo(x, 68 + i * 68 - (i ? Math.sin(x / 19 - t * 4) * 14 : beat(x / 110 - t * 1.1) * 44)); c.stroke(); }); tx.needsUpdate = true;
    };
    st.after = () => {
      if (sit && dock) { os.style.visibility = 'visible'; open.style.display = 'none'; return; }
      const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => { v.set(x * LW / 2, y * LH / 2, 0).applyMatrix4(scr.matrixWorld).project(st.cam); return [(v.x + 1) / 2 * st.W, (1 - v.y) / 2 * st.H]; });
      os.style.transform = `matrix3d(${solve(P).map(x => x.toFixed(9)).join()})`; os.style.visibility = 'visible';
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]); Object.assign(open.style, { display: sit ? 'none' : 'block', left: Math.min(...xs) + 'px', top: Math.min(...ys) + 'px', width: Math.max(...xs) - Math.min(...xs) + 'px', height: Math.max(...ys) - Math.min(...ys) + 'px' });
    };
    os.inert = true;
  });

  // Jet engine
  near($('#jet'), () => attempt('#jet', 'bg-jet.webp', async () => {
    const st = new Stage($('#jet'), { fov: 28, d: 2.15, th: .8, ph: .22, auto: .12, pl: [-.9, .9] }), m = jetMats(), [root, g] = buildJet(await jetData(st.note), m); st.s.add(root); st.note.textContent = 'Drag to turn';
    const N = 260, pos = new Float32Array(N * 3), pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(pos, 3)); const air = new T3.Points(pg, new T3.PointsMaterial({ color: col('#D9541E'), size: .012, transparent: true, opacity: .85 })); st.s.add(air);
    let x = 0, xn = 0, sp = .35; const u = [...Array(N)].map((_, i) => [i / N, i * 2.399, .35 + .6 * ((i * .618) % 1)]);
    $('#jx').oninput = e => x = e.target.value / 100; $('#js').oninput = e => sp = e.target.value / 100; $('#ja').onclick = e => { air.visible = !air.visible; e.target.setAttribute('aria-pressed', air.visible); };
    $('#jt').onclick = e => { const on = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', on); for (const k of ['shell', 'text', 'lip']) Object.assign(m[k], { transparent: on, opacity: on ? .22 : 1, depthWrite: !on, needsUpdate: true }); };
    st.tick = (t, dt) => {
      xn += (x - xn) * .12; g.fan.position.z = xn * .42; g.shaft.position.z = -xn * .72; st.go.d = 2.15 + x * 2.1; st.go.at.z = -x * .2; if (STILL) return; g.fan.rotation.z -= dt * sp * 14; g.shaft.rotation.z = g.fan.rotation.z;
      for (let i = 0; i < N; i++) { const q = u[i]; q[0] = (q[0] + dt * (.05 + sp * .75) * (q[0] > .5 ? 1.6 : 1)) % 1; const z = .72 - q[0] * 1.75, r = q[2] * (z > .1 ? .17 + (z - .1) * .16 : .17 - Math.min(.06, (.1 - z) * .1)), a = q[1] - (z < .1 ? (.1 - z) * 5 : 0); pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = z; } pg.attributes.position.needsUpdate = true;
    };
  }));

  // CNC room
  near($('#room'), () => attempt('#room', 'bg-room.webp', async () => {
    // named view: [angle, tilt, distance, target, text]; coordinates are the assembly's own metres
    const V = { 'Whole room': [.78, .52, 12.6, [1.85, 3.7, 5.6], 'The full layout, with clear floor in the middle to move and carry parts.'], 'CNC machine': [.5, .3, 5.6, [3.6, 3.6, 4.5], 'The machine stands against the back wall with its control panel facing the open floor.'], 'Seated desk': [.7, .32, 4.2, [-.5, 3, 6.5], 'A desk and chair on a mat of their own, for programming and paperwork.'], 'Standing table': [.55, .28, 4.6, [-.2, 3.2, 3.9], 'A taller table lets the operator stand, so one posture is not held all day.'], 'Air and safety': [.35, .12, 5.6, [2.7, 4.2, 3.1], 'Ventilation panels sit behind the machine, with a fire extinguisher and air conditioning on the same wall.'] };
    const st = new Stage($('#room'), { fov: 30, th: .78, ph: .52, d: 12.6, at: new T3.Vector3(1.85, 3.7, 5.6), lim: [.02, 1.52], pl: [.05, 1.2] }), j = await get('room.json', st.note, 1063000); st.key.position.set(6, 12, 14); st.key.target.position.set(1.8, 2.5, 5);
    const colr = n => /floor111/.test(n) ? '#b9563a' : /^wall/.test(n) ? '#cfcabf' : /^Floor/.test(n) ? '#faf6ee' : /cnc/.test(n) ? '#efece5' : /Kedara/.test(n) ? '#3c4149' : /table fixed|BARBER/.test(n) ? '#5b6068' : /table/.test(n) ? '#c98a55' : /Toolbox/.test(n) ? '#D9541E' : /fire exting dummy/.test(n) ? '#c4281c' : /DIFF|Pipe|Centre/.test(n) ? '#e9e5dc' : '#d5d1c8';
    const G = {}, by = {}; for (const n in j.parts) G[n] = geo(j.parts[n]); for (const [n, m] of j.inst) if (G[n]) (by[n] = by[n] || []).push(new T3.Matrix4().fromArray(m));
    for (const n in by) { const me = new T3.InstancedMesh(G[n], mat(colr(n), .7, .05, { flatShading: true, side: 2 }), by[n].length); by[n].forEach((m, i) => me.setMatrixAt(i, m)); me.frustumCulled = false; st.s.add(me); }
    $('#rb').innerHTML = Object.keys(V).map(k => `<button class="b">${k}</button>`).join(''); const bs = $$('#rb button'), go = k => { const [th, ph, d, at, s] = V[k]; Object.assign(st.go, { th, ph, d }); st.go.at.set(...at); $('#rt').textContent = s; bs.forEach(b => b.setAttribute('aria-pressed', b.textContent === k)); }; bs.forEach(b => b.onclick = () => go(b.textContent)); go('Whole room');
  }));

  // Bottle opener, sitting over a screw cap at the ring's centre
  near($('#opn'), () => attempt('#opn', 'bg-opener.webp', async () => {
    const st = new Stage($('#opn'), { fov: 28, d: .66, th: .35, ph: .5, at: new T3.Vector3(.015, -.035, 0), pl: [-.2, 1.45] }), j = await get('opener.json', st.note, 88000), op = new T3.Group();
    const m = { metal: mat('#a9a6a1', .35, .65, { side: 2 }), green: mat('#D9541E', .55), grip: mat('#2c3036', .7) }; for (const n in j.parts) op.add(new T3.Mesh(geo(j.parts[n]), m[n])); st.s.add(op);
    const pts = [[0, -.17], [.036, -.17], [.038, -.165], [.038, -.085], [.034, -.06], [.0155, -.034], [.0125, -.022], [.0125, .004]].map(p => new T3.Vector2(...p)); const bt = new T3.Mesh(new T3.LatheGeometry(pts, 48), mat('#8fa39a', .12, .05, { transparent: true, opacity: .55, side: 2 })); st.s.add(bt); const liq = new T3.Mesh(new T3.LatheGeometry([[0, -.166], [.034, -.166], [.034, -.085], [.0, -.084]].map(p => new T3.Vector2(...p)), 40), mat('#c98a55', .3)); st.s.add(liq);
    const cap = new T3.Group(), cm = mat('#faf6ee', .45); cap.add(new T3.Mesh(new T3.CylinderGeometry(.0132, .0132, .015, 40), cm)); for (let i = 0; i < 24; i++) { const q = new T3.Mesh(new T3.BoxGeometry(.0012, .013, .0012), cm); q.position.set(Math.cos(i / 24 * TAU) * .0133, 0, Math.sin(i / 24 * TAU) * .0133); cap.add(q); } st.s.add(cap);
    let a = -1; $('#tw').onclick = () => a = 0;
    st.tick = (t, dt) => { if (a >= 0) { a += dt * (STILL ? 60 : 1); if (a > 6.5) a = -1; } const k = a < 0 ? 0 : a, down = ease(clamp(k / .9, 0, 1)), tw = ease(clamp((k - 1) / 1.8, 0, 1)), off = ease(clamp((k - 2.9) / 1, 0, 1)), back = ease(clamp((k - 5.2) / 1.1, 0, 1)); op.position.y = mix(mix(.035, -.0005, down) + tw * .007 + off * .055, .035, back); op.rotation.y = tw * 1.9 * (1 - back); cap.position.y = mix(.006 + tw * .007 + off * .055, .006, back); cap.rotation.y = tw * 1.9 * (1 - back); };
  }));
} else { $$('.stage .load').forEach(n => n.textContent = '3D could not load. Reload the page to try again.'); }
