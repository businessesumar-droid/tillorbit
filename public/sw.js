// Deliberately minimal: this exists so the browser considers TillOrbit
// "installable" (Add to Home Screen / Install app), not to cache data
// or enable working offline — SPEC.md marks offline POS as "Not in
// v1" on purpose, since a sale made offline could silently go out of
// sync with stock. Every page load always goes to the network.
const CACHE_NAME = "tillorbit-shell-v1";
const SHELL_ASSETS = ["/icons/icon-192.png", "/icons/icon-512.png", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Only ever serve these specific static assets from cache (icons,
// manifest) — everything else, including every page and every API
// call, always goes straight to the network.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || !SHELL_ASSETS.includes(url.pathname)) return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached ?? fetch(event.request)),
  );
});
