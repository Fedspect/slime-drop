// Slime Drop: music and sound effects, all generated. The tune adds layers as the run heats up.
(function () {
let ac, sfx, mus, lp, noise, on = true, music = true, next = 0, step = 0, timer = 0, beatAt = -9, W = null; const st = { heat: 0, fever: false, muffle: 0, world: 0, playing: false };
const hz = m => 440 * 2 ** ((m - 69) / 12), live = () => ac && ac.state === 'running';
function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination); sfx = ac.createGain(); sfx.gain.value = on ? .55 : 0; sfx.connect(c); lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; mus = ac.createGain(); mus.gain.value = music ? .3 : 0; lp.connect(mus).connect(c); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; timer = setInterval(sched, 30); next = ac.currentTime + .05; } if (ac.state !== 'running') ac.resume().catch(() => { }); } catch { } }
function sleep(off) { if (ac) (off ? ac.suspend() : ac.resume()).catch(() => { }); }
function tone(f, to, d, v = .3, type = 'sine', at = 0, out = sfx, cut = 0) { if (!live()) return; const t = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 6; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * .25, t + d); o.connect(q).connect(g); } else o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .03); }
function hiss(f, d, v, at = 0, out = sfx, type = 'bandpass', to = f, Q = 1.5) { if (!live()) return; const t = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.Q.value = Q; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const KICK = 'x...x...x...x.x.', CLAP = '....x.......x..x', HAT = '..x...x...x...xx', BASS = [0, -1, -1, 0, -1, -1, 2, -1, 0, -1, 1, -1, 3, -1, 2, -1], PROG = [0, 0, 3, -2], ARP = [0, 2, 4, 2, 3, 4, 1, 3];
function sched() {
  if (!live()) return; if (next < ac.currentTime - .3) next = ac.currentTime + .03; lp.frequency.setTargetAtTime(st.muffle ? 420 : 9500, ac.currentTime, .12);
  while (next < ac.currentTime + .12) { const w = Pic.WORLDS[st.world], bpm = Math.min(148, 104 + st.heat * 4 + (st.fever ? 12 : 0)), d = 60 / bpm / 4, i = step % 16, bar = Math.floor(step / 16), t = next, h = st.playing ? st.heat : -1, pr = PROG[bar % 4], n = k => w.root + pr + 12 * Math.floor(k / 5) + w.scale[(k % 5 + 5) % 5];
    if (music) {
      if (h >= 0 && KICK[i] === 'x' && (i % 4 === 0 || h > 2)) { tone(150, 42, .24, .95, 'sine', t, lp); }
      if (h >= 1 && HAT[i] === 'x' || st.fever && i % 2) hiss(8000, .05, .16, t, lp, 'highpass', 8000); if (h >= 2 && CLAP[i] === 'x') hiss(1700, .15, .5, t, lp, 'bandpass', 1300, .9);
      if (BASS[i] >= 0 && (h >= 0 || i % 8 === 0)) tone(hz(n(BASS[i]) - 12), hz(n(BASS[i]) - 12), d * 2.4, .42, 'sawtooth', t, lp, 700 + Math.max(0, h) * 90);
      if (h < 0 ? i % 4 === 2 : h >= 3 ? i % 2 === 0 : i % 4 === 2) { const k = ARP[(step >> 1) % 8]; tone(hz(n(k) + 24), hz(n(k) + 24), .22, .13, 'triangle', t, lp); }
      if (st.fever) tone(hz(n(ARP[step % 8] + 5) + 24), hz(n(ARP[step % 8] + 5) + 24), .1, .1, 'square', t, lp, 5000);
      if (i === 0) for (const k of [0, 2, 4]) tone(hz(n(k) + 12), hz(n(k) + 12), d * 15, .055, 'sawtooth', t, lp, 1100);
    }
    if (i % 4 === 0 && h >= 0) { const at = performance.now() + (t - ac.currentTime) * 1000; setTimeout(() => { beatAt = performance.now(); }, Math.max(0, at - performance.now())); } step++; next += d; }
}
const note = k => { const w = Pic.WORLDS[st.world]; return hz(w.root + 24 + 12 * Math.floor(k / 5) + w.scale[k % 5]); }, run = (ks, g, v = .2, type = 'triangle', d = .2) => { if (live()) ks.forEach((k, i) => tone(note(k), note(k), d, v, type, ac.currentTime + i * g)); };
window.Snd = {
  st, wake, sleep, beat: () => Math.max(0, 1 - (performance.now() - beatAt) / 260) ** 2, get on() { return on; }, get music() { return music; },
  set(v) { on = v; if (sfx) sfx.gain.value = v ? .55 : 0; }, setMusic(v) { music = v; if (mus) mus.gain.value = v ? .3 : 0; },
  tap() { tone(520, 760, .07, .16, 'triangle'); }, drop() { tone(520, 180, .14, .2); hiss(900, .1, .16, 0, sfx, 'bandpass', 300); }, land(s) { tone(170 / s, 58, .15, .4); hiss(420, .1, .35, 0, sfx, 'lowpass', 160); },
  burst(ch, n) { hiss(1500, .35, .7, 0, sfx, 'bandpass', 260, 2.5); run([0, 1, 2, 3, 4].slice(0, Math.min(5, n)).map(k => k + Math.min(8, (ch - 1) * 2)), .045, .24); tone(110, 40, .3, .5); if (ch > 1) hiss(6000, .5, .22, 0, sfx, 'highpass', 9000); },
  rainbow() { run([0, 2, 4, 5, 7], .05, .15); }, boom() { tone(120, 28, .7, .9); hiss(900, .6, .9, 0, sfx, 'lowpass', 90); }, tick() { tone(880, 880, .05, .14, 'square'); }, warn() { tone(196, 185, .16, .3, 'square', 0, sfx, 900); },
  win() { run([0, 2, 4, 5, 7, 9], .08, .24); }, fever() { run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], .04, .2, 'square', .12); }, level() { run([0, 4, 5], .09, .22); }, over() { run([7, 5, 4, 2, 0], .14, .26); tone(140, 36, .9, .5); }, bad() { tone(260, 60, .5, .35, 'sawtooth', 0, sfx, 1600); }, coin() { tone(1318, 1318, .06, .13, 'square'); if (live()) tone(1760, 1760, .18, .13, 'square', ac.currentTime + .06); }, saved() { run([4, 5, 7], .07, .24); },
};
})();
