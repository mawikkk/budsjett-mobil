// Telefonappen: fire sider over dataene i IndexedDB. Reglene ligger i regn.js.

import { bekreft, skjemadialog, visningsdialog } from "./dialog.js";
import { el, kortDato, langDato, maanedsnavn } from "./dom.js";
import { ikon, kategoriutseende, kule, utseende } from "./ikoner.js";
import { lagKode, lesKode } from "./kode.js";
import * as lager from "./lager.js";
import * as regn from "./regn.js";
import { skannKode } from "./skann.js";

const SIDER = [
  { id: "oversikt", navn: "Oversikt", ikon: "oversikt", tegn: tegnOversikt },
  { id: "utgifter", navn: "Utgifter", ikon: "kurv", tegn: tegnUtgifter },
  { id: "faste", navn: "Faste", ikon: "hus", tegn: tegnFaste },
  { id: "innstillinger", navn: "Innstillinger", ikon: "innstillinger", tegn: tegnInnstillinger },
];
const KATEGORIER = ["Bolig", "Mat og dagligvarer", "Transport", "Abonnementer", "Forsikring",
  "Klær og personlig", "Helse", "Fritid", "Gjeld", "Annet"];
const INTERVALL = [["mnd", "Månedlig"], ["kvartal", "Kvartalsvis"], ["aar", "Årlig"]];
const FORFALL_DAGER = 14;
const SISTE_UTGIFTER = 30;

const innhold = document.getElementById("innhold");
const meny = document.getElementById("meny");
let data;
let visAlle = false; // alle utgiftene, ikke bare de siste
let valgt = null; // [år, måned], eller null for inneværende periode

function idag() {
  const d = new Date();
  return regn.lagDato(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
const naa = () => regn.periodeForDato(idag(), data.lonningsdag);
const aktivPeriode = () => valgt ?? naa();
const erNaa = () => String(aktivPeriode()) === String(naa());
const aktivSide = () => SIDER.find((s) => `#${s.id}` === location.hash) ?? SIDER[0];
const kr = regn.formaterKr;

// ---- Redigering ----------------------------------------------------------- //

/** Tolker skjemaet felt for felt og samler feilene, slik dialogen forventer. */
function tolk(verdier, regler) {
  const svar = {}, felt = {};
  for (const [navn, regel] of Object.entries(regler)) {
    try {
      svar[navn] = regel(String(verdier[navn] ?? "").trim());
    } catch (feil) {
      felt[navn] = feil.message;
    }
  }
  if (Object.keys(felt).length) {
    throw Object.assign(new Error("Rett feltene som er merket."), { felt });
  }
  return svar;
}

const tekst = (v) => v;
const valgfri = (v) => v || null;
const dato = (v) => {
  if (!regn.gyldigDato(v)) throw new Error("Velg en dato.");
  return v;
};
const dag = (v) => {
  if (!/^\d{1,2}$/.test(v) || v < 1 || v > 31) throw new Error("Skriv en dag fra 1 til 31.");
  return Number(v);
};

async function last() {
  data = await lager.lesAlt();
  tegn();
}

async function rediger(valg) {
  if (await skjemadialog(valg)) await last();
}

async function fjern(liste, post, navn) {
  if (await bekreft({
    tittel: `Slette ${navn}?`, tekst: "Dette kan ikke angres.", knapp: "Slett",
    utfor: () => lager.slett(liste, post.id),
  })) await last();
}

const NAVN = { navn: "navn", etikett: "Navn" };
const BELOP = { navn: "belop", etikett: "Beløp", type: "tall" };
const periodenavn = (aar, maaned) => maanedsnavn(...regn.navnemaaned(aar, maaned, data));
const datospenn = ([fra, til]) => `${kortDato(fra)} – ${kortDato(til)}`;
const maanedstekst = () =>
  `${periodenavn(...aktivPeriode()).toLowerCase()} (${datospenn(regn.periode(...aktivPeriode(), data.lonningsdag))})`;
const periodefelt = (hjelp) => ({
  navn: "periode", etikett: `Beløp bare i ${maanedstekst()}`, type: "tall", valgfri: true, hjelp,
});

function kategorifelt() {
  const brukte = [...data.faste, ...data.abonnementer, ...data.utgifter].map((p) => p.kategori);
  const alle = [...new Set([...KATEGORIER, ...brukte.filter(Boolean)])];
  return {
    navn: "kategori", etikett: "Kategori", type: "valg", valgfri: true,
    valg: [["", "Uten kategori"], ...alle.map((k) => [k, k])],
  };
}

/** Beløp justert for perioden som vises: tomt felt fjerner justeringen. */
function medPeriode(perioder, ore) {
  const ny = { ...perioder };
  const nokkel = regn.periodenokkel(...aktivPeriode());
  if (ore === null) delete ny[nokkel];
  else ny[nokkel] = ore;
  return ny;
}
const periodeverdi = (perioder) => {
  const ore = perioder?.[regn.periodenokkel(...aktivPeriode())];
  return ore === undefined ? "" : regn.tilFelt(ore);
};
const valgfrittBelop = (v) => (v ? regn.tilOre(v) : null);

function redigerUtgift(u) {
  const [fra, til] = regn.periode(...aktivPeriode(), data.lonningsdag);
  // Utgifter-fanen har ingen valgt måned, så der er det alltid dagen i dag.
  const iMaaneden = aktivSide().id !== "oversikt" || (fra <= idag() && idag() <= til);
  const standard = iMaaneden ? idag() : fra;
  return rediger({
    tittel: u ? "Endre utgift" : "Ny utgift",
    felter: [BELOP, { navn: "notat", etikett: "Hva", valgfri: true }, kategorifelt(),
      { navn: "dato", etikett: "Dato", type: "dato" }],
    verdier: u ? { ...u, belop: regn.tilFelt(u.belop_ore) } : { dato: standard },
    lagre: (v) => {
      const t = tolk(v, { belop: regn.tilOre, notat: valgfri, kategori: valgfri, dato });
      return lager.lagre("utgifter", {
        ...(u && { id: u.id }), dato: t.dato, belop_ore: t.belop, notat: t.notat, kategori: t.kategori,
      });
    },
  });
}

function redigerFast(u) {
  return rediger({
    tittel: u ? "Endre fast utgift" : "Ny fast utgift",
    felter: [NAVN, BELOP, periodefelt("La stå tomt for å bruke det vanlige beløpet."),
      { navn: "dag", etikett: "Forfaller den", type: "tall", hjelp: "Dag i måneden, 1–31." }, kategorifelt()],
    verdier: u ? { ...u, belop: regn.tilFelt(u.belop_ore), periode: periodeverdi(u.justert) } : {},
    lagre: (v) => {
      const t = tolk(v, { navn: tekst, belop: regn.tilOre, periode: valgfrittBelop, dag, kategori: valgfri });
      return lager.lagre("faste", {
        ...(u && { id: u.id }), navn: t.navn, belop_ore: t.belop, dag: t.dag, kategori: t.kategori,
        justert: medPeriode(u?.justert, t.periode),
      });
    },
  });
}

function redigerAbonnement(a) {
  return rediger({
    tittel: a ? "Endre abonnement" : "Nytt abonnement",
    felter: [NAVN, BELOP, { navn: "intervall", etikett: "Intervall", type: "valg", valg: INTERVALL },
      { navn: "fornyelsesdato", etikett: "Fornyelsesdato", type: "dato" }, kategorifelt()],
    verdier: a ? { ...a, belop: regn.tilFelt(a.belop_ore) } : { intervall: "mnd", fornyelsesdato: idag() },
    lagre: (v) => {
      const t = tolk(v, { navn: tekst, belop: regn.tilOre, intervall: tekst, fornyelsesdato: dato, kategori: valgfri });
      return lager.lagre("abonnementer", {
        ...(a && { id: a.id }), navn: t.navn, belop_ore: t.belop, intervall: t.intervall,
        fornyelsesdato: t.fornyelsesdato, kategori: t.kategori,
      });
    },
  });
}

const redigerLonn = () => rediger({
  tittel: "Lønn etter skatt",
  felter: [
    { navn: "vanlig", etikett: "Vanlig lønn per måned", type: "tall" },
    periodefelt("Lønna du får når perioden starter. La stå tomt for å bruke den vanlige."),
    {
      navn: "lonningsdag", etikett: "Lønningsdag", type: "tall",
      hjelp: "Dag i måneden. Måneden regnes fra lønn til lønn, og lønna kommer første virkedag etter helg og røde dager. 1 gir vanlig kalendermåned.",
    },
  ],
  verdier: {
    vanlig: data.lonn.vanlig ? regn.tilFelt(data.lonn.vanlig) : "",
    periode: periodeverdi(data.lonn.perioder), lonningsdag: data.lonningsdag,
  },
  lagre: (v) => {
    const t = tolk(v, { vanlig: regn.tilOre, periode: valgfrittBelop, lonningsdag: dag });
    return lager.lagreInnstillinger({
      lonningsdag: t.lonningsdag,
      lonn: { vanlig: t.vanlig, perioder: medPeriode(data.lonn.perioder, t.periode) },
    });
  },
});

// ---- Potter --------------------------------------------------------------- //

const lagreInnskudd = (p, innskudd) => lager.lagre("sparing", { ...p, innskudd });

const redigerInnskudd = (p, i) => skjemadialog({
  tittel: i ? "Endre innskudd" : `Sett inn i ${p.navn}`, lagreTekst: i ? "Lagre" : "Sett inn",
  felter: [{ ...BELOP, hjelp: "Saldoen øker med beløpet." },
    { navn: "dato", etikett: "Dato", type: "dato", hjelp: "Erstatter det planlagte innskuddet i perioden datoen faller i." },
    { navn: "notat", etikett: "Notat", valgfri: true }],
  verdier: i ? { ...i, belop: regn.tilFelt(i.belop_ore) } : { dato: idag() },
  lagre: (v) => {
    const t = tolk(v, {
      belop: (b) => {
        const ore = regn.tilOre(b);
        if (!ore) throw new Error("Skriv et beløp over 0.");
        return ore;
      },
      dato: (d) => {
        if (dato(d) > idag()) throw new Error("Datoen er fram i tid.");
        return d;
      },
      notat: valgfri,
    });
    const ny = { id: i?.id ?? crypto.randomUUID(), dato: t.dato, belop_ore: t.belop, notat: t.notat };
    return lagreInnskudd(p, [...p.innskudd.filter((x) => x.id !== ny.id), ny]);
  },
});

const slettInnskudd = (p, i) => bekreft({
  tittel: `Slette innskuddet på ${kr(i.belop_ore)}?`, tekst: "Saldoen går ned igjen med samme beløp.", knapp: "Slett",
  utfor: () => lagreInnskudd(p, p.innskudd.filter((x) => x.id !== i.id)),
});

/** Potten med innskuddene, samlet per periode. Inneværende periode er alltid med. */
async function aapnePott(id) {
  const { innhold: flate, lukket } = visningsdialog("Sparepott");
  const finn = () => data.sparing.find((p) => p.id === id);
  const etter = async (gjort) => {
    if (!gjort) return;
    await last();
    tegnPott();
  };
  const innskuddsrad = (p, i) => rad(kortDato(i.dato), kr(i.belop_ore), {
    utseende: ["pluss", "sparing"], detalj: detaljer(i.notat, !i.id && "fra PC-en"),
    onEndre: i.id && (async () => etter(await redigerInnskudd(finn(), i))),
    onSlett: i.id && (async () => etter(await slettInnskudd(finn(), i))),
  });
  function tegnPott() {
    const p = finn();
    const perioder = new Map([naa(), ...p.innskudd.map((i) => regn.periodeForDato(i.dato, data.lonningsdag))]
      .map((m) => [regn.periodenokkel(...m), m]));
    const nyeste = [...perioder].sort(([a], [b]) => b.localeCompare(a)).map(([, m]) => m);
    flate.replaceChildren(
      el("div", { className: "potthode" }, kule(...potteutseende(p)), el("h2", {}, p.navn)),
      el("p", { className: "saldo" }, kr(regn.saldo(p)), " ", el("small", {}, maaltekst(p))),
      p.mal_ore ? el("progress", { max: 1, value: regn.fremdrift(p), "aria-label": `Fremdrift for ${p.navn}` }) : "",
      knapp("Sett inn penger", async () => etter(await redigerInnskudd(finn())), { className: "hoved" }),
      ...nyeste.map((m) => {
        const { belop_ore: ore, faktisk, poster } = innskuddNaa(p, m);
        return el("div", { className: "pottperiode" },
          el("h3", {}, periodenavn(...m), " ", el("small", {}, datospenn(regn.periode(...m, data.lonningsdag)))),
          el("p", {}, el("b", {}, kr(ore)), " ", merke(faktisk)),
          faktisk && el("ul", { className: "liste" }, poster.map((i) => innskuddsrad(p, i))));
      }),
      el("p", { className: "hjelp" }, p.innskudd.some((i) => i.id) ? "Trykk på et innskudd for å endre det, eller sveip mot venstre for å slette. " : "",
        "Før innskuddet på PC-en også, med samme dato og beløp. Når du henter en ny kode, telles det bare én gang."));
  }
  tegnPott();
  await lukket;
}

// ---- Overføring ----------------------------------------------------------- //

async function lesInn(kode) {
  const ny = await lesKode(kode);
  const finnes = data.faste.length + data.abonnementer.length > 0 || data.lonn.vanlig > 0;
  const borte = regn.potterSomForsvinner(data.sparing, ny.sparing).map((p) => p.navn);
  const gjort = await bekreft({
    tittel: "Lese inn koden?",
    tekst: `Laget ${langDato(ny.laget)}: lønn, ${ny.faste.length} faste utgifter, ${ny.abonnementer.length} abonnementer, ${ny.sparing.length} sparepotter og ${ny.store.length} større utgifter`
      + (ny.utgifter.length ? `, og ${ny.utgifter.length} førte utgifter.` : ".")
      + (finnes ? " Alt som er hentet fra PC-en før, og endringer i lønn, faste utgifter og abonnementer på telefonen, erstattes." : "")
      + " Utgifter og innskudd du har ført på telefonen, beholdes."
      + (borte.length ? ` Men ${borte.join(" og ")} finnes ikke lenger på PC-en, og forsvinner med innskuddene.` : ""),
    knapp: "Les inn",
    utfor: () => lager.lesInn(ny),
  });
  if (gjort) {
    valgt = null;
    location.hash = "oversikt";
    await last();
  }
}

const limInn = () => {
  let kode = null;
  return skjemadialog({
    tittel: "Lim inn kode",
    felter: [{ navn: "kode", etikett: "Kode fra PC-en" }],
    lagreTekst: "Fortsett",
    lagre: async (v) => {
      try {
        await lesKode(v.kode);
      } catch (feil) {
        throw Object.assign(new Error(""), { felt: { kode: feil.message } });
      }
      kode = v.kode;
    },
  }).then((ok) => ok && lesInn(kode));
};

// ---- Tegning -------------------------------------------------------------- //

const knapp = (navn, onclick, ekstra = {}) => el("button", { type: "button", onclick, ...ekstra }, navn);
const tom = (t) => el("p", { className: "tom" }, t);

function bytt(delta) {
  const p = regn.skiftMaaned(...aktivPeriode(), delta);
  valgt = String(p) === String(naa()) ? null : p;
  tegn();
}

const maanedsvalg = (o) => [
  el("div", { className: "maanedsvalg" },
    knapp("‹", () => bytt(-1), { "aria-label": "Forrige måned" }),
    el("div", { className: "maaned" },
      el("h1", { "aria-live": "polite" }, periodenavn(...aktivPeriode())),
      el("span", { className: "dempet" }, datospenn([o.fra, o.til]))),
    knapp("›", () => bytt(1), { "aria-label": "Neste måned" })),
  !erNaa() && knapp("Til nå", () => { valgt = null; tegn(); }, { className: "lenke tilnaa" }),
];

const nyUtgift = () => knapp(ikon("pluss"), () => redigerUtgift(), { className: "hoved flytende", "aria-label": "Ny utgift" });

/** «Lønn om 5 dager, mandag 28. desember». */
function nedtelling() {
  if (!data.lonn.vanlig && !Object.keys(data.lonn.perioder).length) return null;
  const { dato: naar, dager } = regn.nesteLonn(idag(), data.lonningsdag);
  const dagen = new Date(`${naar}T00:00`).toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" });
  return el("p", { className: "nedtelling" }, kule("lonn", "igjen"), el("span", {},
    el("b", {}, dager === 0 ? "Lønn i dag" : dager === 1 ? "Lønn i morgen" : `Lønn om ${dager} dager`), `, ${dagen}`));
}

/** Én post i en liste. Med `onEndre` er hele raden en knapp. `kategori` gir ikon når navnet ikke gjør det.
 * Med `onSlett` ligger «Slett» til høyre for raden og kommer fram når den sveipes mot venstre. */
function rad(navn, belop, { detalj, kategori, onEndre, onSlett, andel, handling = "Endre", utseende: valgtUtseende } = {}) {
  const tekster = [kule(...(valgtUtseende ?? utseende(navn, kategori))), el("span", { className: "navn" }, navn), el("span", { className: "belop" }, belop),
    detalj && el("span", { className: "detalj" }, detalj),
    andel !== undefined && el("progress", { max: 1, value: andel, "aria-label": `Fremdrift for ${navn}` })];
  const linje = el("li", { className: onSlett ? "sveip" : "" },
    onEndre ? knapp(tekster, onEndre, { className: "rad", "aria-label": `${handling} ${navn}, ${belop}` })
      : el("div", { className: "rad" }, tekster),
    onSlett && knapp("Slett", async () => {
      await onSlett();
      linje.scrollTo({ left: 0, behavior: "smooth" }); // avbrutt: lukk raden igjen
    }, { className: "slett", "aria-label": `Slett ${navn}` }));
  return linje;
}

const sveiphjelp = () => el("p", { className: "hjelp sveiphjelp" }, "Trykk på en rad for å endre den, eller sveip mot venstre for å slette.");

const maaltekst = (p) => (p.mal_ore ? detaljer(`av ${kr(p.mal_ore)}`, `${Math.round(regn.fremdrift(p) * 100)} %`) : "uten mål");
const merke = (faktisk) => el("span", { className: faktisk ? "merkelapp" : "merkelapp svak" }, faktisk ? "faktisk" : "planlagt");
const innskuddNaa = (p, periode = aktivPeriode()) => regn.innskuddForPeriode(p, ...periode, data.lonningsdag);

const pottrad = (p) => rad(p.navn, kr(regn.saldo(p)), {
  utseende: potteutseende(p), handling: "Åpne", onEndre: () => aapnePott(p.id),
  detalj: [`${maaltekst(p)} · inn ${kr(innskuddNaa(p).belop_ore)} `, merke(innskuddNaa(p).faktisk)],
  andel: p.mal_ore ? regn.fremdrift(p) : undefined,
});
/** Potter uten treff på navnet får sparefargen, som på PC-en. */
const potteutseende = (p) => utseende(p.navn, "sparing");

const seksjon = (tittel, ny, rader, tomTekst, side) => el("section", {},
  el("div", { className: "seksjonstopp" }, el("h2", {}, tittel), side && el("span", { className: "dempet side" }, side),
    ny && knapp("Legg til", ny, { "aria-label": `Legg til i ${tittel.toLowerCase()}` })),
  rader.length ? el("ul", { className: "liste" }, rader) : tom(tomTekst));

const detaljer = (...d) => d.filter(Boolean).join(" · ");

const utgiftsnavn = (u) => u.notat ?? u.kategori ?? "Utgift";
const utgiftsdetalj = (u) => detaljer(kortDato(u.dato), u.notat && u.kategori);

function tegnOversikt() {
  const o = regn.oversikt(data, ...aktivPeriode());
  const tomt = !data.lonn.vanlig && !Object.keys(data.lonn.perioder).length && !data.faste.length;
  const sum = (navn, ore) => el("div", {}, el("dt", {}, navn), el("dd", {}, kr(ore)));
  const tilUtgifter = o.lonn - o.faste - o.abonnementer - o.sparing - o.store;
  const forfall = regn.kommendeForfall(data, idag(), regn.plussDager(idag(), FORFALL_DAGER));
  const potter = data.sparing.filter((p) => p.saldo_ore !== null);
  const hentet = potter.find((p) => p.saldo_dato)?.saldo_dato;
  return [
    nedtelling(),
    ...maanedsvalg(o),
    tomt ? el("div", { className: "start" },
      el("p", {}, "Legg inn lønna først, eller hent den fra PC-en sammen med faste utgifter og abonnementer."),
      el("div", { className: "knapperad" },
        knapp("Legg inn lønn", redigerLonn, { className: "hoved" }),
        knapp("Hent fra PC-en", () => { location.hash = "innstillinger"; })))
      : el("div", { className: "igjen" },
        el("p", {}, "Igjen"),
        el("p", { className: o.igjen < 0 ? "sum over" : "sum" }, kr(o.igjen)),
        tilUtgifter > 0 && el("progress", {
          max: tilUtgifter, value: Math.min(o.brukt, tilUtgifter), className: o.igjen < 0 ? "over" : "",
          "aria-label": "Brukt av det som er igjen etter faste utgifter",
        }),
        tilUtgifter > 0 && el("p", {}, `${kr(o.brukt)} brukt av ${kr(tilUtgifter)}`)),
    el("dl", { className: "summer" }, sum("Lønn", o.lonn), sum("Brukt", o.brukt),
      sum("Faste utgifter", o.faste), sum("Abonnementer", o.abonnementer), sum("Sparing", o.sparing),
      sum("Større utgifter", o.store)),
    o.storePoster.length > 0 && seksjon("Større utgifter fra PC-en", null, o.storePoster.map((u) => rad(
      utgiftsnavn(u), kr(u.belop_ore), { detalj: utgiftsdetalj(u), kategori: u.kategori })), "", kr(o.store)),
    o.kategorier.length > 0 && seksjon("Brukt per kategori", null,
      o.kategorier.map(([navn, ore]) => rad(navn ?? "Uten kategori", kr(ore), { utseende: kategoriutseende(navn ?? "Uten kategori") }))),
    potter.length > 0 && seksjon("Sparepotter", null, potter.map(pottrad), "", hentet && `saldo per ${kortDato(hentet)}`),
    erNaa() && seksjon(`Forfall neste ${FORFALL_DAGER} dager`, null,
      forfall.map((f) => rad(f.navn, kr(f.belop_ore), { detalj: kortDato(f.dato) })), "Ingenting forfaller."),
    nyUtgift(),
  ];
}

function tegnUtgifter() {
  const grupper = regn.utgifterPerPeriode(data, visAlle ? Infinity : SISTE_UTGIFTER);
  const vist = grupper.reduce((n, g) => n + g.utgifter.length, 0);
  return [
    el("h1", {}, "Utgifter"),
    !vist && el("section", {}, tom("Ingen utgifter ført på telefonen ennå. Trykk på + for å føre den første. Større utgifter fra PC-en står på Oversikt.")),
    ...grupper.map((g) => seksjon(periodenavn(g.aar, g.maaned), null, g.utgifter.map((u) => {
      const navn = utgiftsnavn(u);
      return rad(navn, kr(u.belop_ore), {
        detalj: utgiftsdetalj(u), kategori: u.kategori,
        onEndre: () => redigerUtgift(u), onSlett: () => fjern("utgifter", u, navn),
      });
    }), "", `${datospenn(regn.periode(g.aar, g.maaned, data.lonningsdag))} · ${kr(g.sum)}`)),
    vist > 0 && sveiphjelp(),
    vist > 0 && el("p", { className: "hjelp sveiphjelp" }, "Her står det du har ført på telefonen. Større utgifter fra PC-en står på Oversikt."),
    vist < data.utgifter.length && knapp("Vis alle", () => { visAlle = true; tegn(); }),
    nyUtgift(),
  ];
}

function tegnFaste() {
  const [aar, maaned] = aktivPeriode();
  const nokkel = regn.periodenokkel(aar, maaned);
  const o = regn.oversikt(data, aar, maaned);
  const utbetales = data.lonningsdag > 1 ? o.fra : null; // lønna kommer når perioden starter
  const vanlig = (ore, standard) => ore !== standard && standard > 0 && `vanligvis ${kr(standard)}`;
  return [
    ...maanedsvalg(o),
    seksjon("Lønn", null, [rad("Etter skatt", kr(o.lonn), {
      detalj: detaljer(utbetales && `utbetales ${kortDato(utbetales)}`), kategori: "lønn", onEndre: redigerLonn,
    })]),
    seksjon("Faste utgifter", () => redigerFast(), [...data.faste].sort((a, b) => a.dag - b.dag).map((u) => {
      const ore = regn.fastForPeriode(u, nokkel);
      return rad(u.navn, kr(ore), {
        detalj: detaljer(`den ${u.dag}.`, vanlig(ore, u.belop_ore), u.kategori), kategori: u.kategori,
        onEndre: () => redigerFast(u), onSlett: () => fjern("faste", u, u.navn),
      });
    }), "Ingen faste utgifter ennå."),
    seksjon("Abonnementer", () => redigerAbonnement(), [...data.abonnementer]
      .sort((a, b) => a.navn.localeCompare(b.navn, "nb")).map((a) => {
        const type = INTERVALL.find(([i]) => i === a.intervall)[1].toLowerCase();
        return rad(a.navn, kr(regn.abonnementForPeriode(a, aar, maaned, data.lonningsdag)), {
          detalj: detaljer(a.intervall === "mnd" ? type : `${kr(a.belop_ore)} ${type}`, a.kategori), kategori: a.kategori,
          onEndre: () => redigerAbonnement(a), onSlett: () => fjern("abonnementer", a, a.navn),
        });
      }), "Ingen abonnementer ennå."),
    seksjon("Sparing", null, data.sparing.map((p) => {
      const { belop_ore: ore, faktisk } = innskuddNaa(p);
      const ellers = vanlig(ore, p.belop_ore);
      return rad(p.navn, kr(ore), { detalj: [merke(faktisk), ellers && ` ${ellers}`], utseende: potteutseende(p) });
    }), "Ingen sparing ennå. Den hentes fra PC-en.", data.sparing.length > 0 && kr(o.sparing)),
    data.sparing.some((p) => p.saldo_ore === null)
      && el("p", { className: "hjelp sveiphjelp" }, "Hent en ny kode fra PC-en for å se saldo og mål i pottene."),
    data.faste.length + data.abonnementer.length > 0 && sveiphjelp(),
  ];
}

function tegnInnstillinger() {
  const melding = el("p", { className: "feltfeil", role: "alert" });
  const status = el("p", { className: "dempet", role: "status" });
  const prov = (arbeid) => async () => {
    melding.textContent = status.textContent = "";
    try {
      await arbeid();
    } catch (feil) {
      melding.textContent = feil.message;
    }
  };
  const kopier = async () => {
    const kode = await lagKode({ laget: idag(), ...data });
    const felt = el("textarea", { readOnly: true, rows: 4, value: kode, "aria-label": "Sikkerhetskopi" });
    status.replaceChildren(felt);
    try {
      await navigator.clipboard.writeText(kode);
      status.append("Kopiert. Lim koden inn et trygt sted.");
    } catch {
      status.append("Merk og kopier koden over.");
    }
  };
  return [
    el("h1", {}, "Innstillinger"),
    el("section", {}, el("h2", {}, "Hent fra PC-en"),
      el("p", { className: "dempet" }, "Åpne Innstillinger i appen på PC-en og velg «Lag kode». Skann koden, eller lim den inn. Telefonen trenger ikke nett."),
      el("div", { className: "knapperad" },
        knapp("Skann kode", prov(async () => { const k = await skannKode(); if (k) await lesInn(k); }), { className: "hoved" }),
        knapp("Lim inn kode", prov(limInn)))),
    el("section", {}, el("h2", {}, "Sikkerhetskopi"),
      el("p", { className: "dempet" }, "Tallene finnes bare på denne telefonen, og forsvinner hvis du sletter appen. Koden inneholder alt, også utgiftene og innskuddene, og leses inn med «Lim inn kode». Den er ikke kryptert."),
      el("div", { className: "knapperad" }, knapp("Kopier sikkerhetskopi", prov(kopier)))),
    melding, status,
    el("section", {}, el("h2", {}, "Slett"),
      el("div", { className: "knapperad" }, knapp("Slett alt på telefonen", prov(async () => {
        if (await bekreft({
          tittel: "Slette alt?", tekst: "Lønn, faste utgifter, abonnementer, sparepotter, større utgifter fra PC-en og alle førte utgifter og innskudd slettes fra telefonen. Dette kan ikke angres.",
          knapp: "Slett alt", utfor: lager.slettAlt,
        })) await last();
      }), { className: "fare" }))),
  ];
}

/** Safari og appen på hjemskjermen har hver sin lagring på iPhone. */
function safariVarsel() {
  if (navigator.standalone !== false) return null; // finnes bare på iPhone og iPad
  return el("p", { className: "varsel" },
    "Trykk Del og velg «Legg til på Hjem-skjerm», og bruk appen derfra. Det du fører her i Safari, følger ikke med.");
}

function tegn() {
  const side = aktivSide();
  document.title = `${side.navn} – Budsjett`;
  innhold.replaceChildren(...[safariVarsel(), ...side.tegn()].filter(Boolean));
  for (const lenke of meny.children) {
    if (lenke.hash === `#${side.id}`) lenke.setAttribute("aria-current", "page");
    else lenke.removeAttribute("aria-current");
  }
}

meny.append(...SIDER.map((s) => el("a", { href: `#${s.id}` }, ikon(s.ikon), s.navn)));
addEventListener("hashchange", () => {
  if (!data) return;
  tegn();
  scrollTo(0, 0);
  innhold.focus();
});
// Ny dag eller ny periode mens appen lå i bakgrunnen.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && data && !document.querySelector("dialog[open]")) tegn();
});

last().catch(() => {
  innhold.replaceChildren(el("p", { className: "feltfeil", role: "alert" },
    "Får ikke åpnet lagringen på telefonen. Privat surfing må være av."));
});
navigator.serviceWorker?.register("sw.js");
navigator.storage?.persist?.(); // ber telefonen om ikke å rydde bort tallene
