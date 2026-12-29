/* VINO Vœux — service worker (shell applicatif + mode hors-ligne léger) */
const CACHE = "vino-voeux-v1";
const SHELL = ["/", "/manifest.webmanifest", "/branding/icon-192.png", "/branding/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Jamais de cache pour l'API, les cartes personnelles et les médias uploadés.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy).catch(() => undefined));
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match("/"))
            .then(
              (res) =>
                res ||
                new Response(
                  "<!doctype html><html lang='fr'><meta charset='utf-8'><title>VINO Vœux — hors ligne</title><body style='background:#04060d;color:#f7f3ea;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0;text-align:center;padding:24px'><div><h1 style='font-weight:500'>Connexion indisponible</h1><p>Votre carte de vœux sera affichée dès le retour du réseau.</p></div></body></html>",
                  { headers: { "content-type": "text/html; charset=utf-8" } },
                ),
            ),
        ),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/branding/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy).catch(() => undefined));
            return response;
          }),
      ),
    );
  }
});
