// Lets Slime Drop open without internet. Built by build.sh, which fills in the version and the file list.
const V = 'slime-drop-007a4d14', FILES = ['./', 'sim.js?v=2f290146','gl.js?v=828c1729','cast.js?v=a16c4b3b','sound.js?v=f6533904','view.js?v=1e60e717','game.js?v=7ff91bea','worlds.js?v=a35d6582','title.js?v=76642fac', 'manifest.webmanifest', 'icon-192.png'];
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
