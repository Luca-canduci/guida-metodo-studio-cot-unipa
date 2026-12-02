/**
 * Service Worker della Guida al Metodo di Studio – COT UniPa.
 * Consente l'installazione come app su PC e dispositivi mobili e la consultazione offline.
 */

const CACHE_NAME = "cot-unipa-metodo-v1";

const CORE_PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./src/app.js",
  "./src/components/diagrams.js",
  "./src/services/storageAdapter.js",
  "./src/utils/dashboardSelectors.js",
  "./src/utils/dataService.js",
  "./src/utils/sandboxMode.js",
  "./src/utils/sm2.js",
  "./src/views/dashboardView.js",
  "./src/views/guideView.js",
  "./src/views/toolsView.js",
  "./src/views/trainerView.js",
  "./src/styles/tokens.css",
  "./src/styles/layout.css",
  "./src/styles/components.css",
  "./src/styles/print.css",
  "./src/data/meta.json",
  "./src/data/capitoli.json",
  "./src/data/glossario.json",
  "./src/data/autovalutazione.json",
  "./src/data/flashcards.json",
  "./src/data/quiz.json",
  "./src/data/feynman.json",
  "./src/data/bibliografia.json",
  "./assets/img/icon-192.png",
  "./assets/img/icon-512.png",
  "./assets/img/icon-maskable-512.png",
  "./assets/img/apple-touch-icon.png",
  "./assets/img/loghi-cot-unipa.png",
  "./assets/img/logo-luca-canduci.jpg",
  "./assets/fonts/Montserrat-Regular.ttf",
  "./assets/fonts/Montserrat-SemiBold.ttf",
  "./assets/fonts/Montserrat-Bold.ttf",
  "./assets/fonts/Montserrat-ExtraBold.ttf",
];

const EXTRA_PRECACHE_URLS = [
  "./assets/fonts/Montserrat-Light.ttf",
  "./assets/fonts/Montserrat-LightItalic.ttf",
  "./assets/fonts/Montserrat-Italic.ttf",
  "./assets/fonts/Montserrat-SemiBoldItalic.ttf",
  "./assets/fonts/Montserrat-Black.ttf",
  "./assets/downloads/Modello%20Cornell%20word.docx",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_PRECACHE_URLS);
      await Promise.all(EXTRA_PRECACHE_URLS.map((u) => cache.add(u).catch(() => null)));
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((oldKey) => caches.delete(oldKey)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const reqUrl = new URL(req.url);
  if (reqUrl.origin !== self.location.origin) return;

  const isStaticMedia =
    reqUrl.pathname.endsWith(".ttf") ||
    reqUrl.pathname.endsWith(".png") ||
    reqUrl.pathname.endsWith(".jpg") ||
    reqUrl.pathname.endsWith(".docx");

  if (isStaticMedia) {
    // Cache-first con aggiornamento in background per font, immagini e allegati
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone()).catch(() => null);
        }
        return fresh;
      })
    );
    return;
  }

  // Network-first con fallback su cache per pagine, script, fogli di stile e JSON
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cleanUrl = new URL(req.url);
          cleanUrl.search = "";
          cache.put(cleanUrl.href, fresh.clone()).catch(() => null);
        }
        return fresh;
      } catch {
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === "navigate") {
          const fallbackIndex = await cache.match("./index.html", { ignoreSearch: true });
          if (fallbackIndex) return fallbackIndex;
        }
        return Response.error();
      }
    })
  );
});
