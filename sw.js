// Garde l'application hors ligne. Les données en direct ne sont jamais mises en réserve ici.
const V = 'scenic-14';
const FICHIERS = ['./', 'index.html', 'css/style.css', 'js/api.js', 'js/app.js', 'js/calc.js', 'js/contenu.js', 'js/ecrans/accueil.js', 'js/ecrans/apprend.js', 'js/ecrans/arrivee.js', 'js/ecrans/bornes.js', 'js/ecrans/divers.js', 'js/ecrans/idees.js', 'js/ecrans/parametres.js', 'js/ecrans/recharge.js', 'js/ecrans/saisie.js', 'js/ecrans/statistiques.js', 'js/ecrans/trajet.js', 'js/ecrans/vehicule.js', 'js/ecrans/voyage.js', 'js/etat.js', 'js/graphes.js', 'js/icones.js', 'js/noyau.js', 'js/sources.js', 'js/stats.js', 'js/theme.js', 'js/voyage.js', 'js/voiture3d.js', 'lib/inter/inter.woff2', 'img/scenic.webp', 'lib/leaflet/leaflet.js', 'lib/leaflet/leaflet.css', 'manifest.webmanifest', 'icons/icone.svg', 'icons/icone-180.png', 'icons/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('scenic-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Réseau d'abord (toujours la dernière version), réserve si hors ligne.
  e.respondWith(fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(/\/(data|3d|lib|img)\//.test(e.request.url) ? 40000 : 6000) }).then(r => { if (r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
