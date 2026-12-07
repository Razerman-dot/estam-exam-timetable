// Offline support. Pages and data load from the network first, so students always get
// the newest timetable when they're online. The saved copy is only used when they're offline.
const CACHE = "estam-exams-v11";
const CORE = ["/", "/timetable", "/landing.js", "/redirect.js", "/styles.css", "/app.js", "/theme.js", "/core.js", "/data.js", "/courses.js", "/logo.png", "/seal.png", "/manifest.webmanifest", "/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Calendar feeds and the API always go to the network.
  if (url.origin === location.origin && (url.pathname.startsWith("/cal/") || url.pathname.startsWith("/api/"))) return;

  // Google Fonts: cache first, they never change.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    })));
    return;
  }

  if (url.origin !== location.origin) return;

  // Same-origin: network first, fall back to the saved copy.
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok && !res.redirected) {
        const copy = res.clone();
        const key = req.mode === "navigate" ? url.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") : req;
        caches.open(CACHE).then((c) => c.put(key, copy));
      }
      return res;
    }).catch(() => req.mode === "navigate"
      ? caches.match(url.pathname.replace(/\.html$/, "").replace(/\/index$/, "/"), { ignoreSearch: true }).then((hit) => hit || caches.match("/timetable"))
      : caches.match(req, { ignoreSearch: true }))
  );
});
