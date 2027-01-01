// Slime Drop: the characters. Slime faces and the goo-covered logo, all drawn as shapes.
(function () {
const { Sim, TYPES, RAINBOW, BOMB } = Slime, TAU = Math.PI * 2, INK = '#160a2b';
const CAST = [['Gulp', 'Rolls away the moment you look at it.'], ['Brick', 'Grumpy. Great at stacking.'], ['Dozer', 'Slides into gaps, then naps there.'], ['Snag', 'Always points the wrong way.'], ['Riff', 'Sticks to everything. Thinks it is famous.'], ['Mimic', 'Becomes whatever it touches first.'], ['Boomer', 'Goes off the second it touches anything.']];
function squash(b) { const X = b.dx || b.x, Y = b.dy || b.y, cx = b.dx ? b.ux : b.cx, cy = b.dx ? b.uy : b.cy; let a = 0, e = 0, f = 0, d = 0, xx = 0, xy = 0, yy = 0; for (let i = 0; i < b.n; i++) { const x = X[i] - cx, y = Y[i] - cy, u = b.ox[i], v = b.oy[i]; a += x * u; e += x * v; f += y * u; d += y * v; xx += u * u; xy += u * v; yy += v * v; } const q = xx * yy - xy * xy; return [(a * yy - e * xy) / q, (f * yy - d * xy) / q, (e * xx - a * xy) / q, (d * xx - f * xy) / q]; }
const GLINT = ['#7fd62a', '#ff9f2e', '#4aa9ff', '#ff5c90', '#9a68ff', '#c58bff', '#ffa04d', '#ff8a90'];
const IRIS = ['#2c7a06', '#a34700', '#0b4fb3', '#a3063f', '#4316a8', '#7a2bd1', '#ff5a1f', '#ff2d3f'];
function face(c, b, t, look, moodIn) {
  const T = b.type, M = squash(b), cx = b.dx ? b.ux : b.cx, cy = b.dx ? b.uy : b.cy, mood = moodIn || (b.pop > .05 ? 'pop' : b.high || b.panic ? 'panic' : b.wince ? 'oof' : b.size >= 3 ? 'happy' : 'calm'), L = (c.lineCap = c.lineJoin = 'round', c.lineWidth);
  c.save(); c.translate(cx, cy); c.transform(M[0], M[1], M[2], M[3], 0, 0); c.scale(b.s, b.s);
  const ca = Math.cos(-b.ang), sa = Math.sin(-b.ang); let lx = Math.sin(t * .7 + b.id) * .5, ly = .2; if (look) { const dx = look[0] - cx, dy = look[1] - cy, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; } const ex = lx * ca - ly * sa, ey = lx * sa + ly * ca, blink = (t * .8 + b.id * 1.37) % 3.7 < .12;
  const eye = (x, y, r, lid = 0) => {
    if (mood === 'pop' || mood === 'oof') { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(x - r * .7, y - r * .45); c.lineTo(x + r * .25, y); c.lineTo(x - r * .7, y + r * .45); if (x > 0) { c.moveTo(x + r * .7, y - r * .45); c.lineTo(x - r * .25, y); c.lineTo(x + r * .7, y + r * .45); } c.stroke(); return; }
    if (blink || b.nap) { c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); c.arc(x, y - r * .3, r * .8, .5, Math.PI - .5); c.stroke(); return; }
    if (mood === 'panic') r *= 1.18; c.fillStyle = 'rgba(22,10,43,.62)'; c.beginPath(); c.arc(x, y + .4, r + 1.3, 0, TAU); c.fill(); c.fillStyle = '#c9d3f5'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y + r * .09, r * .91, 0, TAU); c.fill();
    const k = mood === 'panic' ? .34 : .66, ir = r * k, j = mood === 'panic' ? Math.sin(t * 38 + b.id * 9) * .7 : 0, ix = x + ex * (r - ir) * .9 + j, iy = y + ey * (r - ir) * .9; c.fillStyle = IRIS[T]; c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fill(); c.fillStyle = GLINT[T]; c.beginPath(); c.arc(ix, iy + ir * .2, ir * .74, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(ix, iy, ir * .58, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - ir * .35, iy - ir * .4, ir * .32, 0, TAU); c.arc(ix + ir * .4, iy + ir * .35, ir * .15, 0, TAU); c.fill();
    if (lid && mood !== 'panic') { c.save(); c.beginPath(); c.arc(x, y, r + 1.5, 0, TAU); c.clip(); c.fillStyle = `rgba(${Pic.COL[T].map(v => v * 175 | 0)},1)`; c.fillRect(x - r - 2, y - r - 2, 2 * r + 4, r * lid * 2); c.fillStyle = INK; c.fillRect(x - r - 2, y - r - 2 + r * lid * 2, 2 * r + 4, 1.8); c.restore(); }
  };
  const mouth = (y, w, k = 1) => { c.fillStyle = c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); if (mood === 'panic') { c.ellipse(0, y + 1, w * .55, w * .75, 0, 0, TAU); c.fill(); } else if (mood === 'happy' || mood === 'pop') { c.moveTo(-w, y - 2); c.quadraticCurveTo(0, y - .5, w, y - 2); c.quadraticCurveTo(w * .8, y + w * 1.25, 0, y + w * 1.25); c.quadraticCurveTo(-w * .8, y + w * 1.25, -w, y - 2); c.fill(); c.fillStyle = '#ff6f91'; c.beginPath(); c.ellipse(0, y + w * .92, w * .5, w * .32, 0, 0, TAU); c.fill(); } else { c.moveTo(-w * .75, y); c.quadraticCurveTo(0, y + 5 * k, w * .75, y); c.stroke(); } };
  const cheek = (x, y) => { c.fillStyle = T === 0 ? 'rgba(255,245,140,.5)' : 'rgba(255,130,165,.45)'; c.beginPath(); c.ellipse(x, y, 4.6, 2.9, 0, 0, TAU); c.fill(); }, brow = (x, y, w, a) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = INK; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-w, 0); c.lineTo(w, 0); c.stroke(); c.restore(); }, tooth = (x, y, h, w = 2.7) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.lineTo(x, y + h); c.fill(); };
  if (T === 0) { eye(0, -5, 11.5, b.sweet ? 0 : .28); mouth(13, 7); cheek(-15, 8); cheek(15, 8); }
  else if (T === 1) { eye(-9.5, -4, 6.8, .3); eye(9.5, -4, 6.8, .3); brow(-10, -13.5, 6, .34); brow(10, -13.5, 6, -.34); mouth(11, 10, -.7); tooth(-6, 11, -6.5); tooth(6, 11, -6.5); }
  else if (T === 2) { eye(-14, -3, 6.6, .56); eye(14, -3, 6.6, .56); mouth(7, 5); cheek(-24, 4); cheek(24, 4); }
  else if (T === 3) { eye(-8, 0, 6.2); eye(8, 0, 6.2); mouth(11, 7.5); tooth(4, 11.5, 6.5); brow(8, -9.5, 5, -.25); }
  else if (T === 4) { if (mood === 'panic' || mood === 'pop' || mood === 'oof') { eye(-8, -3, 6); eye(8, -3, 6); } else { c.fillStyle = INK; c.beginPath(); c.moveTo(-18, -8); c.lineTo(18, -8); c.lineTo(16, 0); c.quadraticCurveTo(9, 5, 3, -3); c.lineTo(-3, -3); c.quadraticCurveTo(-9, 5, -16, 0); c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, -5); c.lineTo(-9, -1); c.moveTo(5, -5); c.lineTo(9, -1); c.stroke(); } mouth(8, 7); }
  else if (T === RAINBOW) { eye(-8.5, -4, 7.5); eye(8.5, -4, 7.5); mouth(9, 6.5); cheek(-18, 5); cheek(18, 5); }
  else if (T === BOMB) { c.strokeStyle = '#d9b68a'; c.lineWidth = 4; c.beginPath(); c.moveTo(4, -25); c.quadraticCurveTo(8, -36, 16, -34); c.stroke(); c.fillStyle = Math.sin(t * 30) > 0 ? '#ffe14d' : '#ff6a1f'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 6, r = i % 2 ? 3 : 7; c.lineTo(16 + Math.cos(a) * r, -34 + Math.sin(a) * r); } c.fill(); mouthless(); { c.strokeStyle = '#fff'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(-6, 11); c.lineTo(-2, 8); c.lineTo(2, 11); c.lineTo(6, 8); c.stroke(); } }
  function mouthless() { for (const x of [-8, 8]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, -5, 7, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x + ex * 2, -5 + ey * 2, 2.6, 0, TAU); c.fill(); } }
  c.restore(); c.lineWidth = L;
  if (b.nap) for (let i = 0; i < 2; i++) { const u = (t * .45 + i * .5 + b.id * .3) % 1; c.globalAlpha = Math.min(1, u * 5, (1 - u) * 3) * .85; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.font = `800 ${9 + u * 7}px Outfit, sans-serif`; c.textAlign = 'center'; const x = cx + 14 + u * 12, y = cy - 16 - u * 20; c.strokeText('z', x, y); c.fillText('z', x, y); c.globalAlpha = 1; } c.lineWidth = L;
}
const dummy = new Sim(1); let pid = 0;
function pose(type, s, x, y, ang = 0) { const b = dummy.add(type, s, x, y, ang); dummy.bodies.length = 0; dummy.box(b); b.id = type + 1; return b; }

// The title: a looping Blender render of puffy slime letters (title.js, made by source/bubble.py), with a live face on the slime that plays the O.
// It is a big file, so it arrives after the game has started.
const O = { x: 236.37, y: 180.8 }, film = []; let filmReady = false, asked = 0, t0 = null, seen = 0; const jolt = { t: -9, x: 0 };
const loadFilm = () => Promise.all((window.TITLE || []).map(async (src, i) => { const im = new Image(); im.src = src; await im.decode(); film[i] = window.createImageBitmap ? await createImageBitmap(im) : im; })).then(() => { filmReady = film.length > 0; }).catch(e => console.warn('Title:', e.message));
if (window.TITLE) loadFilm();
function logo(c, t) {
  if (!filmReady) { asked = asked || performance.now(); if (performance.now() - asked > 1500) { c.save(); c.font = '66px "Dela Gothic One",Impact,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = INK; for (const [w, y, f] of [['Slime', 125, '#8df03a'], ['Drop', 200, '#fff']]) { c.strokeText(w, 200, y); c.fillStyle = f; c.fillText(w, 200, y); } c.restore(); } return; } if (t0 === null || t < seen || t - seen > .5) { t0 = t; jolt.t = -9; } seen = t;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, shot = calm ? 0 : Math.floor(t * 13) % film.length, im = film[shot], ride = 1.8 * Math.sin(Math.PI * 2 * shot / film.length - 3.2), T = t - t0, fall = calm ? 1 : Math.min(1, T / .38), since = calm ? 9 : T - .38, wob = since > 0 ? Math.exp(-since * 3.6) * Math.cos(since * 15) * .2 : 0, up = (1 - fall * fall) * 330, foot = 262, sy = 1 - wob, sx = 1 + wob * .35, j = t - jolt.t;
  c.save(); c.translate(200, foot - up); c.scale(sx, sy); c.translate(-200, -foot);
  const push = x => { const d = Math.abs(x - jolt.x), w = j - d / 420; return w > 0 ? Math.sin(w * 15) * Math.exp(-w * 3.8 - d * .006) * 15 : 0; };
  if (j < 1.6) { const n = 200, w = 400 / n, sw = im.width / n; for (let i = 0; i < n; i++) { const x = i * w; c.drawImage(im, i * sw, 0, Math.min(sw + 1, im.width - i * sw), im.height, x, 40 + push(x + w / 2), Math.min(w + w / sw, 400 - x), 240); } } else c.drawImage(im, 0, 40, 400, 240); // a poke sends a ripple through the goo
  const b = pose(0, 1.24, O.x, O.y + ride - 1 + (j < 1.6 ? push(O.x) : 0)); b.sweet = true; b.id = 3; b.size = 3; face(c, b, t, null, j < .45 && Math.abs(jolt.x - O.x) < 45 ? 'pop' : fall < 1 ? 'panic' : 'happy'); c.restore();
}
function pokeLogo(x, y, t) { if (!filmReady || y < 58 || y > 255 || x < 25 || x > 378) return false; jolt.t = t; jolt.x = x; return true; }
window.Cast = { face, pose, logo, loadFilm, pokeLogo, CAST, INK, squash };
})();
