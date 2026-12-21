// Lagrer hele appen på telefonen, så den virker uten nett.
//
// VERSJON må endres når en fil endres, ellers får telefonen aldri den nye utgaven.
// tests/test_mobilapp.py feiler og oppgir riktig verdi hvis den er glemt.
const VERSJON = "bc2cfaafd74f";
const PREFIKS = "budsjett-mobil-"; // andre sider på samme github.io-adresse deler mellomlager
const LAGER = PREFIKS + VERSJON;

const FILER = [
  "index.html",
  "manifest.webmanifest",
  "css/stil.css",
  "ikoner/ikon-180.png",
  "ikoner/ikon-192.png",
  "ikoner/ikon-512.png",
  "js/app.js",
  "js/dialog.js",
  "js/dom.js",
  "js/kode.js",
  "js/lager.js",
  "js/regn.js",
  "js/skann.js",
  "js/tredjepart/jsQR.js",
];

addEventListener("install", (e) => {
  e.waitUntil(caches.open(LAGER)
    .then((lager) => lager.addAll(FILER.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => skipWaiting()));
});

addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((navn) => Promise.all(navn
      .filter((n) => n.startsWith(PREFIKS) && n !== LAGER).map((n) => caches.delete(n))))
    .then(() => clients.claim()));
});

addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const lager = await caches.open(LAGER);
    const treff = await lager.match(e.request.mode === "navigate" ? "index.html" : e.request,
      { ignoreSearch: true });
    return treff ?? fetch(e.request);
  })());
});
