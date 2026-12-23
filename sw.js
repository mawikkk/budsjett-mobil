// Lagrer hele appen på telefonen, så den virker uten nett.
//
// VERSJON må endres når en fil endres, ellers får telefonen aldri den nye utgaven.
// tests/test_mobilapp.py feiler og oppgir riktig verdi hvis den er glemt.
const VERSJON = "f3388f9f7468";
const PREFIKS = "budsjett-mobil-"; // andre sider på samme github.io-adresse deler mellomlager
const LAGER = PREFIKS + VERSJON;

const FILER = [
  "index.html",
  "manifest.webmanifest",
  "css/stil.css",
  "fonts/cormorant-garamond-latin-500-normal.woff2",
  "fonts/inter-latin-400-normal.woff2",
  "fonts/inter-latin-600-normal.woff2",
  "ikoner/ikon-180.png",
  "ikoner/ikon-192.png",
  "ikoner/ikon-512.png",
  "js/app.js",
  "js/dialog.js",
  "js/dom.js",
  "js/ikoner.js",
  "js/kode.js",
  "js/lager.js",
  "js/regn.js",
  "js/skann.js",
  "js/tredjepart/jsQR.js",
];

const hentAlt = async () => (await caches.open(LAGER))
  .addAll(FILER.map((f) => new Request(f, { cache: "reload" })));

addEventListener("install", (e) => {
  e.waitUntil(hentAlt().then(() => skipWaiting()));
});

addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((navn) => Promise.all(navn
      .filter((n) => n.startsWith(PREFIKS) && n !== LAGER).map((n) => caches.delete(n))))
    .then(() => clients.claim()));
});

addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(registration.scope)) return;
  const navigering = e.request.mode === "navigate";
  const treff = caches.open(LAGER)
    .then((lager) => lager.match(navigering ? "index.html" : e.request, { ignoreSearch: true }));
  e.respondWith(treff.then((svar) => svar ?? fetch(e.request)));
  // En annen app på samme adresse kan ha slettet mellomlageret: hent alt på nytt.
  if (navigering) e.waitUntil(treff.then((svar) => svar ?? hentAlt()).catch(() => {}));
});
