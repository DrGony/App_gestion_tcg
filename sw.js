// Classeur TCG (Yu-Gi-Oh! et Pokémon) : fonctionnement hors ligne
const VERSION = 'classeur-1.0.0';
const SHELL = ['./', 'index.html', 'core.js', 'css/app.css', 'js/base.js', 'js/vues.js', 'js/scan.js', 'js/decks.js', 'js/xlsx.js', 'js/donnees.js', 'js/fbconfig.js', 'js/tsync.js', 'js/compte.js', 'js/main.js', 'js/pkm.js', 'js/pkmscan.js', 'js/pkmachats.js', 'js/tcg.js', 'js/pkmperso.js', 'js/tzoom.js', 'js/tchart.js', 'js/jeux/lor.js', 'js/jeux/op.js', 'js/jeux/rb.js', 'js/jeux/dgm.js', 'js/tplus.js', 'js/tsealed.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const IMG = 'ygo-img';     // images des cartes déjà vues
const FONTS = 'fonts';
const LIBS = 'libs';       // scripts Firebase (compte) et Tesseract (scan), versionnés donc immuables
const MAX_IMG = 500;      // au-delà, les images les plus anciennes sont remplacées
let puts = 0;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![VERSION, IMG, FONTS, LIBS].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'images.ygoprodeck.com' || u.hostname === 'tcgplayer-cdn.tcgplayer.com' || u.hostname === 'assets.tcgdex.net' || u.hostname === 'api.lorcana.ravensburger.com' || u.hostname === 'limitlesstcg.nyc3.cdn.digitaloceanspaces.com' || u.hostname === 'cmsassets.rgpub.io' || u.hostname === 'images.digimoncard.io' || u.hostname === 'world.digimoncard.com') { e.respondWith(image(req)); return; } // images des cartes Yu-Gi-Oh!, Pokémon et Lorcana
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(req, FONTS)); return; }
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) { e.respondWith(cacheFirst(req, LIBS)); return; }
  if (u.hostname === 'cdn.jsdelivr.net' && /^\/npm\/@?tesseract/.test(u.pathname)) { e.respondWith(cacheFirst(req, LIBS)); return; } // lecture des codes (scan)
  if (u.origin === location.origin) { e.respondWith(networkFirst(req)); return; }
  // le reste (API YGOPRODeck, Cardmarket) passe directement par le réseau
});

// Application : réseau d'abord (pour recevoir les mises à jour), sinon la copie gardée
async function networkFirst(req) {
  const c = await caches.open(VERSION);
  try {
    const r = await fetch(req, { cache: 'no-cache' }); // revalidé à chaque fois (304 si inchangé) : sans cela, le cache HTTP du navigateur (10 min sur GitHub Pages) servait l'ancien script après une mise à jour
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (err) {
    return (await c.match(req, { ignoreSearch: true })) || (await c.match('index.html')) || Response.error();
  }
}

async function cacheFirst(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  try {
    const r = await fetch(req);
    if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
    return r;
  } catch (err) { return Response.error(); }
}

// Images : la copie gardée d'abord, sinon téléchargement puis mise de côté
async function image(req) {
  const c = await caches.open(IMG);
  const hit = await c.match(req.url);
  if (hit) return hit;
  let r;
  try { r = await fetch(req.url, { mode: 'no-cors' }); } catch (err) { return Response.error(); }
  if (r.ok || r.type === 'opaque') {
    try { await c.put(req.url, r.clone()); } catch (err) { await trim(c, 200); }
    if (++puts % 25 === 0) trim(c, 0);
  }
  return r;
}

async function trim(c, extra) {
  const keys = await c.keys();
  const over = keys.length - MAX_IMG + extra;
  for (let i = 0; i < over && i < keys.length; i++) await c.delete(keys[i]);
}
// Notification « prix de revente atteint » (Classeur PKMN) : toucher ouvre l'appli sur l'onglet Achats
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) return w.focus().then(c => c.navigate ? c.navigate(url) : c);
    return self.clients.openWindow(url);
  }));
});
