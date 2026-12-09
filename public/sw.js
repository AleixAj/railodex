// Railodex service worker: keeps a copy of what you've seen so the app still opens
// without internet (at a club, a fair or in a basement with no signal).
//
// - Pages: the network first; if it fails, the last copy saved on this device.
// - Next.js files, fonts, icons and photos: the saved copy first (their URLs never change).
// - Server Actions, logins, downloads and the shared page are never stored.
// - RSC requests (moving between pages inside the app) go straight to the network. When
//   that fails, Next.js loads the page the classic way, and that request gets the copy.
//
// Logging out clears the saved pages and photos (see clearOfflineCopies in the app).

const VERSION = "v2";
const STATIC = `railodex-static-${VERSION}`;
const PAGES = "railodex-pages";
const PHOTOS = "railodex-photos";
const OFFLINE = "/offline.html";
const MAX_PHOTOS = 400;
const MAX_PAGES = 150;
const MAX_STATIC = 400;

const NEVER = ["/api/", "/auth/", "/login", "/ver/", "/documento/", "/importar/", "/nueva-contrasena", "/sw.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((cache) => Promise.all([saveOffline(cache), cache.addAll(["/logo.webp", "/icono/192.png"])]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("railodex-static-") && k !== STATIC).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "clear") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]));
  } else if (data.type === "warm" && Array.isArray(data.urls)) {
    event.waitUntil(warm(data.urls));
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  if (request.mode === "navigate" && path === "/login") {
    // Landing on the login page means there's no session: the saved pages are someone's
    // private collection, so they go.
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(PHOTOS)]));
    return;
  }
  if (NEVER.some((p) => path === p || path.startsWith(p))) return;
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (
    path.startsWith("/_next/static/") ||
    path.startsWith("/fonts/") ||
    path.startsWith("/icono/") ||
    path.startsWith("/banderas/") ||
    path.startsWith("/demo/") ||
    path === "/logo.webp"
  ) {
    event.respondWith(cacheFirst(STATIC, request, MAX_STATIC));
    return;
  }
  if (path.startsWith("/foto/")) {
    event.respondWith(cacheFirst(PHOTOS, request, MAX_PHOTOS));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});

// Cloudflare answers /offline.html with a redirect to /offline. A followed redirect can't
// stand in for a page load, so keep a clean copy of the final page under OFFLINE.
async function saveOffline(cache) {
  const res = await fetch(OFFLINE, { cache: "no-cache" });
  if (!res.ok) throw new Error("offline page not available");
  const body = await res.blob();
  await cache.put(
    OFFLINE,
    new Response(body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }),
  );
}

async function cacheFirst(name, request, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    await cache.put(request, res.clone());
    if (max) trim(cache, max);
  }
  return res;
}

async function networkFirst(request) {
  try {
    const res = await fetch(request);
    if (isSavablePage(res)) {
      const cache = await caches.open(PAGES);
      await cache.put(request, res.clone());
      trim(cache, MAX_PAGES);
    }
    return res;
  } catch {
    const cache = await caches.open(PAGES);
    // Next.js answers vary by its own router headers; a plain page load never sends them.
    const saved =
      (await cache.match(request, { ignoreVary: true })) ||
      (await cache.match(request, { ignoreSearch: true, ignoreVary: true }));
    return saved || (await caches.match(OFFLINE)) || Response.error();
  }
}

function isSavablePage(res) {
  return (
    res.ok && !res.redirected && res.type === "basic" && (res.headers.get("content-type") || "").includes("text/html")
  );
}

// Saves the main pages in the background so they open offline even before a first visit,
// with the styles, scripts and fonts they use (the first page load happened before this
// worker was in charge, so those never went through it).
async function warm(urls) {
  const pages = await caches.open(PAGES);
  const assets = new Set();
  for (const href of urls.slice(0, 20)) {
    const url = new URL(href, self.location.origin);
    if (url.origin !== self.location.origin) continue;
    try {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!isSavablePage(res)) continue;
      const html = await res.clone().text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
      await pages.put(url, res);
    } catch {
      return;
    }
  }
  const statics = await caches.open(STATIC);
  for (const path of assets) {
    if (await statics.match(path)) continue;
    try {
      const res = await fetch(path);
      if (res.ok) await statics.put(path, res);
    } catch {
      return;
    }
  }
}

// Oldest entries go first (cache.keys() keeps insertion order).
async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
