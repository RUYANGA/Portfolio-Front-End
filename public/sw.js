const OFFLINE_URL = "/offline.html";
const SHELL_CACHE = "merci-shell-v5";
const PAGE_CACHE = "merci-pages-v5";
const ASSET_CACHE = "merci-assets-v5";
const DATA_CACHE = "merci-data-v5";

const SENSITIVE = /\/auth\/|\/analytics\/|\/assistant\/|\/preview|\/overview|\/messages|\/bookings|\/visit/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      await Promise.allSettled([
        shell.add(new Request(OFFLINE_URL, { cache: "reload" })),
        shell.add(new Request("/", { cache: "reload" })),
      ]);
      const routes = await fetch("/offline-routes.json", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null);
      const pages = await caches.open(PAGE_CACHE);
      await Promise.allSettled((routes?.paths || []).map((path) => pages.add(new Request(path, { cache: "reload" }))));
    })(),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => ![SHELL_CACHE, PAGE_CACHE, ASSET_CACHE, DATA_CACHE].includes(key)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "CLEAR_OFFLINE") event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))));
});

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

async function cacheFirst(request, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      await cache.put(request, fresh.clone());
      trim(name, max);
    }
    return fresh;
  } catch {
    return Response.error();
  }
}

async function staleWhileRevalidate(request, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((fresh) => {
      if (fresh.ok) {
        cache.put(request, fresh.clone()).then(() => trim(name, max));
      }
      return fresh;
    })
    .catch(() => null);
  if (hit) return hit;
  const fresh = await network;
  return fresh || Response.error();
}

// Pages: always the live version, so admin edits show on the very next visit. The saved copy is
// only used offline, or when the network hasn't answered within PAGE_TIMEOUT_MS.
const PAGE_TIMEOUT_MS = 4000;

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  const network = fetch(request).then((fresh) => {
    if (fresh.ok) cache.put(request, fresh.clone()).then(() => trim(PAGE_CACHE, 100));
    return fresh;
  });
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), PAGE_TIMEOUT_MS));
  try {
    const fresh = await Promise.race([network, timeout]);
    if (fresh) return fresh.ok ? fresh : (await cache.match(request)) || fresh; // e.g. a 502 mid-deploy
    // Slow network: the saved copy now, if there is one; otherwise keep waiting for the network.
    return (await cache.match(request)) || (await network);
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw new Error("offline");
  }
}

async function networkFirst(request, name, max) {
  const cache = await caches.open(name);
  const network = fetch(request)
    .then((fresh) => {
      if (fresh.ok) {
        cache.put(request, fresh.clone()).then(() => trim(name, max));
      }
      return fresh;
    })
    .catch(() => null);
  const fresh = await network;
  if (fresh && fresh.ok) return fresh;
  const hit = await cache.match(request);
  return hit || fresh || Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(
      networkFirstPage(request).catch(async () => {
        const shellCache = await caches.open(SHELL_CACHE);
        const shell = (await shellCache.match("/")) || (await shellCache.match(OFFLINE_URL));
        return shell || (await caches.match(OFFLINE_URL)) || Response.error();
      }),
    );
    return;
  }

  if (url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/_next/image"))) {
    event.respondWith(cacheFirst(request, ASSET_CACHE, 300).catch(() => caches.match(request)));
    return;
  }

  if (request.destination === "image" || request.destination === "font") {
    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE, 300));
    return;
  }

  if (url.origin === self.location.origin && url.pathname.startsWith("/admin-api/")) {
    const safe = !SENSITIVE.test(url.pathname);
    event.respondWith((safe ? networkFirst(request, DATA_CACHE, 100) : fetch(request)).catch(() => Response.error()));
    return;
  }

  if (request.destination === "script" || request.destination === "style") {
    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE, 300));
    return;
  }
});
