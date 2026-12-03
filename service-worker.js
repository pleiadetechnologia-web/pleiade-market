const CACHE_NAME = "pleiade-market-v8";
const APP_SHELL = [
  "index.html",
  "auth.html",
  "conditions.html",
  "confidentialite.html",
  "dashboard.html",
  "styles.css",
  "marketplace.css",
  "dashboard.css",
  "policy.css",
  "app.js",
  "auth.js",
  "dashboard.js",
  "supabase-config.js",
  "manifest.webmanifest",
  "assets/pleiade-tech-logo.png",
  "assets/hero-founder.png",
  "assets/apple-touch-icon.png",
  "assets/pwa-icon-192.png",
  "assets/pwa-icon-512.png",
  "assets/pwa-icon-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      return cached || caches.match(new URL("index.html", self.registration.scope).href);
    }));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  })));
});
