// Lets Slime Drop open without internet. Built by build.sh, which fills in the version and the file list.
const V = 'slime-drop-fbebc8ea', FILES = ['./', 'sim.js?v=8c824290','gl.js?v=77fa4506','title0.js?v=a7b4dc32','cast.js?v=f5505e3b','sound.js?v=8b0e1df2','view.js?v=4c9420f6','game.js?v=9a42d197','worlds.js?v=a35d6582','title.js?v=e40fd815', 'manifest.webmanifest', 'icon-192.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('slime-drop-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
const keep = (q, r) => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(V).then(s => s.put(q, c)); } return r; };
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { // newest page first, saved page if the internet is missing or slow
    const net = fetch(q), saved = () => caches.match('./'); e.respondWith(Promise.race([net, new Promise(r => setTimeout(r, 4000)).then(saved).then(r => r || net)]).catch(async () => (await saved()) || Response.error())); return;
  }
  if (u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) e.respondWith(caches.match(q).then(r => r || fetch(q).then(r => keep(q, r))));
});
