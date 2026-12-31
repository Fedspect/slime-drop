// Slime Drop: puts the scene together every frame. WebGL below, faces, glass and text on a 2D layer above.
(function () {
const { CFG, RAINBOW, BOMB } = Slime, { GL, WORLDS, LOOKS, COL, hex } = Pic, { face, pose, logo, INK } = Cast, TAU = Math.PI * 2, CX = (CFG.L + CFG.R) / 2, FONT = '"Dela Gothic One", Impact, sans-serif';
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(Math.min(1, v) * 255))},${a})`, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class View {
  constructor(glc, fx) { this.glc = glc; this.fx = fx; this.c = fx.getContext('2d'); this.q = 1; this.slow = 0; this.calm = false; this.wa = 0; this.wb = 0; this.wipe = 2000; this.mat = 0; this.reset(); this.boot(); glc.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; }); glc.addEventListener('webglcontextrestored', () => this.boot()); }
  boot() { try { this.gl = new GL(this.glc); } catch (e) { this.gl = null; console.warn('Simple graphics:', e.message); } }
  reset() { this.parts = []; this.pops = []; this.calls = []; this.wait = null; this.shake = 0; this.zoom = 0; this.fev = 0; this.shock = [0, 0, 9999, 0]; this.h = new Float32Array(22); this.hv = new Float32Array(22); this.was = new Map(); this.dealt = undefined; this.slide = 0; this.lv = 0; }
  world(i, now) { if (now) { this.wa = this.wb = i; this.wipe = 2000; return; } this.wa = this.wb; if (i === this.wb) return; this.wb = i; this.wipe = 0; }
  size() {
    const d = Math.min(devicePixelRatio || 1, 2) * this.q, W = innerWidth, H = innerHeight, w = Math.round(W * d), h = Math.round(H * d); if (this.w !== w || this.h1 !== h) { this.w = w; this.h1 = h; for (const c of [this.glc, this.fx]) { c.width = w; c.height = h; } }
    const s = this.safe || [0, 0, 0, 0], w0 = W - s[1] - s[3], h0 = H - s[0] - s[2], k = Math.min(w0 / (CFG.W + 10), h0 / CFG.H); this.k = k * d; this.ox = (s[3] + (w0 - CFG.W * k) / 2) * d; this.oy = (s[0] + (h0 - CFG.H * k) / 2) * d; // s: notch and home bar
  }
  pace(dt) { this.slow = this.slow * .97 + (dt > .026 ? 1 : 0) * .03; if (this.slow > .6 && this.q > .5 && this.w / innerWidth > .95) { this.q *= .8; this.slow = 0; } } // drops resolution, not speed, on slower phones
  text(s, x, y, size = 24, col = '#fff') { for (const p of this.pops) if (p.t < .5 && Math.abs(p.x - x) < 90 && Math.abs(p.y - p.t * 46 - y) < 34) y = p.y - p.t * 46 + 36; if (this.calls.some(q => q.t < .8) && y > 250 && y < 415) y = 425; this.pops.push({ s, x, y, size, col, t: 0 }); }
  call(s, col = '#fff', y = 360, sub = '') { const top = !!sub, old = this.calls.find(c => !!c.sub === top); if (!sub) y = 366; else y = 256; if (old && top && old.t < 1.3) { this.wait = { s, col, y, sub, t: 0 }; return; } this.calls = this.calls.filter(c => c !== old); this.calls.push({ s, col, y, sub, t: 0 }); }
  add(p) { if (this.parts.length < 520) this.parts.push({ vx: 0, vy: 0, g: 0, k: 0, life: 9, t: 0, r: 4, a: 1, ...p }); }
  ring(x, y, c, r = 120, a = .8) { this.add({ x, y, c, k: 2, r: 10, grow: r, life: .5, a }); }
  bump(x, y, p) { this.shock = [x, y, 0, p]; if (!this.calm) { this.zoom = Math.max(this.zoom, p * .035); this.shake = Math.max(this.shake, p * 7); } }
  spray(b, n, hot = 1, c = COL[b.type]) { for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * b.n), dx = b.x[k] - b.cx, dy = b.y[k] - b.cy, m = Math.random(); this.add({ x: b.cx + dx * m, y: b.cy + dy * m, vx: dx * 8 * hot * Math.random() + (Math.random() - .5) * 120, vy: dy * 8 * hot * Math.random() - 190 * Math.random(), g: 1150, r: 2.5 + Math.random() ** 2 * 10, c, wet: 1 }); } }
  sparks(x, y, n, c, sp = 260) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, drag: 2.5, k: 3, r: 8 + Math.random() * 13, c, life: .5 + Math.random() * .5 }); } }
  burst(e, power) { for (const b of e.g) { this.spray(b, 11); this.add({ x: b.cx, y: b.cy, c: COL[b.type], k: 1, r: 70, life: .3, a: .3 }); } const c = COL[e.type]; this.sparks(e.x, e.y, 14, [1, 1, .85], 330); this.ring(e.x, e.y, c, 150); this.bump(e.x, e.y, power); }
  splash(s, x, v) { const i = Math.round((x - s.L) / (s.R - s.L) * 21); for (let k = -1; k <= 1; k++) if (this.hv[i + k] !== undefined) this.hv[i + k] += v * (1 - Math.abs(k) * .4); }
  tick(s, dt) {
    for (const b of s.bodies) { // eases what you see towards the physics shape: hides tiny shakes, looks gooier
      if (!b.dx) { b.dx = b.x.slice(); b.dy = b.y.slice(); b.ux = b.cx; b.uy = b.cy; continue; }
      const mx = b.cx - b.ux, my = b.cy - b.uy, f = Math.hypot(mx, my) < .8 ? .3 : 1, ax = b.ux + mx * f, ay = b.uy + my * f;
      for (let i = 0; i < b.n; i++) { const ox = b.dx[i] - b.ux, oy = b.dy[i] - b.uy; b.dx[i] = ax + ox + (b.x[i] - b.cx - ox) * .3; b.dy[i] = ay + oy + (b.y[i] - b.cy - oy) * .3; } b.ux = ax; b.uy = ay;
    }
    const surf = s.surface, deep = s.level + s.surge > 5;
    for (const p of this.parts) { p.t += dt; p.vy += p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.grow) p.r += (p.grow - p.r) * Math.min(1, dt * 9); if (p.wet && !s.toy) { if (p.y > 180) { if (p.x < s.L + p.r) { p.x = s.L + p.r; p.vx *= -.1; p.vy *= .94; } if (p.x > s.R - p.r) { p.x = s.R - p.r; p.vx *= -.1; p.vy *= .94; } } if (p.y > Math.min(surf, s.FLOOR)) { p.life = 0; if (deep) this.splash(s, p.x, p.r * 4); } } else if (p.y > 900) p.life = 0; }
    this.parts = this.parts.filter(p => p.t < p.life); for (const a of [this.pops, this.calls]) for (const p of a) p.t += dt; this.pops = this.pops.filter(p => p.t < 1.05); this.calls = this.calls.filter(p => p.t < (p.sub ? 2.2 : 1.15)); if (this.wait && !this.calls.some(p => p.sub)) { this.calls.push(this.wait); this.wait = null; }
    for (const b of s.bodies) { const u = b.b > surf; if (u && this.was.get(b.id) === false && deep) this.splash(s, b.cx, 110); this.was.set(b.id, u); }
    const H = this.h, V = this.hv; for (let i = 0; i < 22; i++) V[i] = (V[i] + (((H[i - 1] ?? H[i]) + (H[i + 1] ?? H[i]) - 2 * H[i]) * 170 - H[i] * 32) * dt) * .97; for (let i = 0; i < 22; i++) H[i] = clamp(H[i] + V[i] * dt, -16, 16);
    this.shake *= .004 ** dt; this.zoom *= .002 ** dt; this.shock[2] += 620 * dt; this.shock[3] *= .12 ** dt; this.wipe = Math.min(2000, this.wipe + 1100 * dt); if (this.wipe >= 2000) this.wa = this.wb; this.fev += ((s.feverT > 0 ? 1 : 0) - this.fev) * dt * 5;
  }
  scene(s, t, home) { const z = 1 + this.zoom, k = this.k * z, jx = this.shake > .2 ? (Math.random() - .5) * this.shake * k : 0, jy = this.shake > .2 ? (Math.random() - .5) * this.shake * k : 0; return { w: this.w, h: this.h1, k, ox: this.ox - (z - 1) * CX * this.k + jx, oy: this.oy - (z - 1) * 430 * this.k + jy, t, beat: this.calm ? 0 : Snd.beat(), fever: this.calm ? this.fev * .35 : this.fev, wa: this.wa, wb: this.wb, wipe: this.wipe, shock: this.calm ? [0, 0, 0, 0] : this.shock, mat: this.mat, cup: home ? [0, 400, 0, 760, 0] : [s.L, s.R, 170, s.FLOOR, s.CORNER] }; }
  draw(s, o) {
    const t = o.t, home = o.home, S = this.scene(s, t, home), G = this.gl, c = this.c, shown = [...s.bodies], H = !home && o.aim != null ? s.held : null; this.S = S; const lv = home ? 0 : s.level + s.surge;
    const next = []; if (!home && o.hud) { if (this.dealt !== s.dealt) { this.slide = this.dealt === undefined ? 0 : 1; this.dealt = s.dealt; } this.slide *= .86; const k = this.slide, Y = [238, 303, 352, 392], Z = [.84, .6, .46, .2]; s.queue.slice(1, 4).forEach((q, i) => { const b = pose(q.type, q.s * (Z[i] + (Z[i + 1] - Z[i]) * k) * .92, 40, Y[i] + (Y[i + 1] - Y[i]) * k); next.push(b); }); }
    if (H) { H.dx = H.dy = null; const u = Math.min(1, (s.t - H.since) * 5), sway = Math.sin(t * 3) * .05 + clamp((o.lean || 0), -.3, .3); H.dx = new Float64Array(H.n); H.dy = new Float64Array(H.n); for (let i = 0; i < H.n; i++) { const x = H.x[i] - H.cx, y = H.y[i] - H.cy; H.dx[i] = H.cx + (x - y * sway) * u; H.dy[i] = H.cy + y * u * (1 + Math.sin(t * 5) * .02); } H.ux = H.cx; H.uy = H.cy; }
    if (G) {
      G.begin(S); if (!home) { G.cup(S, 0); if (lv > .5) G.cup(S, 1, lv, this.h); }
      for (const b of shown) G.disc(b.cx, b.cy, (b.size >= 4 ? 78 : 58) * b.s, COL[b.type], b.size >= 4 ? .13 + .05 * Math.sin(t * 7) : .03, 1); if (H) G.disc(H.cx, H.cy, 80, COL[H.type === BOMB ? 1 : H.type], .13, 1); G.flushDiscs(S);
      const seams = new Map(); for (const l of s.links) { if (l.a.bite > 0 || l.b.bite > 0) continue; const w = Math.min(1, l.age * 2.5); for (const b of [l.a, l.b]) { if (!seams.has(b)) seams.set(b, []); seams.get(b).push({ x: l.x, y: l.y, w }); } }
      for (const b of shown) G.body(b, { t, seams }); for (const l of s.links) if (!(l.a.bite > 0 || l.b.bite > 0)) G.neck(l, Math.min(1, l.age * 2)); if (H) G.body(H, { t }); G.flushBodies(S);
      if (lv > .5) G.cup(S, 2, lv, this.h);
      for (const b of next) G.body(b, { t }); G.flushBodies(S);
      for (const p of this.parts) { const u = p.t / p.life, a = p.a * (p.k ? (1 - u) : 1), st = p.wet ? Math.min(1.6, 1 + Math.abs(p.vy) / 900) : 1; G.disc(p.x, p.y, p.r / Math.sqrt(st), p.c, a, p.k, p.r * st); } G.flushDiscs(S);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.w, this.h1); if (!G) this.flat(c, shown.concat(H || [], next), lv, s, home); c.setTransform(S.k, 0, 0, S.k, S.ox, S.oy);
    const surf = s.surface, hit = H ? s.landing() : null; this.hit = hit; for (const b of shown) { b.wince = !home && b.oof && s.t - b.oof < .28; b.nap = !home && b.type === 2 && b.size < 3 && !b.high && s.t - b.born > 9; c.globalAlpha = b.cy > surf + 6 && lv > 6 ? .94 : 1; face(c, b, t, o.look || (H ? [H.cx, H.cy] : null), s.over && !home ? 'panic' : null); } c.globalAlpha = 1;
    if (home) { logo(c, t); this.texts(c); return; }
    if (s.magT > 0) for (const b of shown) if (b.type < 5) { c.strokeStyle = `rgba(255,255,255,.5)`; c.lineWidth = 2; c.beginPath(); c.arc(b.cx, b.cy, 6 + (1 - (t * 1.6 + b.id * .13) % 1) * 34, 0, TAU); c.stroke(); }
    if (H) { const y = H.b + hit.dy; if (y - H.b > 16) { this.ghost(c, s, H, hit, t); const g = c.createLinearGradient(0, H.b, 0, y); g.addColorStop(0, 'rgba(255,255,255,.0)'); g.addColorStop(1, 'rgba(255,255,255,.16)'); const w = (H.r - H.l) / 2 - 3; c.fillStyle = g; c.fillRect(H.cx - w, H.b, w * 2, y - H.b); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.lineCap = 'round'; c.setLineDash([1, 9]); c.lineDashOffset = -t * 20; c.beginPath(); c.moveTo(H.cx, H.b + 8); c.lineTo(H.cx, y - 4); c.stroke(); c.setLineDash([]); } face(c, H, t, [H.cx, 760]); }
    this.glass(c, s, t); for (const b of next) face(c, b, t); if (o.hud) this.side(c, s, t);
    this.texts(c); if (s.overT > .4 && !s.over) { const n = String(Math.max(1, Math.ceil(CFG.LOSE_TIME - s.overT))), z = 1 + (s.overT % 1 < .2 ? (.2 - s.overT % 1) * 2 : 0); this.word(c, n, CX, 330, 84 * z, '#ff3b5c'); }
  }
  outline(c, b, dy = 0) { const X = b.dx || b.x, Y = b.dy || b.y; c.beginPath(); for (let i = 0; i <= b.n; i++) { const a = i % b.n, d = (i + 1) % b.n, x = (X[a] + X[d]) / 2, y = (Y[a] + Y[d]) / 2 + dy; i ? c.quadraticCurveTo(X[a], Y[a] + dy, x, y) : c.moveTo(x, y); } c.closePath(); }
  ghost(c, s, H, hit, t) { // the outline of where it will land, the matches it would join, or how far a Boomer reaches
    c.save(); c.lineJoin = 'round'; const good = hit.size > 1, win = hit.size >= s.need;
    if (H.type === BOMB) { c.setLineDash([9, 8]); c.lineDashOffset = -t * 18; c.lineWidth = 3; c.strokeStyle = 'rgba(255,190,80,.8)'; c.fillStyle = 'rgba(255,150,40,.1)'; c.beginPath(); c.arc(H.cx, H.cy + hit.dy, 88, 0, TAU); c.fill(); c.stroke(); c.restore(); return; }
    if (good) { c.lineWidth = win ? 5 : 3.5; c.strokeStyle = `rgba(255,255,255,${win ? .75 + .25 * Math.sin(t * 10) : .7})`; for (const b of s.bodies) if (hit.roots.has(b.root)) { this.outline(c, b); c.stroke(); } }
    this.outline(c, H, hit.dy); c.fillStyle = hit.type >= 0 && hit.type < 5 ? css(COL[hit.type], good ? .3 : .16) : 'rgba(255,255,255,.12)'; c.fill(); c.lineWidth = 3; c.strokeStyle = `rgba(255,255,255,${good ? .85 : .42})`; c.setLineDash([7, 6]); c.stroke(); c.restore();
  }
  word(c, s, x, y, size, col = '#fff', max = 296) { c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `${size}px ${FONT}`; const w = c.measureText(s).width; if (w > max) c.font = `${size *= max / w}px ${FONT}`; c.lineWidth = size * .3; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  texts(c) {
    for (const p of this.pops) { c.globalAlpha = Math.min(1, (1.05 - p.t) * 4); this.word(c, p.s, clamp(p.x, 120, 350), p.y - p.t * 46, p.size * (p.t < .12 ? .4 + p.t * 6.5 : 1.18 - Math.min(.18, (p.t - .12) * 1.5)), p.col); } c.globalAlpha = 1;
    for (const p of this.calls) { const end = p.sub ? 2.2 : 1.15, z = p.t < .14 ? 2.2 - p.t / .14 * 1.2 : 1 + .04 * Math.sin(p.t * 14) * Math.max(0, 1 - p.t * 2); c.globalAlpha = Math.min(1, p.t * 9, (end - p.t) * 5); c.save(); c.translate(CX, p.y); c.rotate(-.045); c.scale(z, z); this.word(c, p.s, 0, 0, 44, p.col); if (p.sub) this.word(c, p.sub, 0, 30, 17, '#fff'); c.restore(); } c.globalAlpha = 1;
  }
  glass(c, s, t) {
    const { L, R, FLOOR: F, CORNER: K } = s, ac = WORLDS[this.wb].css, path = d => { c.beginPath(); c.moveTo(L - d, 176); c.lineTo(L - d, F - K); c.arcTo(L - d, F + d, L + K, F + d, K + d); c.lineTo(R - K, F + d); c.arcTo(R + d, F + d, R + d, F - K, K + d); c.lineTo(R + d, 176); }, dg = Math.min(1, s.overT / 3);
    // stand
    c.fillStyle = INK; c.beginPath(); c.roundRect(CX - 96, F + 12, 192, 40, 15); c.fill(); let g = c.createLinearGradient(0, F + 12, 0, F + 50); g.addColorStop(0, '#6a5a8e'); g.addColorStop(.25, '#3e3160'); g.addColorStop(1, '#241a3f'); c.fillStyle = g; c.beginPath(); c.roundRect(CX - 92, F + 15, 184, 33, 12); c.fill(); let top = null; for (const b of s.bodies) if (b.size > (top ? top.size : 1)) top = b; const N = s.need, plan = this.hit && this.hit.size > 1 && s.held ? this.hit : null; if (plan && plan.size > (top ? top.size : 0)) { top = { type: plan.type, size: plan.size, now: plan.size - 1 }; } for (let i = 0; i < N; i++) { const on = top && i < top.size, x = CX + (i - (N - 1) / 2) * 31; c.fillStyle = '#160d2a'; c.beginPath(); c.arc(x, F + 32, 10.5, 0, TAU); c.fill(); if (on) { c.globalAlpha = top.now !== undefined && i >= top.now ? .5 + .35 * Math.sin(t * 8) : 1; c.fillStyle = css(COL[top.type]); c.beginPath(); c.arc(x, F + 32, 8.5 + (top.size === N - 1 ? Math.sin(t * 9) : 0), 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - 2.8, F + 29, 2.3, 0, TAU); c.fill(); c.globalAlpha = 1; } }
    // losing line
    c.save(); c.setLineDash([10, 8]); c.lineDashOffset = -t * 16; c.lineWidth = 3 + dg * 2; c.strokeStyle = dg ? `rgba(255,59,92,${.65 + .35 * Math.sin(t * 16)})` : 'rgba(255,255,255,.42)'; c.beginPath(); c.moveTo(L + 5, CFG.LINE); c.lineTo(R - 5, CFG.LINE); c.stroke(); c.restore(); if (dg) { g = c.createLinearGradient(0, 176, 0, 330); g.addColorStop(0, `rgba(255,40,80,${.4 * dg})`); g.addColorStop(1, 'rgba(255,40,80,0)'); c.fillStyle = g; c.fillRect(L, 176, R - L, 154); }
    // walls
    path(5); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); path(5); c.lineWidth = 7; g = c.createLinearGradient(L, 0, R, 0); g.addColorStop(0, '#d9f6ff'); g.addColorStop(.06, '#7fb4d6'); g.addColorStop(.5, '#b6dcf0'); g.addColorStop(.94, '#7fb4d6'); g.addColorStop(1, '#f2fdff'); c.strokeStyle = g; c.stroke();
    c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 8; c.beginPath(); c.moveTo(L + 13, 246); c.lineTo(L + 13, 500); c.moveTo(L + 13, 522); c.lineTo(L + 13, 540); c.stroke(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(R - 10, 240); c.lineTo(R - 10, 640); c.stroke();
    for (const x of [L - 5, R + 5]) { c.fillStyle = INK; c.beginPath(); c.roundRect(x - 13, 165, 26, 17, 8); c.fill(); c.fillStyle = '#e9fbff'; c.beginPath(); c.roundRect(x - 10, 168, 20, 11, 5); c.fill(); }
    if (s.slipT > 0 || s.magT > 0) { const v = s.slipT > 0 ? s.slipT / 10 : s.magT / 5; c.fillStyle = INK; c.beginPath(); c.roundRect(L + 20, 184, R - L - 40, 12, 6); c.fill(); c.fillStyle = s.slipT > 0 ? '#9fe8ff' : '#c4ff57'; c.beginPath(); c.roundRect(L + 23, 187, (R - L - 46) * v, 6, 3); c.fill(); }
  }
  side(c, s, t) { // next queue and the fever tube
    const label = (w, y) => { c.font = '800 14px "Outfit", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(w, 40, y); c.fillStyle = '#fff'; c.fillText(w, 40, y); };
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.roundRect(7, 176, 62, 204, 26); c.stroke(); label('Next', 196);
    label('Speed', 402); this.word(c, String(s.stage), 40, 429, 24, WORLDS[this.wb].css);
    const y0 = 470, y1 = 690, f = clamp(s.fever, 0, 1); this.lv += (f - this.lv) * .12; label(s.feverT > 0 ? 'Fever!' : 'Fever', 456); c.save(); c.beginPath(); c.roundRect(24, y0, 32, y1 - y0, 16); c.fillStyle = 'rgba(12,5,28,.6)'; c.fill(); c.clip(); const y = y1 - (y1 - y0) * this.lv, g = c.createLinearGradient(0, y0, 0, y1); if (s.feverT > 0) for (let i = 0; i < 6; i++) g.addColorStop(i / 5, `hsl(${(i * 60 + t * 260) % 360} 100% 62%)`); else { g.addColorStop(0, '#ff3d7f'); g.addColorStop(1, '#ffb52e'); } c.fillStyle = g; c.beginPath(); c.moveTo(20, y1 + 4); for (let x = 20; x <= 60; x += 5) c.lineTo(x, y + Math.sin(t * 5 + x * .3) * 2.5); c.lineTo(60, y1 + 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 5; i++) { const u = (t * .4 + i * .21) % 1; c.beginPath(); c.arc(32 + (i * 7) % 17, y1 - u * (y1 - y), 2 + i % 2, 0, TAU); c.fill(); } c.restore();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.roundRect(24, y0, 32, y1 - y0, 16); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineCap = 'round'; c.beginPath(); c.moveTo(31, y0 + 18); c.lineTo(31, y0 + 70); c.stroke();
  }
  flat(c, list, lv, s, home) { // only used where WebGL is missing
    const w = WORLDS[this.wb].c, g = c.createLinearGradient(0, 0, 0, this.h1); w.forEach((k, i) => g.addColorStop(i / 2, css(k))); c.fillStyle = g; c.fillRect(0, 0, this.w, this.h1); c.setTransform(this.k, 0, 0, this.k, this.ox, this.oy); if (!home) { c.fillStyle = 'rgba(10,5,25,.6)'; c.fillRect(s.L, 176, s.R - s.L, s.FLOOR - 176); }
    for (const b of list) { const X = b.dx || b.x, Y = b.dy || b.y; c.beginPath(); for (let i = 0; i <= b.n; i++) { const a = i % b.n, d = (i + 1) % b.n; c.quadraticCurveTo(X[a], Y[a], (X[a] + X[d]) / 2, (Y[a] + Y[d]) / 2); } c.fillStyle = css(COL[b.type]); c.fill(); } for (const p of this.parts) if (p.k === 0) { c.fillStyle = css(p.c); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } if (lv > 1) { c.fillStyle = 'rgba(40,170,245,.45)'; c.beginPath(); c.roundRect(s.L, s.FLOOR - lv, s.R - s.L, lv, [0, 0, Math.min(lv, s.CORNER), Math.min(lv, s.CORNER)]); c.fill(); }
  }
  icon(to, type, o = {}) { // a single slime on its own small canvas, for menus
    const px = Math.min(to.width, this.w, this.h1), c = to.getContext('2d'), k = px / (o.span || 84), b = pose(type, o.s || 1, px / 2 / k, px / 2 / k + (o.dy || 0), o.ang || 0); Object.assign(b, o.set); const W = to.width; c.clearRect(0, 0, W, W); const G = this.gl;
    if (G && this.gl.tw ) { const S = { ...this.scene({ L: 0, R: 0, FLOOR: 0, CORNER: 0 }, o.t || 1, true), ox: 0, oy: 0, k, mat: o.mat ?? this.mat, shock: [0, 0, 0, 0], beat: 0 }, g = G.g; S.oy = 0; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.w, this.h1); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); G.clear(); G.body(b, { t: 1 }); G.flushBodies(S); c.drawImage(this.glc, 0, 0, px, px, 0, 0, W, W); }
    else { c.fillStyle = css(COL[type]); c.beginPath(); c.arc(W / 2, W / 2, W * .36, 0, TAU); c.fill(); }
    c.save(); c.scale(k * W / px, k * W / px); face(c, b, 1, null, o.mood); c.restore(); return to;
  }
}
window.View = View;
})();
