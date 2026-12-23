// Tekstkoden for overføring: «BUD3.» + base64url av zlib-pakket JSON.
// Samme format som logic/overforing.py på PC-en. zlib har sjekksum, så en kode som er
// kuttet eller skrevet feil, avvises.

import { gyldigDato, skillUtSparing } from "./regn.js";

export const MERKE = "BUD3.";
const LESES = /^BUD[123]\./; // BUD1 er fra før sparingen fikk egen plass, BUD2 fra før større utgifter kom med

const gjennom = async (bytes, strom) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(strom)).arrayBuffer());

export async function lagKode(data) {
  const json = new TextEncoder().encode(JSON.stringify(data));
  const bytes = await gjennom(json, new CompressionStream("deflate"));
  const binaer = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return MERKE + btoa(binaer).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

const erOre = (v) => Number.isSafeInteger(v) && v >= 0;
const erTekst = (v) => typeof v === "string" && v.trim() !== "" && v.length <= 200;
const erValgfri = (v) => v === null || erTekst(v);
const erPerioder = (v) => v !== null && typeof v === "object"
  && Object.entries(v).every(([p, ore]) => /^\d{4}-\d{2}$/.test(p) && erOre(ore));
const erDag = (v) => Number.isInteger(v) && v >= 1 && v <= 31;

function rens(d) {
  const krev = (ok) => { if (!ok) throw new Error(); };
  const liste = (v, lag) => { krev(Array.isArray(v)); return v.map(lag); };
  krev(erDag(d.lonningsdag) && erOre(d.lonn.vanlig) && erPerioder(d.lonn.perioder) && gyldigDato(d.laget));
  const gammel = skillUtSparing(liste(d.faste, (u) => { krev(erTekst(u.navn)); return u; }));
  const { faste, sparing } = d.sparing === undefined ? gammel : d;
  const belop = (v) => v === null || erOre(v);
  const navngiving = d.navngiving ?? "utbetales";
  krev(["utbetales", "brukes"].includes(navngiving));
  return {
    laget: d.laget,
    lonningsdag: d.lonningsdag,
    navngiving,
    lonn: { vanlig: d.lonn.vanlig, perioder: d.lonn.perioder },
    faste: liste(faste, ({ navn, belop_ore, dag, kategori, justert }) => {
      krev(erTekst(navn) && erOre(belop_ore) && erDag(dag) && erValgfri(kategori) && erPerioder(justert));
      return { navn, belop_ore, dag, kategori, justert };
    }),
    sparing: liste(sparing, ({ navn, belop_ore, justert, saldo_ore, mal_ore, saldo_dato = d.laget, nr = null, innskudd = [] }) => {
      krev((nr === null || Number.isInteger(nr)) && erTekst(navn) && erOre(belop_ore) && erPerioder(justert) && belop(saldo_ore) && belop(mal_ore)
        && (saldo_ore === null) === (mal_ore === null) && (saldo_dato === null || gyldigDato(saldo_dato)));
      return {
        nr, navn, belop_ore, justert, saldo_ore, mal_ore, saldo_dato,
        innskudd: liste(innskudd, ({ id, dato, belop_ore: ore, notat }) => {
          krev((id === undefined || erTekst(id)) && gyldigDato(dato) && erOre(ore) && ore > 0 && erValgfri(notat));
          return { ...(id && { id }), dato, belop_ore: ore, notat };
        }),
      };
    }),
    abonnementer: liste(d.abonnementer, ({ navn, belop_ore, intervall, fornyelsesdato, kategori }) => {
      krev(erTekst(navn) && erOre(belop_ore) && ["mnd", "kvartal", "aar"].includes(intervall)
        && gyldigDato(fornyelsesdato) && erValgfri(kategori));
      return { navn, belop_ore, intervall, fornyelsesdato, kategori };
    }),
    store: liste(d.store ?? [], ({ dato, belop_ore, notat, kategori }) => {
      krev(gyldigDato(dato) && erOre(belop_ore) && erValgfri(notat) && erValgfri(kategori));
      return { dato, belop_ore, notat, kategori };
    }),
    utgifter: liste(d.utgifter, ({ id, dato, belop_ore, notat, kategori }) => {
      krev(erTekst(id) && gyldigDato(dato) && erOre(belop_ore) && erValgfri(notat) && erValgfri(kategori));
      return { id, dato, belop_ore, notat, kategori };
    }),
  };
}

export async function lesKode(tekst) {
  const kode = tekst.replace(/\s/g, "");
  if (!LESES.test(kode)) throw new Error("Dette er ikke en kode fra budsjettappen.");
  try {
    const binaer = atob(kode.slice(MERKE.length).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binaer, (t) => t.charCodeAt(0));
    const json = await gjennom(bytes, new DecompressionStream("deflate"));
    return rens(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    throw new Error("Koden er ufullstendig eller skadet. Kopier eller skann den på nytt.");
  }
}
