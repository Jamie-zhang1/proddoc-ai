const CACHE_NAME = "proddoc-ai-rebuild-3";
const prefix = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const STATIC_ASSETS = [
  "/",
  "/workspace",
  "/templates",
  "/history",
  "/settings",
  "/editor",
].map(path => prefix + (path === "/" && prefix ? "" : path));

// Install: pre-cache shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k.startsWith("proddoc-ai-") && k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch: network-first for API, cache-first for static
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET
  if (request.method !== "GET") return;

  if(url.origin!==location.origin||!url.pathname.startsWith(prefix + "/")||url.pathname.startsWith(prefix + "/api/")||request.headers.get("rsc")==="1")return;
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){
        const copy=response.clone();
        void caches.open(CACHE_NAME).then(cache=>cache.put(url.pathname,copy));
      }
      return response;
    }).catch(async()=>await caches.match(url.pathname)||new Response("暂时离线，请恢复网络后重试。",{status:503})));
    return;
  }

  // Cache only immutable assets and icons.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
        }
        return response;
      });
    })
  );
});

// Notify clients when offline
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }
});
