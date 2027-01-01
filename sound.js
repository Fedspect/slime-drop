// Slime Drop: music and sound effects, all generated. The tune adds layers as the run heats up.
(function () {
let ac, sfx, mus, lp, noise, on = true, music = true, next = 0, step = 0, timer = 0, beatAt = -9, W = null; const st = { heat: 0, fever: false, muffle: 0, world: 0, playing: false };
const hz = m => 440 * 2 ** ((m - 69) / 12), live = () => ac && ac.state === 'running';
function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination); sfx = ac.createGain(); sfx.gain.value = on ? .34 : 0; sfx.connect(c); lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; mus = ac.createGain(); mus.gain.value = music ? .2 : 0; lp.connect(mus).connect(c); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; timer = setInterval(sched, 30); next = ac.currentTime + .05; } if (ac.state !== 'running') ac.resume().catch(() => { }); } catch { } }
function sleep(off) { if (ac) (off ? ac.suspend() : ac.resume()).catch(() => { }); }
function tone(f, to, d, v = .3, type = 'sine', at = 0, out = sfx, cut = 0) { if (!live()) return; const t = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 6; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * .25, t + d); o.connect(q).connect(g); } else o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .03); }
function hiss(f, d, v, at = 0, out = sfx, type = 'bandpass', to = f, Q = 1.5) { if (!live()) return; const t = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.Q.value = Q; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const PROG = [0, 0, 3, -2], _ = -1, TUNE = [4, _, _, 2, _, _, 0, _, 2, _, _, _, _, _, _, _, 4, _, _, 5, _, _, 4, _, 2, _, _, _, _, _, 0, _, 3, _, _, 2, _, _, 0, _, 1, _, _, _, _, _, _, _, 2, _, _, 1, _, _, 0, _, _, _, _, _, 0, _, 1, _];
const mallet = (f, v, at = 0, out = sfx) => { tone(f, f, .5, v, 'sine', at, out); tone(f * 4, f * 4, .07, v * .16, 'sine', at, out); }; // a soft wooden note
const bubble = (f, v, at = 0, out = sfx, d = .1) => { tone(f * .62, f * 1.25, d, v, 'sine', at, out); }; // a plop: slides up fast and stops
function sched() {
  if (!live()) return; if (next < ac.currentTime - .3) next = ac.currentTime + .03; lp.frequency.setTargetAtTime(st.muffle ? 420 : 9500, ac.currentTime, .12);
  while (next < ac.currentTime + .2) { const w = Pic.WORLDS[st.world], bpm = Math.min(122, 88 + st.heat * 3 + (st.fever ? 8 : 0)), d = 60 / bpm / 4, i = step % 16, bar = Math.floor(step / 16), t = next, h = st.playing ? st.heat : -1, pr = PROG[bar % 4], n = k => w.root + pr + 12 * Math.floor(k / 5) + w.scale[(k % 5 + 5) % 5];
    if (music) {
      // soft wooden mallets over a quiet hand drum: nothing plucked, bowed or held
      const m = TUNE[step % 64], up = step % 128 >= 64 ? 1 : 0;
      if (m >= 0) { const f = hz(n(m + (up && i > 7 ? 1 : 0)) + 12); mallet(f, .3, t, lp); mallet(f, .075, t + d * 3, lp); }
      if (h >= 3 && i % 8 === 4) mallet(hz(n([2, 4][bar % 2]) + 12), .1, t, lp);
      if (i === 0 || i === 8 && h >= 0 || i === 11 && h >= 2) { const f = hz(n(0)); tone(f, f, .5, i ? .2 : .3, 'sine', t, lp); }
      if (h >= 0 && (i === 0 || i === 8 || i === 10 && h >= 2)) tone(96, 54, .2, i === 10 ? .22 : .42, 'sine', t, lp);
      if (h >= 1 && (i === 4 || i === 12)) { tone(560, 430, .045, .1, 'sine', t, lp); hiss(1500, .05, .07, t, lp, 'bandpass', 1100, .8); }
      if (h >= 2 && i % 2 === 0 || st.fever) hiss(4800, .035, i % 4 === 2 ? .05 : .025, t, lp, 'bandpass', 4200, .7);
      if (st.fever && i % 4 === 2) mallet(hz(n(TUNE[(step >> 2) % 8 * 3 % 16] + 5) + 12), .08, t, lp);
    }
    if (i % 4 === 0 && h >= 0) { const at = performance.now() + (t - ac.currentTime) * 1000; setTimeout(() => { beatAt = performance.now(); }, Math.max(0, at - performance.now())); } step++; next += d; }
}
const note = k => { const w = Pic.WORLDS[st.world]; return hz(w.root + 24 + 12 * Math.floor(k / 5) + w.scale[k % 5]); }, run = (ks, g, v = .2) => { if (live()) ks.forEach((k, i) => mallet(note(k) / 2, v * .9, ac.currentTime + i * g)); };
window.Snd = {
  st, wake, sleep, beat: () => Math.max(0, 1 - (performance.now() - beatAt) / 260) ** 2, get on() { return on; }, get music() { return music; },
  set(v) { on = v; if (sfx) sfx.gain.value = v ? .34 : 0; }, setMusic(v) { music = v; if (mus) mus.gain.value = v ? .2 : 0; },
  tap() { tone(420, 620, .06, .16); }, drop() { tone(520, 180, .14, .2); hiss(900, .1, .16, 0, sfx, 'bandpass', 300); }, land(s) { tone(170 / s, 58, .15, .4); hiss(420, .1, .35, 0, sfx, 'lowpass', 160); },
  burst(ch, n) { hiss(1500, .35, .7, 0, sfx, 'bandpass', 260, 2.5); run([0, 1, 2, 3, 4].slice(0, Math.min(5, n)).map(k => k + Math.min(8, (ch - 1) * 2)), .045, .24); tone(110, 40, .3, .5); if (ch > 1) hiss(6000, .5, .22, 0, sfx, 'highpass', 9000); },
  join(n) { if (live()) { mallet(note(n - 2) / 2, .13); bubble(260 + n * 50, .12); } },
  rainbow() { run([0, 2, 4, 5, 7], .05, .15); }, boom() { tone(120, 28, .7, .9); hiss(900, .6, .9, 0, sfx, 'lowpass', 90); }, tick() { tone(880, 700, .04, .2); }, warn() { tone(230, 150, .14, .5); },
  win() { run([0, 2, 4, 5, 7, 9], .08, .24); }, fever() { run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], .04, .2); }, level() { run([0, 4, 5], .09, .22); }, over() { run([7, 5, 4, 2, 0], .14, .26); tone(140, 36, .9, .5); }, bad() { tone(260, 60, .4, .4); }, coin() { mallet(988, .16); if (live()) mallet(1318, .16, ac.currentTime + .08); }, saved() { run([4, 5, 7], .07, .24); },
};
})();
