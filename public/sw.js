// Kleiner Service Worker: hält die App-Dateien vor, damit sie schnell startet.
// Daten (Supabase) laufen immer über das Netz und werden hier nicht abgefangen.
const CACHE = 'essensplaner-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // Seite selbst: erst Netz (neueste Version), sonst Kopie aus dem Cache.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put('./', kopie));
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  // Skripte, CSS, Icons: Dateinamen enthalten einen Hash, also erst Cache.
  e.respondWith(
    caches.match(req).then((treffer) => treffer || fetch(req).then((res) => {
      if (res.ok) {
        const kopie = res.clone();
        caches.open(CACHE).then((c) => c.put(req, kopie));
      }
      return res;
    })),
  );
});
