// Strekikoner og hvilket ikon og hvilken farge en post får ut fra navnet.

const STREK = {
  oversikt: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  maaned: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18M8 14h3M8 17.5h6"/>',
  lonn: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.7"/><path d="M6 12h.01M18 12h.01"/>',
  lan: '<path d="M3 9.5 12 4l9 5.5zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18"/>',
  sparing: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  historikk: '<path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3 8.5M3 3.5v5h5M12 7.5V12l3 2"/>',
  innstillinger: '<path d="M4 6h9M19 6h1M4 12h2M12 12h8M4 18h7M17 18h3"/><circle cx="16" cy="6" r="2.4"/><circle cx="9" cy="12" r="2.4"/><circle cx="14" cy="18" r="2.4"/>',
  hus: '<path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>',
  strom: '<path d="M13 2.5 5 13.5h6L10 21.5l9-12h-6.5z"/>',
  skjold: '<path d="M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.500V6z"/>',
  mobil: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.500h2"/>',
  trening: '<path d="M6.5 7v10M17.5 7v10M3.5 9.500v5M20.5 9.500v5M6.5 12h11"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.500a9.5 9.5 0 0 1 13 0M8.7 16a5 5 0 0 1 6.6 0M12 19.500h.01"/>',
  kopi: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v11h14V9M10 13h4"/>',
  eksport: '<path d="M12 3.500v11M7.5 10.5 12 15l4.5-4.500M4 19.500h16"/>',
  qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.500v2.500M20.5 14v3M14 20.500h3M20.5 20.500h.01"/>',
  prosent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.7"/><circle cx="17" cy="17" r="2.7"/>',
  merke: '<path d="M3.5 3.500H12l8.5 8.5-8.5 8.500L3.5 12z"/><circle cx="8" cy="8" r="1.3"/>',
  varsel: '<path d="M12 3.5 22 20.500H2zM12 10v4.500M12 17.500h.01"/>',
  pluss: '<path d="M12 5v14M5 12h14"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M18.7 5.300l-1.4 1.400M6.7 17.300l-1.4 1.4"/>',
  graf: '<path d="M3 17.5 9 11l4 4 8-9M15 6h6v6"/>',
  mynt: '<circle cx="12" cy="12" r="9"/><path d="M9.5 7.500v9M9.5 7.500h3.700a2.2 2.2 0 0 1 0 4.500H9.500h4.200a2.2 2.2 0 0 1 0 4.500H9.5"/>',
  kurv: '<path d="M2.5 4h3l2.3 11h10.500l2.2-8H6.5"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
  bil: '<path d="M4 16.500v-4l2-6h12l2 6v4zM4 12.500h16M7 16.500v2M17 16.500v2"/>',
  hjerte: '<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11z"/>',
  fly: '<path d="m21 3-8.5 18-2.5-7.500L3 11zM10 13.5 21 3"/>',
  endre: '<path d="M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19z"/>',
  slett: '<path d="M4 6.5h16M9 6.5V4h6v2.5M6.5 6.5 7.5 20h9l1-13.5M10.5 10.5v6M13.5 10.5v6"/>',
  mer: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  klokke: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  bytte: '<path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/>',
  gjenta: '<path d="M4 11a8 8 0 0 1 13.7-4.700L20 8.500M20 4v4.500h-4.500M20 13a8 8 0 0 1-13.7 4.700L4 15.500M4 20v-4.500h4.5"/>',
  klaer: '<path d="M8.5 3.500 3 6.500l2 4 2.500-1V20.500h9V9.500l2.5 1 2-4-5.500-3a3.500 3.500 0 0 1-7 0z"/>',
  kredittkort: '<rect x="2.5" y="5" width="19" height="14" rx="2.500"/><path d="M2.5 9.500h19M6 15h4"/>',
  boks: '<path d="M12 3 20.5 7.500v9L12 21l-8.500-4.500v-9zM3.5 7.500 12 12l8.500-4.500M12 12v9"/>',
  hake: '<path d="M4.5 12.5 10 18 19.5 6.5"/>',
};

/** SVG fra faste strenger i koden. Bruk aldri tekst fra brukeren her. */
export function svg(kode) {
  const mal = document.createElement("template");
  mal.innerHTML = kode;
  return mal.content.firstElementChild;
}

export const ikon = (navn) => svg(`<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">${STREK[navn]}</svg>`);

/** Farget ikonflis. Fargen er en av `f-`-klassene i stil.css. */
export function kule(navn, farge) {
  const node = document.createElement("span");
  node.className = farge ? `kule f-${farge}` : "kule";
  node.append(ikon(navn));
  return node;
}

// Standardkategoriene: eget ikon og egen farge til hver.
const KATEGORIER = {
  "bolig": ["hus", "faste"], "mat og dagligvarer": ["kurv", "store"], "transport": ["bil", "blaa"],
  "abonnementer": ["gjenta", "sparing"], "forsikring": ["skjold", "igjen"],
  "klær og personlig": ["klaer", "lilla"], "helse": ["hjerte", "rosa"], "fritid": ["sol", "gul"],
  "gjeld": ["kredittkort", "minus"], "annet": ["boks", "graa"], "uten kategori": ["merke", "graa"],
};
const EGNE = ["lilla", "igjen", "store", "rosa", "blaa", "gul", "sparing", "faste"];

// Rekkefølgen teller: «Mobil» må finnes før «bil».
const NAVN = [
  [/mobil|telefon/i, "mobil", "sparing"], [/internett|bredb|wifi|nett/i, "wifi", "igjen"],
  [/str[øo]m|energi/i, "strom", "store"], [/forsikring|buffer/i, "skjold", "igjen"],
  [/bil|dekk|drivstoff|bensin|transport|parkering|kj[øo]r|buss|tog/i, "bil", "blaa"],
  [/bolig|husleie|leie|bsu|\bhus/i, "hus", "faste"], [/reise|ferie|\bfly|hotell|\btur/i, "fly", "igjen"],
  [/trening|sport/i, "trening", "sparing"], [/\bmat|dagligvare|restaurant/i, "kurv", "store"],
  [/helse|lege|tann|medisin|brille|optiker/i, "hjerte", "rosa"], [/fond|aksje|invest/i, "graf", "igjen"],
  [/krypto|bitcoin/i, "mynt", "store"], [/l[åa]n(?!d)/i, "lan", "blaa"], [/spar/i, "sparing", "sparing"],
  [/jobb|l[øo]nn|inntekt/i, "lonn", "igjen"], [/fritid|underholdning/i, "sol", "gul"],
  [/kl[æe]r|\bsko\b|zalando/i, "klaer", "lilla"], [/kreditt|gjeld|avbetaling/i, "kredittkort", "minus"],
  [/abonnement|spotify|netflix|musikk/i, "gjenta", "sparing"],
];

/** [ikon, farge] for en post. Det første navnet som gir treff, bestemmer. */
export function utseende(...navn) {
  for (const n of navn) {
    const kategori = n && KATEGORIER[n.toLowerCase()];
    if (kategori) return kategori;
    const treff = n && NAVN.find(([m]) => m.test(n));
    if (treff) return treff.slice(1);
  }
  return ["merke", "faste"];
}

/** Som `utseende`, men en kategori brukeren har laget selv, får en fast farge ut fra navnet. */
export function kategoriutseende(navn) {
  const [ikonnavn, farge] = utseende(navn);
  if (ikonnavn !== "merke" || farge !== "faste") return [ikonnavn, farge];
  const sum = [...navn].reduce((s, t) => s * 31 + t.codePointAt(0) & 0xffff, 7);
  return ["merke", EGNE[sum % EGNE.length]];
}
