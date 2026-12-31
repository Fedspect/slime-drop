// Slime Drop: rules and soft-body physics. No drawing here, so it can also run in Node for balance tests.
(function (root) {
const CFG = {
  W: 400, H: 760,                       // whole scene
  L: 82, R: 386, FLOOR: 700, CORNER: 46, // inside of the cup
  LINE: 215, DROP_Y: 150,               // losing line, and where slimes appear before drifting down
  FALL: 58, FALL_UP: 9, FALL_MAX: 200, LEVEL: 20, // drift speed, how much faster each level is, slimes popped per level
  G: 1500, SUB: 5, MATCH: 5,
  REACH: 5, RAINBOW_REACH: 11,          // how near counts as touching
  POP_TIME: 0.38, COOLDOWN: 0.5, LOSE_TIME: 3,
  GOO: 5.8,                             // liquid height added per popped slime
  CHAIN_DRAIN: 7, CHAIN_WINDOW: 2.6, POUR: 5.5,
  FLOAT: 2.1, MELT: 9, THICK: .915, CREEP: 1, RECOVER: 1.1, // MELT = how far matches sink together; THICK = how syrupy (lower is thicker)
  RAINBOW_EVERY: 25,
  BOUNCE: .2,                           // how much of a landing springs back as a hop (0 = none)
  SOFT: .75, CLING: 90, SETTLE: 45, DRAG: .1, SAG: 9, // SOFT scales every slime's springiness; CLING = pull between matches; SETTLE/DRAG = how slow slimes come to rest; SAG = most a shape may settle
};
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
const sup = (a, rx, ry, p) => { const c = Math.cos(a), s = Math.sin(a); return [rx * Math.sign(c) * Math.abs(c) ** (2 / p), ry * Math.sign(s) * Math.abs(s) ** (2 / p)]; };
// k = how fast it springs back to shape (lower is squishier), mu = grip
const TYPES = [
  { name: 'Glob', k: .0095, mu: .3, pts: ring(14, a => { const r = 31 + 1.2 * Math.sin(3 * a + 1); return [r * Math.cos(a), r * Math.sin(a)]; }) },
  { name: 'Chunk', k: .014, mu: .8, pts: ring(16, a => sup(a, 28.5, 28, 5)) },
  { name: 'Noodle', k: .011, mu: .5, pts: ring(16, a => { const x = 43 * Math.cos(a), y = 20 * Math.sin(a) * (1 + .12 * Math.cos(2 * a)); return [x, y + 6 * (x / 43) ** 2 - 3]; }) },
  { name: 'Fang', k: .015, mu: .6, pts: ring(15, a => { const r = 30.5 + 6.2 * Math.cos(3 * (a + Math.PI / 2)); return [r * Math.cos(a), r * Math.sin(a) + 2]; }) },
  { name: 'Splat', k: .016, mu: .95, pts: ring(20, a => { const r = 30 + 6 * Math.cos(5 * (a + Math.PI / 2)); return [r * Math.cos(a), r * Math.sin(a)]; }) },
  { name: 'Rainbow', k: .0095, mu: .3 },
  { name: 'Boomer', k: .02, mu: .6, pts: ring(14, a => [27 * Math.cos(a), 27 * Math.sin(a)]) },
];
TYPES[5].pts = TYPES[0].pts;
const BOMB = 6, meanVy = b => { let v = 0; for (let i = 0; i < b.n; i++) v += b.vy[i]; return v / b.n; };
const RAINBOW = 5, NX = new Float64Array(24), NY = new Float64Array(24);
const areaOf = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
TYPES[5].pts = null; for (const t of new Set(TYPES)) { if (t.name === 'Rainbow') continue; let x = 0, y = 0; for (const p of t.pts) { x += p[0]; y += p[1]; } x /= t.pts.length; y /= t.pts.length; t.pts = t.pts.map(p => [p[0] - x, p[1] - y]); }

TYPES[5].pts = TYPES[0].pts;
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

class Sim {
  constructor(seed, opt = {}) {
    this.L = opt.L ?? CFG.L; this.R = opt.R ?? CFG.R; this.FLOOR = opt.FLOOR ?? CFG.FLOOR; this.CORNER = opt.CORNER ?? CFG.CORNER; this.toy = !!opt.toy; this.teach = !!opt.teach;
    this.fever = 0; this.feverT = 0; this.close = 0; this.biggest = 0; this.fevers = 0;
    this.seed = seed; this.rand = rng(seed); this.fx = rng(seed ^ 0x5bd1e995);
    this.bodies = []; this.id = 0; this.t = 0; this.score = 0; this.popped = 0; this.drops = 0; this.dealt = 0;
    this.level = 0; this.held = null; this.aim = (this.L + this.R) / 2; this.pending = 0; this.surge = 0; this.surgeT = 0; this.slipT = 0; this.magT = 0; this.biteT = 0;
    this.chain = 0; this.bestChain = 0; this.lastBurst = -9; this.cool = 0; this.overT = 0; this.over = false;
    this.bag = []; this.links = []; this.events = []; this.queue = []; while (this.queue.length < 4) this.queue.push(this.deal());
  }
  // Order depends only on the seed, never on the board, so everyone with the same seed gets the same slimes.
  deal() {
    if (!this.bag.length) {
      const o = [0, 1, 2, 3, 4], round = this.dealt / 15, hot = round < 3 ? [4, 4, 3, 2, 2] : [3, 3, 3, 3, 3];
      const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      sh(o); o.forEach((t, i) => { for (let k = 0; k < hot[i]; k++) this.bag.push(t); }); sh(this.bag);
    }
    this.dealt++;
    const s = .93 + this.rand() * .17;
    const n = this.dealt; if (this.teach && n <= 9) return { type: [0, 0, 0, 2, 0, 0, 3, 1, 4][n - 1], s: 1 };
    if (n % CFG.RAINBOW_EVERY === 0) return { type: RAINBOW, s: 1 };
    if (n % 40 === 32) return { type: BOMB, s: 1 };
    return { type: this.bag.pop(), s };
  }
  save() {
    const keep = ['t', 'score', 'popped', 'drops', 'level', 'pending', 'fever', 'feverT', 'biggest', 'fevers', 'chain', 'bestChain', 'lastBurst'], r = v => Math.round(v * 100) / 100, o = { seed: this.seed, teach: this.teach, dealt: this.dealt, b: this.bodies.map(b => [b.type, r(b.s), r(b.cx), r(b.cy), r(b.ang), [...b.x].map((v, i) => r(v - b.cx)), [...b.y].map((v, i) => r(v - b.cy)), b.rainbow ? 1 : 0, [...b.qx].map(r), [...b.qy].map(r)]) };
    if (this.held) o.dy = r(this.held.cy); for (const k of keep) o[k] = this[k]; return o;
  }
  static load(o) {
    const m = new Sim(o.seed, { teach: o.teach }); while (m.dealt < o.dealt) { m.queue.shift(); m.queue.push(m.deal()); }
    for (const [type, s, x, y, ang, dx, dy, rb, qx, qy] of o.b) { const b = m.add(type, s, x, y, ang); b.x.set(dx.map(v => v + x)); b.y.set(dy.map(v => v + y)); b.qx.set(qx); b.qy.set(qy); b.rainbow = !!rb; b.hit = b.landed = true; b.born = o.t - 5; m.box(b); }
    for (const k in o) if (!['seed', 'teach', 'dealt', 'b', 'dy'].includes(k)) m[k] = o[k]; return m;
  }
  add(type, s, x, y, ang = 0) {
    const T = TYPES[type], n = T.pts.length, c = Math.cos(ang), d = Math.sin(ang);
    const b = { id: ++this.id, type, rainbow: type === RAINBOW, s, n, k: T.k, mu: T.mu, qx: new Float64Array(n), qy: new Float64Array(n), ox: null, oy: null, x: new Float64Array(n), y: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n), vx: new Float64Array(n), vy: new Float64Array(n), cx: x, cy: y, ang, grow: 1, born: this.t, hit: false, pop: 0, size: 1, bite: 0, sq: 0, l: 0, r: 0, t: 0, b: 0 };
    for (let i = 0; i < n; i++) { b.qx[i] = T.pts[i][0] * s; b.qy[i] = T.pts[i][1] * s; b.x[i] = x + b.qx[i] * c - b.qy[i] * d; b.y[i] = y + b.qx[i] * d + b.qy[i] * c; }
    b.ox = b.qx.slice(); b.oy = b.qy.slice(); b.area = areaOf(T.pts) * s * s; this.box(b); this.bodies.push(b); return b;
  }
  half(q) { return Math.max(...TYPES[q.type].pts.map(p => Math.abs(p[0]))) * q.s; }
  clampX(x, q = this.queue[0]) { const h = this.half(q) + 3; return Math.max(this.L + h, Math.min(this.R - h, x)); }
  get need() { return this.feverT > 0 ? 4 : CFG.MATCH; }
  near(b, g, d) { return g.some(o => o !== b && Math.hypot(o.cx - b.cx, o.cy - b.cy) < 32 * (o.s + b.s) + d); }
  boom(b) { // Boomer: takes out whatever is close, which all turns to liquid
    const R = 88, hit = this.bodies.filter(o => o !== b && Math.hypot(o.cx - b.cx, o.cy - b.cy) < R); this.score += hit.length * 5; this.popped += hit.length; this.pending += hit.length * CFG.GOO * .7;
    this.events.push({ e: 'boom', b, g: [b, ...hit], x: b.cx, y: b.cy, pts: hit.length * 5 }); const gone = new Set([b, ...hit]); this.bodies = this.bodies.filter(o => !gone.has(o)); this.links = this.links.filter(l => !gone.has(l.a) && !gone.has(l.b));
    this.knock(b.cx, b.cy, 220, 260);
  }
  knock(x, y, r, f) { for (const b of this.bodies) { const d = Math.hypot(b.cx - x, b.cy - y); if (d < r) { const m = (1 - d / r) * f; for (let i = 0; i < b.n; i++) { b.vx[i] += (b.cx - x) / (d || 1) * m; b.vy[i] += (b.cy - y) / (d || 1) * m; } } } }
  poke(x, y, r, dx, dy) { for (const b of this.bodies) for (let i = 0; i < b.n; i++) { const d = Math.hypot(b.x[i] - x, b.y[i] - y); if (d < r) { b.vx[i] += dx * (1 - d / r); b.vy[i] += dy * (1 - d / r); } } }
  get stage() { return 1 + Math.floor(this.popped / CFG.LEVEL); }
  get fall() { return Math.min(CFG.FALL_MAX, CFG.FALL + CFG.FALL_UP * (this.stage - 1)); }
  // The held slime drifts down by itself. It follows this.aim until it touches something or is dropped.
  hold() { const q = this.queue[0]; this.held = this.add(q.type, q.s, this.clampX(this.aim, q), CFG.DROP_Y); this.bodies.pop(); this.held.since = this.t; return this.held; }
  shift(b, dx, dy) { for (let i = 0; i < b.n; i++) { b.x[i] += dx; b.y[i] += dy; } this.box(b); }
  drift(dt) {
    if (this.over || this.cool > 0) return; const b = this.held || this.hold();
    this.shift(b, Math.max(-15, Math.min(15, this.clampX(this.aim) - b.cx)), this.fall * dt);
    let touch = b.b > this.FLOOR - 2 || (b.b > this.FLOOR - this.CORNER && (b.l < this.L + 14 || b.r > this.R - 14)); for (const o of this.bodies) if (!touch && o.l < b.r + 3 && b.l < o.r + 3 && o.t < b.b + 3 && b.t < o.b + 3 && this.gap(b, o, 3)) touch = true;
    if (touch) this.release(this.fall);
  }
  // Where the held slime would touch down if dropped now, what it hits first, and how many matches it would join.
  landing() {
    const b = this.held; if (!b) return null; const { L, R, FLOOR: F, CORNER: K } = this; let dy = 1e9, on = null;
    for (let i = 0; i < b.n; i++) { const x = b.x[i], u = x < L + K ? L + K - x : x > R - K ? x - R + K : 0, f = F - K + Math.sqrt(Math.max(0, K * K - u * u)); dy = Math.min(dy, f - b.y[i]); }
    const drop = (p, q, sign, o) => { for (let i = 0; i < p.n; i++) { const x = p.x[i]; if (x < q.l || x > q.r) continue; for (let k = 0, j = q.n - 1; k < q.n; j = k++) { const x0 = q.x[j], x1 = q.x[k]; if (x0 > x === x1 > x) continue; const d = (q.y[j] + (q.y[k] - q.y[j]) * (x - x0) / (x1 - x0) - p.y[i]) * sign; if (d >= 0 && d < dy) { dy = d; on = o; } } } };
    for (const o of this.bodies) if (o.l < b.r && b.l < o.r && o.b > b.t) { drop(b, o, 1, o); drop(o, b, -1, o); }
    const type = b.type === RAINBOW ? (on ? on.type : -1) : b.type, roots = new Set(); let size = 1;
    if (type < 5) { this.shift(b, 0, dy); for (const o of this.bodies) if (o.type === type && !roots.has(o.root) && o.l < b.r + 8 && b.l < o.r + 8 && o.t < b.b + 8 && b.t < o.b + 8 && this.gap(b, o, CFG.REACH + 2)) { roots.add(o.root); size += o.size; } this.shift(b, 0, -dy); }
    return { dy, type, size, roots };
  }
  get comboLeft() { return this.chain ? Math.max(0, 1 - (this.t - this.lastBurst) / CFG.CHAIN_WINDOW) : 0; }
  release(v) { const b = this.held; this.held = null; this.queue.shift(); this.queue.push(this.deal()); b.vy.fill(v); b.born = this.t; this.bodies.push(b); this.drops++; this.cool = CFG.COOLDOWN; return b; }
  drop(x) { // let go early: it falls at full speed from where it is
    if (this.over || this.cool > 0) return null; if (!this.held) { this.aim = x; this.hold(); }
    this.shift(this.held, this.clampX(x) - this.held.cx, 0); const b = this.release(420); this.events.push({ e: 'drop', b }); return b;
  }
  box(b) {
    let l = 1e9, r = -1e9, t = 1e9, m = -1e9, cx = 0, cy = 0;
    for (let i = 0; i < b.n; i++) { const x = b.x[i], y = b.y[i]; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > m) m = y; cx += x; cy += y; }
    b.l = l; b.r = r; b.t = t; b.b = m; b.cx = cx /= b.n; b.cy = cy /= b.n;
    let q = 0; for (let i = 0; i < b.n; i++) { const dx = b.x[i] - cx, dy = b.y[i] - cy, d = dx * dx + dy * dy; if (d > q) q = d; } b.rr = (Math.sqrt(q) + 3) ** 2;
  }
  get surface() { return this.FLOOR - this.level - this.surge; }
  step() {
    const dt = 1 / 60, h = dt / CFG.SUB, B = this.bodies;
    this.t += dt; this.cool = Math.max(0, this.cool - dt);
    this.slipT = Math.max(0, this.slipT - dt); this.magT = Math.max(0, this.magT - dt); this.surgeT = Math.max(0, this.surgeT - dt);
    const want = this.surgeT > 0 ? 50 : 0; this.surge += Math.max(-25 * dt, Math.min(60 * dt, want - this.surge));
    const pour = Math.max(-26 * dt, Math.min(CFG.POUR * dt, this.pending)); this.pending -= pour; this.level = Math.max(0, this.level + pour);
    if (this.feverT > 0) { this.feverT = Math.max(0, this.feverT - dt); this.fever = this.feverT / 9; if (!this.feverT) this.events.push({ e: 'feverend' }); }
    for (const b of B) if (b.type === BOMB && b.hit) { this.boom(b); break; }
    for (const b of this.bodies) { b.bite = Math.max(0, b.bite - dt); b.ax = b.ay = 0; }
    const all = this.bodies, was = all.map(meanVy); this.step2(dt, h, all); all.forEach((b, i) => this.hop(b, was[i], dt));
  }
  step2(dt, h, B) {
    // matching slimes that touch cling and slowly sink into each other
    this.melt = new Map();
    for (const l of this.links) { const { a, b } = l, dx = b.cx - a.cx, dy = b.cy - a.cy, d = Math.hypot(dx, dy) || 1, f = CFG.CLING * Math.min(1, l.age * 2); a.ax += dx / d * f; a.ay += dy / d * f; b.ax -= dx / d * f; b.ay -= dy / d * f; this.melt.set(a.id * 1e5 + b.id, Math.min(CFG.MELT, l.age * 7)); }
    if (this.magT > 0) this.magnet();
    const pairs = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a.l < b.r + 14 && b.l < a.r + 14 && a.t < b.b + 14 && b.t < a.b + 14) pairs.push(a, b); }
    for (let s = 0; s < CFG.SUB; s++) this.sub(h, pairs, s % 2 === 0);
    for (const b of B) this.creep(b, dt);
    this.match(pairs, dt); if (this.toy) return; this.danger(dt); this.drift(dt);
  }
  hop(b, v0, dt) { // a landing is stored while the slime squashes, then let go as a small hop
    if (!b.hit || b.type === BOMB) return; const v = meanVy(b); if (v0 > 25) b.load = (b.load || 0) + Math.max(0, v0 + CFG.G * dt - v);
    if (b.load && v < 20) { if (b.load > 130) { const up = Math.min(270, b.load * CFG.BOUNCE); for (let i = 0; i < b.n; i++) b.vy[i] -= up; } b.load = 0; }
  }
  creep(b, dt) { // a squashed slime gradually settles into its squashed shape, and eases back when freed
    const c = Math.cos(b.ang) / b.grow, s = Math.sin(b.ang) / b.grow, p = CFG.CREEP * dt, r = CFG.RECOVER * dt;
    for (let i = 0; i < b.n; i++) { const x = b.x[i] - b.cx, y = b.y[i] - b.cy; b.qx[i] += (x * c + y * s - b.qx[i]) * p + (b.ox[i] - b.qx[i]) * r; b.qy[i] += (y * c - x * s - b.qy[i]) * p + (b.oy[i] - b.qy[i]) * r; const ex = b.qx[i] - b.ox[i], ey = b.qy[i] - b.oy[i], e = Math.hypot(ex, ey), m = CFG.SAG * b.s; if (e > m) { b.qx[i] = b.ox[i] + ex / e * m; b.qy[i] = b.oy[i] + ey / e * m; } }
  }
  magnet() {
    for (const a of this.bodies) {
      let best = null, bd = 210;
      if (a.type < 5) for (const b of this.bodies) if (b !== a && b.type === a.type && b.root !== a.root) { const d = Math.hypot(b.cx - a.cx, b.cy - a.cy); if (d < bd) { bd = d; best = b; } }
      if (best) { a.ax += (best.cx - a.cx) / bd * 2300; a.ay += (best.cy - a.cy) / bd * 1100; }
    }
  }
  sub(h, pairs, twice) {
    const { G, FLOAT } = CFG, { L, R, FLOOR, CORNER } = this, surf = this.surface, slick = this.slipT > 0 ? .0 : this.magT > 0 ? .1 : 1;
    for (const b of this.bodies) {
      let mx = 0, my = 0, w = 0, rr = 0; const n = b.n;
      for (let i = 0; i < n; i++) { mx += b.vx[i]; my += b.vy[i]; } mx /= n; my /= n;
      for (let i = 0; i < n; i++) { const x = b.x[i] - b.cx, y = b.y[i] - b.cy; w += x * b.vy[i] - y * b.vx[i]; rr += x * x + y * y; } w /= rr || 1;
      for (let i = 0; i < n; i++) {
        // syrup: changing shape is slow, falling and rolling are not
        const gx = mx - w * .998 * (b.y[i] - b.cy), gy = my + w * .998 * (b.x[i] - b.cx);
        let vx = gx + (b.vx[i] - gx) * CFG.THICK, vy = gy + (b.vy[i] - gy) * CFG.THICK;
        if (b.hit && slick === 1) { const q = Math.hypot(vx, vy); if (q < CFG.SETTLE) { const f = 1 - CFG.DRAG * (1 - q / CFG.SETTLE); vx *= f; vy *= f; } } // slow slimes ooze to a stop
        vx += b.ax * h; vy += (G + b.ay) * h;
        const dep = b.y[i] - surf;
        if (dep > 0) { const w = Math.min(1, dep / 14), dr = 1 - 3.2 * h * w; vy -= G * FLOAT * w * h; vx *= dr; vy *= dr; }
        const sp = Math.hypot(vx, vy); if (sp > 1050) { vx *= 1050 / sp; vy *= 1050 / sp; }
        b.px[i] = b.x[i]; b.py[i] = b.y[i]; b.x[i] += vx * h; b.y[i] += vy * h;
      }
      // pull points towards the best-fitting rest shape
      let cx = 0, cy = 0, A = 0, D = 0;
      for (let i = 0; i < n; i++) { cx += b.x[i]; cy += b.y[i]; } cx /= n; cy /= n;
      for (let i = 0; i < n; i++) { const x = b.x[i] - cx, y = b.y[i] - cy; D += b.qx[i] * x + b.qy[i] * y; A += b.qx[i] * y - b.qy[i] * x; }
      const k = b.k * CFG.SOFT + .12 * Math.max(0, Math.min(1, b.bad ?? 0)); // springs back harder if it is about to fold
      const a = Math.atan2(A, D), c = Math.cos(a) * b.grow, s = Math.sin(a) * b.grow; b.ang = a;
const lim = 12 * b.s * b.grow; // no point may stretch further than this, so it can never fold inside out
      for (let i = 0; i < n; i++) {
        const dx = cx + b.qx[i] * c - b.qy[i] * s - b.x[i], dy = cy + b.qx[i] * s + b.qy[i] * c - b.y[i], d = Math.hypot(dx, dy), m = d > lim ? Math.max(k, 1 - lim / d) : k;
        b.x[i] += dx * m; b.y[i] += dy * m;
      }
      // keep its volume: squash one way, bulge the other
      let ar = 0, per = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) { ar += b.x[j] * b.y[i] - b.x[i] * b.y[j]; per += Math.hypot(b.x[i] - b.x[j], b.y[i] - b.y[j]); }
      b.bad = Math.abs(1 - ar / 2 / (b.area * b.grow * b.grow)) * 4 - .4;
      const push = Math.max(-2, Math.min(2, (b.area * b.grow * b.grow - ar / 2) / per * .35));
      if (Math.abs(push) > .001) {
        const nx = NX, ny = NY;
        for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n, x = b.y[q] - b.y[p], y = b.x[p] - b.x[q], l = Math.hypot(x, y) || 1; nx[i] = x / l; ny[i] = y / l; }
        for (let i = 0; i < n; i++) { b.x[i] += nx[i] * push; b.y[i] += ny[i] * push; }
      }
      this.box(b);
    }
    for (let i = 0; i < pairs.length; i += 2) {
      const a = pairs[i], b = pairs[i + 1];
      if (a.l < b.r + 2 && b.l < a.r + 2 && a.t < b.b + 2 && b.t < a.b + 2) { const m = a.type === b.type ? this.melt.get(a.id * 1e5 + b.id) || 0 : 0; this.hit(a, b, slick, m); this.hit(b, a, slick, m); }
    }
    // second, lighter pass: whatever is still overlapping gets eased apart
    if (twice) for (let i = 0; i < pairs.length; i += 2) {
      const a = pairs[i], b = pairs[i + 1];
      if (a.type !== b.type && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) { this.hit(b, a, slick, 0); this.hit(a, b, slick, 0); }
    }
    for (const b of this.bodies) {
      const mu = b.mu * slick;
      for (let i = 0; i < b.n; i++) {
        let nx = 0, ny = 0, d = 0; const x = b.x[i], y = b.y[i];
        if (y > FLOOR - CORNER && (x < L + CORNER || x > R - CORNER)) {
          const ox = x < L + CORNER ? L + CORNER : R - CORNER, oy = FLOOR - CORNER, q = Math.hypot(x - ox, y - oy);
          if (q > CORNER) { d = q - CORNER; nx = (ox - x) / q; ny = (oy - y) / q; }
        } else if (y > FLOOR) { d = y - FLOOR; ny = -1; }
        else if (x < L) { d = L - x; nx = 1; } else if (x > R) { d = x - R; nx = -1; }
        if (d > 0) {
          b.hit = true; b.x[i] += nx * d; b.y[i] += ny * d;
          const tx = -ny, ty = nx, sl = (b.x[i] - b.px[i]) * tx + (b.y[i] - b.py[i]) * ty, f = Math.max(-mu * d, Math.min(mu * d, sl));
          b.x[i] -= tx * f; b.y[i] -= ty * f;
          const out = (b.x[i] - b.px[i]) * nx + (b.y[i] - b.py[i]) * ny; if (out > 0) { b.px[i] += nx * out; b.py[i] += ny * out; }
        }
      }
      for (let i = 0; i < b.n; i++) { b.vx[i] = (b.x[i] - b.px[i]) / h; b.vy[i] = (b.y[i] - b.py[i]) / h; }
    }
  }
  // Points of a against the outline of b
  hit(a, b, slick, melt) {
    const n = b.n, X = b.x, Y = b.y, mu = Math.sqrt(a.mu * b.mu) * slick, ux = a.cx - b.cx, uy = a.cy - b.cy;
    for (let i = 0; i < a.n; i++) {
      const x = a.x[i], y = a.y[i];
      if (x < b.l - 1 || x > b.r + 1 || y < b.t - 1 || y > b.b + 1 || (x - b.cx) * (x - b.cx) + (y - b.cy) * (y - b.cy) > b.rr) continue;
      let inside = false, bd = 1e9, e0 = 0, e1 = 0, T = 0, fd = 1e9, f0 = 0, f1 = 0, fT = 0;
      for (let k = 0, j = n - 1; k < n; j = k++) {
        const x0 = X[j], y0 = Y[j], x1 = X[k], y1 = Y[k];
        if ((y1 > y) !== (y0 > y) && x < (x0 - x1) * (y - y1) / (y0 - y1) + x1) inside = !inside;
        const dx = x1 - x0, dy = y1 - y0; let t = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = x0 + dx * t - x, qy = y0 + dy * t - y, d = qx * qx + qy * qy;
        if (d < bd) { bd = d; e0 = j; e1 = k; T = t; }
        if (d < fd && dy * ux - dx * uy > 0) { fd = d; f0 = j; f1 = k; fT = t; } // an edge on the side a came from
      }
      if (inside && fd < 1e9) { bd = fd; e0 = f0; e1 = f1; T = fT; } // never push it out through the far side
      const skin = 1, d = Math.sqrt(bd); if (inside ? d + skin <= melt : d >= skin || melt > 0) continue;
      const depth = Math.min(4, inside ? d + skin - melt : skin - d), ex = X[e1] - X[e0], ey = Y[e1] - Y[e0], el = Math.hypot(ex, ey) || 1, nx = ey / el, ny = -ex / el, w0 = 1 - T, w1 = T;
      const lam = depth / (1 + w0 * w0 + w1 * w1);
      let mx = nx * lam, my = ny * lam;
      const rx = (x - a.px[i]) - (w0 * (X[e0] - b.px[e0]) + w1 * (X[e1] - b.px[e1])), ry = (y - a.py[i]) - (w0 * (Y[e0] - b.py[e0]) + w1 * (Y[e1] - b.py[e1]));
      const tx = -ny, ty = nx, sl = rx * tx + ry * ty, f = Math.max(-mu * lam, Math.min(mu * lam, sl * .5)); mx -= tx * f; my -= ty * f;
      a.x[i] += mx; a.y[i] += my; X[e0] -= mx * w0; Y[e0] -= my * w0; X[e1] -= mx * w1; Y[e1] -= my * w1;
      // being pushed apart must not turn into a bounce
      const ex2 = rx * nx + ry * ny + depth; if (ex2 > 0) { const q = Math.min(ex2, depth) / (1 + w0 * w0 + w1 * w1), ax = nx * q, ay = ny * q; a.px[i] += ax; a.py[i] += ay; b.px[e0] -= ax * w0; b.py[e0] -= ay * w0; b.px[e1] -= ax * w1; b.py[e1] -= ay * w1; }
      if (!a.hit || !b.hit) { a.hit = b.hit = true; }
    }
  }
  gap(a, b, max) { // nearest distance between outlines, with the spot where it happens
    let best = max * max, at = null;
    for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.n; i++) {
      const x = p.x[i], y = p.y[i]; if (x < q.l - max || x > q.r + max || y < q.t - max || y > q.b + max) continue;
      for (let k = 0, j = q.n - 1; k < q.n; j = k++) { const x0 = q.x[j], y0 = q.y[j], dx = q.x[k] - x0, dy = q.y[k] - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))), ex = x0 + dx * t - x, ey = y0 + dy * t - y, d = ex * ex + ey * ey; if (d < best) { best = d; at = [x + ex / 2, y + ey / 2]; } }
    }
    return at;
  }
  match(pairs, dt) {
    for (const b of this.bodies) { b.root = b; b.size = 1; if (b.hit && !b.landed) { b.landed = true; b.oof = this.t; this.events.push({ e: 'land', b }); } }
    const find = b => { while (b.root !== b) b = b.root; return b; }, keep = new Map(this.links.map(l => [l.key, l])), links = [];
    for (let i = 0; i < pairs.length; i += 2) {
      let a = pairs[i], b = pairs[i + 1];
      if (this.toy || a.type > 5 || b.type > 5) continue;
      if (a.type === RAINBOW || b.type === RAINBOW) { // becomes whatever it touches first
        const r = a.type === RAINBOW ? a : b, o = r === a ? b : a;
        if (o.type !== RAINBOW && this.gap(a, b, CFG.REACH)) { r.type = o.type; r.k = TYPES[o.type].k; this.events.push({ e: 'rainbow', b: r }); } else continue;
      }
      if (a.type !== b.type) continue;
      const at = this.gap(a, b, a.rainbow || b.rainbow ? CFG.RAINBOW_REACH : CFG.REACH), key = a.id + '-' + b.id, old = keep.get(key);
      if (at) links.push({ key, a, b, x: at[0], y: at[1], seen: this.t, age: old ? old.age + dt : 0 });
      else if (old && this.t - old.seen < .16) links.push(old);
    }
    this.links = links;
    for (const l of links) { const a = find(l.a), b = find(l.b); if (a !== b) { b.root = a; a.size += b.size; } }
    const groups = new Map();
    for (const b of this.bodies) { const r = find(b); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(b); }
    let gone = null;
    for (const g of groups.values()) {
      let p = 0; for (const b of g) p = Math.max(p, b.pop);
      p = g.length >= this.need ? p + dt : Math.max(0, p - dt * 2);
      for (const b of g) { b.root = g[0]; b.size = g.length; b.pop = p; b.grow = 1 + .16 * Math.min(1, p / CFG.POP_TIME); }
      if (p >= CFG.POP_TIME) { gone ??= new Set(); this.burst(g); g.forEach(b => gone.add(b)); }
    }
    if (gone) { this.bodies = this.bodies.filter(b => !gone.has(b)); this.links = this.links.filter(l => !gone.has(l.a)); }
  }
  burst(g) {
    this.chain = this.t - this.lastBurst < CFG.CHAIN_WINDOW ? this.chain + 1 : 1; this.lastBurst = this.t; this.bestChain = Math.max(this.bestChain, this.chain);
    const n = g.length, pts = (n * 10 + Math.max(0, n - CFG.MATCH) * 10) * (this.feverT > 0 ? 2 : 1); this.score += pts; this.biggest = Math.max(this.biggest, n); this.popped += n;
    let x = 0, y = 0; for (const b of g) { x += b.cx / n; y += b.cy / n; }
    const drain = this.chain > 1 ? Math.min(this.level, CFG.CHAIN_DRAIN * this.chain) : 0; if (this.chain > 1) this.pending -= drain; else this.pending += n * CFG.GOO * (1 + this.popped / 500);
    if (this.feverT <= 0 && !this.toy) { this.fever += n * .016 + (this.chain > 1 ? .1 : 0); if (this.fever >= 1) { this.fever = 1; this.feverT = 9; this.fevers++; this.events.push({ e: 'fever' }); } }
    this.after = g;
    for (const b of this.bodies) if (!g.includes(b)) { const d = Math.hypot(b.cx - x, b.cy - y); if (d < 170) { const f = (1 - d / 170) * 120; for (let i = 0; i < b.n; i++) { b.vx[i] += (b.cx - x) / (d || 1) * f; b.vy[i] += (b.cy - y) / (d || 1) * f; } } }
    this.events.push({ e: 'burst', g, x, y, pts, chain: this.chain, drain, type: g[0].type });
  }
  danger(dt) {
    let up = false; for (const b of this.bodies) { b.high = b.t < CFG.LINE && this.t - b.born > 1.4; if (b.high) up = true; }
    if (up) this.close = Math.max(this.close, this.overT); else if (this.overT <= 0) { if (this.close > 1.6) this.events.push({ e: 'saved' }); this.close = 0; }
    this.overT = up ? this.overT + dt : Math.max(0, this.overT - dt * 3);
    if (this.overT >= CFG.LOSE_TIME && !this.over) { this.over = true; this.events.push({ e: 'over' }); }
  }
  rescue() { // the one "continue": clears the top of the pile and half the liquid
    const s = [...this.bodies].sort((a, b) => a.cy - b.cy).slice(0, Math.ceil(this.bodies.length * .4)); this.bodies = this.bodies.filter(b => !s.includes(b)); this.links = [];
    this.pending = 0; this.pending = -this.level / 2; this.over = false; this.overT = 0; return s;
  }
  effect(id) {
    if (id === 'slip') this.slipT = 10;
    if (id === 'surge') this.surgeT = 15;
    if (id === 'magnet') this.magT = 5;
    if (id === 'giant') { const x = this.L + 70 + this.fx() * (this.R - this.L - 140); this.add(Math.floor(this.fx() * 5), 1.8, x, 60); }
    if (id === 'bite') { const p = this.bodies.filter(b => b.type < 5); for (let i = 0; i < 9 && p.length; i++) p.splice(Math.floor(this.fx() * p.length), 1)[0].bite = 10; }
  }
  // A stand-in player: picks a landing spot near matching slimes. skill 0 to 1.
  think(skill = .8, rand = Math.random) {
    const q = this.queue[0], r = 31 * q.s; let best = -1e9, bx = (this.L + this.R) / 2;
    for (let i = 0; i <= 18; i++) {
      const x = this.clampX(this.L + (this.R - this.L) * i / 18); let y = this.FLOOR - r;
      for (const b of this.bodies) { const R = r + 30 * b.s, dx = Math.abs(b.cx - x); if (dx < R) y = Math.min(y, b.cy - Math.sqrt(R * R - dx * dx)); }
      let v = (y - CFG.LINE) * .35; const seen = new Set();
      for (const b of this.bodies) { const d = Math.hypot(b.cx - x, b.cy - y), R = r + 30 * b.s; if (d < R + 10 && (b.type === q.type || q.type === RAINBOW)) { if (!seen.has(b.root)) { seen.add(b.root); v += 38 * b.size * skill; } } else if (d < R + 5 && b.size > 2) v -= 18 * skill; }
      v += rand() * 70 * (1.15 - skill); if (v > best) { best = v; bx = x; }
    }
    return bx;
  }
}
root.Slime = { Sim, CFG, TYPES, RAINBOW, BOMB, rng };
if (typeof module !== 'undefined') module.exports = root.Slime;
})(typeof window !== 'undefined' ? window : globalThis);
