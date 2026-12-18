const CACHE_VERSION = "pedemuleke-admin-v2";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const APP_SHELL_KEY = "/__app_shell__";

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
  "/icons/favicon-64x64.png",
  "/imgs/mascote.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .finally(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("pedemuleke-admin-") && k !== STATIC_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Nunca interceptar chamadas externas (Supabase, Sentry, APIs de pagamento, fontes, etc.)
  if (url.origin !== self.location.origin) return;

  // Nunca cachear Service Worker ou manifest
  if (url.pathname === "/sw.js" || url.pathname === "/manifest.webmanifest") return;

  // Navegações HTML (ex: /login, /slug/PDV, /slug/Orders): Network-First com fallback para shell cacheado
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copyForRoute = response.clone();
            const copyForShell = response.clone();
            caches
              .open(STATIC_CACHE)
              .then((cache) => {
                cache.put(request, copyForRoute);
                cache.put(APP_SHELL_KEY, copyForShell);
              })
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ||
              caches.match(APP_SHELL_KEY).then((shell) => shell || caches.match("/login") || caches.match("/"))
          )
        )
    );
    return;
  }

  // Assets estáticos imutáveis (/assets/* com hash Vite, /icons/*, /imgs/*, /bandeiras/*): Cache-First
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/imgs/") ||
    url.pathname.startsWith("/bandeiras/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
