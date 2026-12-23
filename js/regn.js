// Reglene telefonen trenger: perioder, hva som er brukt og igjen, og kommende forfall.
//
// Rene funksjoner uten lagring eller visning. Beløp er heltall øre, datoer er ISO-tekst
// («2026-12-28»), som kan sammenlignes direkte. Reglene er de samme som i logic/ på
// PC-en, og tests/test_mobilapp.py kontrollerer at svarene er like.

const DAG_MS = 86400000;
const MAANEDER = { mnd: 1, kvartal: 3, aar: 12 };

const to = (n) => String(n).padStart(2, "0");
export const periodenokkel = (aar, maaned) => `${aar}-${to(maaned)}`;
export const lagDato = (aar, maaned, dag) => `${aar}-${to(maaned)}-${to(dag)}`;
const deler = (iso) => iso.split("-").map(Number);

export function plussDager(iso, antall) {
  const [aar, maaned, dag] = deler(iso);
  return new Date(Date.UTC(aar, maaned - 1, dag) + antall * DAG_MS).toISOString().slice(0, 10);
}

export function skiftMaaned(aar, maaned, delta) {
  const total = aar * 12 + maaned - 1 + delta;
  return [Math.floor(total / 12), (total % 12) + 1];
}

/** Måneden perioden er oppkalt etter: den lønna utbetales i, eller den lønna brukes i. */
export const navnemaaned = (aar, maaned, { lonningsdag, navngiving }) =>
  (navngiving === "brukes" || lonningsdag <= 1 ? [aar, maaned] : skiftMaaned(aar, maaned, -1));

/** Dager måneden ikke har, klemmes til den siste. */
export function dagIMaaned(aar, maaned, dag) {
  const siste = new Date(Date.UTC(aar, maaned, 0)).getUTCDate();
  return lagDato(aar, maaned, Math.min(dag, siste));
}

export function gyldigDato(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [aar, maaned, dag] = deler(iso);
  return maaned >= 1 && maaned <= 12 && dag >= 1 && dagIMaaned(aar, maaned, dag) === iso;
}

// ---- Røde dager og lønnsperiode ------------------------------------------- //

function paaskedag(aar) {
  const a = aar % 19, b = Math.floor(aar / 100), c = aar % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return lagDato(aar, Math.floor(n / 31), (n % 31) + 1);
}

export function erVirkedag(iso) {
  const [aar, maaned, dag] = deler(iso);
  const ukedag = new Date(Date.UTC(aar, maaned - 1, dag)).getUTCDay();
  if (ukedag === 0 || ukedag === 6) return false;
  if (["01-01", "05-01", "05-17", "12-25", "12-26"].includes(iso.slice(5))) return false;
  const paaske = paaskedag(aar);
  return ![-3, -2, 1, 39, 50].some((n) => plussDager(paaske, n) === iso);
}

/** Dagen lønna kommer: lønningsdagen, eller første virkedag etter. */
export function lonningsdato(aar, maaned, lonningsdag) {
  let d = dagIMaaned(aar, maaned, lonningsdag);
  while (!erVirkedag(d)) d = plussDager(d, 1);
  return d;
}

/** Fra lønningsdagen måneden før til dagen før lønningsdagen. Dag 1 er kalendermåned. */
export function periode(aar, maaned, lonningsdag) {
  if (lonningsdag <= 1) return [lagDato(aar, maaned, 1), dagIMaaned(aar, maaned, 31)];
  return [lonningsdato(...skiftMaaned(aar, maaned, -1), lonningsdag),
    plussDager(lonningsdato(aar, maaned, lonningsdag), -1)];
}

export function periodeForDato(iso, lonningsdag) {
  const [aar, maaned] = deler(iso);
  if (lonningsdag <= 1) return [aar, maaned];
  for (const delta of [-1, 0]) {
    const p = skiftMaaned(aar, maaned, delta);
    if (iso < lonningsdato(...p, lonningsdag)) return p;
  }
  return skiftMaaned(aar, maaned, 1);
}

/** Neste dag lønna kommer, og hvor mange dager det er til. I dag teller med. */
export function nesteLonn(iso, lonningsdag) {
  const [aar, maaned] = deler(iso);
  // Lønna for måneden før kan være flyttet inn i denne av en helg.
  const dato = [-1, 0, 1].map((n) => lonningsdato(...skiftMaaned(aar, maaned, n), lonningsdag))
    .find((d) => d >= iso);
  return { dato, dager: Math.round((Date.parse(dato) - Date.parse(iso)) / DAG_MS) };
}

// ---- Beløp per periode ---------------------------------------------------- //

/** Beløpet for en periode: justert for akkurat den, ellers det vanlige. */
const forPeriode = (vanlig, justert, nokkel) => justert?.[nokkel] ?? vanlig;

export const lonnForPeriode = (lonn, nokkel) => forPeriode(lonn.vanlig, lonn.perioder, nokkel);
export const fastForPeriode = (u, nokkel) => forPeriode(u.belop_ore, u.justert, nokkel);

function delt(ore, n) {
  const ned = Math.floor(ore / n), rest = (ore % n) * 2;
  return rest > n || (rest === n && ned % 2) ? ned + 1 : ned; // som round() i Python
}

/** Abonnementets andel av perioden. Fordelingen starter ett intervall før første trekk. */
export function abonnementForPeriode(a, aar, maaned, lonningsdag) {
  const n = MAANEDER[a.intervall];
  const [startAar, startMaaned] = periodeForDato(a.fornyelsesdato, lonningsdag);
  return (startAar - aar) * 12 + startMaaned - maaned >= n ? 0 : delt(a.belop_ore, n);
}

const SPAREMERKE = "Sparing: ";

/** Eldre koder og data hadde sparingen blant de faste utgiftene. Saldo og mål er ikke kjent der. */
export function skillUtSparing(faste) {
  const erSparing = (u) => u.navn.startsWith(SPAREMERKE) && u.navn.length > SPAREMERKE.length;
  return {
    faste: faste.filter((u) => !erSparing(u)),
    sparing: faste.filter(erSparing).map(({ navn, belop_ore, justert }) => ({
      navn: navn.slice(SPAREMERKE.length), belop_ore, justert, saldo_ore: null, mal_ore: null, saldo_dato: null, innskudd: [],
    })),
  };
}

const sum = (liste, belop) => liste.reduce((s, x) => s + belop(x), 0);

// Innskudd med `id` er ført på telefonen. De uten kommer fra PC-en og er alt med i saldo_ore.

/** Saldoen fra PC-en og det som er satt inn på telefonen etterpå. */
export const saldo = (p) => p.saldo_ore + sum(p.innskudd.filter((i) => i.id), (i) => i.belop_ore);

/** Andelen av målet som er spart, fra 0 til 1. */
export const fremdrift = (p) => (p.mal_ore <= 0 ? 1 : Math.min(saldo(p) / p.mal_ore, 1));

/** Det som går til potten i perioden: faktiske innskudd, ellers det planlagte. */
export function innskuddForPeriode(p, aar, maaned, lonningsdag) {
  const [fra, til] = periode(aar, maaned, lonningsdag);
  const poster = p.innskudd.filter((i) => fra <= i.dato && i.dato <= til)
    .sort((a, b) => b.dato.localeCompare(a.dato));
  const faktisk = poster.length > 0;
  return { faktisk, poster,
    belop_ore: faktisk ? sum(poster, (i) => i.belop_ore) : fastForPeriode(p, periodenokkel(aar, maaned)) };
}

const sammePott = (a, b) => (a.nr && b.nr ? a.nr === b.nr : a.navn === b.navn);

/** Pottene fra en ny kode, med innskuddene som er ført på telefonen. Et innskudd som også er
 * ført på PC-en, med samme dato og beløp, er da med derfra og telles ikke to ganger. */
export const flettPotter = (gamle, nye) => nye.map((ny) => {
  const gammel = gamle.find((p) => sammePott(p, ny));
  const fraPc = ny.innskudd.filter((i) => !i.id);
  const egne = new Map([...(gammel?.innskudd ?? []), ...ny.innskudd].filter((i) => i.id).map((i) => [i.id, i]));
  const ledige = [...fraPc];
  const beholdt = [...egne.values()].filter((i) => {
    const treff = ledige.findIndex((x) => x.dato === i.dato && x.belop_ore === i.belop_ore);
    if (treff >= 0) ledige.splice(treff, 1);
    return treff < 0;
  });
  return { ...ny, innskudd: [...fraPc, ...beholdt] };
});

/** Potter med innskudd fra telefonen som ikke finnes i den nye koden. */
export const potterSomForsvinner = (gamle, nye) => gamle.filter((p) =>
  p.innskudd.some((i) => i.id) && !nye.some((ny) => sammePott(p, ny)));

/** Månedsoversikten. `data` er { lonningsdag, lonn, faste, abonnementer, sparing, store, utgifter }.
 * `store` er større utgifter fra PC-en; `brukt` og `utgifter` er bare det som er ført på telefonen. */
export function oversikt(data, aar, maaned) {
  const nokkel = periodenokkel(aar, maaned);
  const [fra, til] = periode(aar, maaned, data.lonningsdag);
  const iPerioden = (liste) => liste.filter((u) => fra <= u.dato && u.dato <= til)
    .sort((a, b) => b.dato.localeCompare(a.dato));
  const utgifter = iPerioden(data.utgifter), storePoster = iPerioden(data.store);
  const lonn = lonnForPeriode(data.lonn, nokkel);
  const faste = sum(data.faste, (u) => fastForPeriode(u, nokkel));
  const abonnementer = sum(data.abonnementer,
    (a) => abonnementForPeriode(a, aar, maaned, data.lonningsdag));
  const sparing = sum(data.sparing, (p) => innskuddForPeriode(p, aar, maaned, data.lonningsdag).belop_ore);
  const store = sum(storePoster, (u) => u.belop_ore);
  const brukt = sum(utgifter, (u) => u.belop_ore);
  const perKategori = new Map();
  for (const u of utgifter) {
    perKategori.set(u.kategori, (perKategori.get(u.kategori) ?? 0) + u.belop_ore);
  }
  return {
    fra, til, utgifter, lonn, faste, abonnementer, sparing, store, storePoster, brukt,
    igjen: lonn - faste - abonnementer - sparing - store - brukt,
    kategorier: [...perKategori].sort((a, b) => b[1] - a[1]),
  };
}

/** Utgiftene på tvers av perioder, nyeste periode først: { aar, maaned, sum, utgifter }[]. */
export function utgifterPerPeriode(data, antall) {
  const grupper = new Map();
  const sortert = [...data.utgifter].sort((a, b) => b.dato.localeCompare(a.dato));
  for (const u of sortert) {
    const [aar, maaned] = periodeForDato(u.dato, data.lonningsdag);
    const nokkel = periodenokkel(aar, maaned);
    // En påbegynt periode tas med i sin helhet, så summen alltid stemmer.
    if (!grupper.has(nokkel)) {
      if ([...grupper.values()].reduce((n, g) => n + g.utgifter.length, 0) >= antall) break;
      grupper.set(nokkel, { aar, maaned, sum: 0, utgifter: [] });
    }
    const g = grupper.get(nokkel);
    g.sum += u.belop_ore;
    g.utgifter.push(u);
  }
  return [...grupper.values()];
}

/** Trekk fra og med `fra` til og med `til`, sortert på dato. Trekk på 0 kr utelates. */
export function kommendeForfall(data, fra, til) {
  const forfall = [];
  let [aar, maaned] = deler(fra);
  while (periodenokkel(aar, maaned) <= til.slice(0, 7)) {
    for (const u of data.faste) {
      const dato = dagIMaaned(aar, maaned, u.dag);
      const belop = fastForPeriode(u, periodenokkel(...periodeForDato(dato, data.lonningsdag)));
      forfall.push({ dato, navn: u.navn, belop_ore: belop });
    }
    for (const a of data.abonnementer) {
      const [startAar, startMaaned, dag] = deler(a.fornyelsesdato);
      const siden = (aar - startAar) * 12 + maaned - startMaaned;
      if (siden >= 0 && siden % MAANEDER[a.intervall] === 0) {
        forfall.push({ dato: dagIMaaned(aar, maaned, dag), navn: a.navn, belop_ore: a.belop_ore });
      }
    }
    [aar, maaned] = skiftMaaned(aar, maaned, 1);
  }
  return forfall.filter((f) => fra <= f.dato && f.dato <= til && f.belop_ore)
    .sort((a, b) => a.dato.localeCompare(b.dato) || a.navn.localeCompare(b.navn, "nb"));
}

// ---- Beløp som tekst ------------------------------------------------------ //

/** «1 250,50 kr» -> 125050. Kaster feil med norsk melding. Regner aldri med desimaltall. */
export function tilOre(tekst) {
  const m = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(tekst.replace(/\s|kr$/gi, ""));
  if (!m) throw new Error("Skriv et beløp, for eksempel 1 250,50.");
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function tilFelt(ore) {
  const kroner = String(Math.floor(ore / 100));
  return ore % 100 ? `${kroner},${to(ore % 100)}` : kroner;
}

export function formaterKr(ore) {
  const [kroner, rest] = tilFelt(Math.abs(ore)).split(",");
  const heltall = kroner.replace(/\B(?=(\d{3})+$)/g, " ");
  return `${ore < 0 ? "-" : ""}${heltall}${rest ? `,${rest}` : ""} kr`;
}
