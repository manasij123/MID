/* MID service worker: makes the site installable as an app (PWA) and lets it open without internet.
   Only this site's own files are handled, always from the network first (so a new version shows at once),
   with the last copy as a fallback when offline. Requests to other sites — the Supabase server (sign-in,
   data), fonts, libraries — are never touched, so the sign-in stays exactly as the Supabase library keeps it. */
const CACHE = "mid-app-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
