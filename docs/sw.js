// Keeps a copy of the app on the phone so it opens without internet.
// Change VERSION whenever any file in this folder changes, or phones keep the old one.
const PREFIX = "weekly-budget-";
const VERSION = PREFIX + "2";
const FILES = ["./", "style.css", "app.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) =>
    cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith(PREFIX) && name !== VERSION).map((name) => caches.delete(name)))));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // other pages and files, such as the Android download, come straight from the internet
  const isApp = new URL(event.request.url).pathname === new URL(self.registration.scope).pathname;
  if (event.request.mode === "navigate" && !isApp) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => {
    const page = event.request.mode === "navigate" ? "./" : event.request;
    return (await cache.match(page, { ignoreSearch: true })) || fetch(event.request);
  }));
});
