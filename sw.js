const CACHE = "hanja-pass-v1";
const ASSETS = [
  "./", "./index.html", "./css/app.css",
  "./js/core.js", "./js/write.js", "./js/views.js", "./js/exam.js",
  "./data/aw.json", "./data/gj.json", "./data/words.json", "./data/pairs.json",
  "./data/idioms.json", "./data/yakja.json", "./data/exams/index.json",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        if (res.ok && (url.pathname.endsWith(".json") || url.pathname.endsWith(".js") || url.pathname.endsWith(".css"))) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match("./index.html"));
    })
  );
});
