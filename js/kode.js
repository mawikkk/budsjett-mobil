// Tekstkoden for overføring: «BUD1.» + base64url av zlib-pakket JSON.
// Samme format som logic/overforing.py på PC-en. zlib har sjekksum, så en kode som er
// kuttet eller skrevet feil, avvises.

import { gyldigDato } from "./regn.js";

export const MERKE = "BUD1.";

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
  return {
    laget: d.laget,
    lonningsdag: d.lonningsdag,
    lonn: { vanlig: d.lonn.vanlig, perioder: d.lonn.perioder },
    faste: liste(d.faste, ({ navn, belop_ore, dag, kategori, justert }) => {
      krev(erTekst(navn) && erOre(belop_ore) && erDag(dag) && erValgfri(kategori) && erPerioder(justert));
      return { navn, belop_ore, dag, kategori, justert };
    }),
    abonnementer: liste(d.abonnementer, ({ navn, belop_ore, intervall, fornyelsesdato, kategori }) => {
      krev(erTekst(navn) && erOre(belop_ore) && ["mnd", "kvartal", "aar"].includes(intervall)
        && gyldigDato(fornyelsesdato) && erValgfri(kategori));
      return { navn, belop_ore, intervall, fornyelsesdato, kategori };
    }),
    utgifter: liste(d.utgifter, ({ id, dato, belop_ore, notat, kategori }) => {
      krev(erTekst(id) && gyldigDato(dato) && erOre(belop_ore) && erValgfri(notat) && erValgfri(kategori));
      return { id, dato, belop_ore, notat, kategori };
    }),
  };
}

export async function lesKode(tekst) {
  const kode = tekst.replace(/\s/g, "");
  if (!kode.startsWith(MERKE)) throw new Error("Dette er ikke en kode fra budsjettappen.");
  try {
    const binaer = atob(kode.slice(MERKE.length).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binaer, (t) => t.charCodeAt(0));
    const json = await gjennom(bytes, new DecompressionStream("deflate"));
    return rens(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    throw new Error("Koden er ufullstendig eller skadet. Kopier eller skann den på nytt.");
  }
}
