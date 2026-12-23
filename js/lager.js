// All lagring på telefonen (IndexedDB). Ingenting sendes noe sted.

import { flettPotter, skillUtSparing } from "./regn.js";

const NAVN = "budsjett-mobil"; // andre sider på samme github.io-adresse deler lagringsplass
const LISTER = ["faste", "abonnementer", "sparing", "store", "utgifter"]; // «store» er større utgifter fra PC-en
const ALLE = [...LISTER, "innstillinger"];

let base;

/** Versjon 1 hadde sparingen blant de faste utgiftene. Skjer i samme transaksjon som oppgraderingen. */
function flyttSparing(faste, sparing) {
  const alle = faste.getAll();
  alle.onsuccess = () => {
    for (const u of alle.result) {
      const [pott] = skillUtSparing([u]).sparing;
      if (!pott) continue;
      sparing.put({ id: u.id, ...pott });
      faste.delete(u.id);
    }
  };
}

function aapne() {
  base ??= new Promise((ok, feil) => {
    const f = indexedDB.open(NAVN, 3);
    f.onupgradeneeded = (e) => {
      const lag = (navn, keyPath) => f.result.createObjectStore(navn, { keyPath });
      if (e.oldVersion < 1) {
        for (const liste of LISTER) lag(liste, "id");
        lag("innstillinger", "navn");
        return;
      }
      if (e.oldVersion < 2) flyttSparing(f.transaction.objectStore("faste"), lag("sparing", "id"));
      lag("store", "id");
    };
    f.onsuccess = () => {
      // Slipp taket når en nyere versjon av appen skal oppgradere.
      f.result.onversionchange = () => { f.result.close(); base = undefined; };
      ok(f.result);
    };
    f.onerror = () => feil(f.error);
  });
  return base;
}

/** Kjører `arbeid` i én transaksjon: enten lagres alt, eller ingenting. */
async function transaksjon(lagre, modus, arbeid) {
  const t = (await aapne()).transaction(lagre, modus);
  const ferdig = new Promise((ok, feil) => {
    t.oncomplete = ok;
    t.onerror = t.onabort = () => feil(new Error("Klarte ikke å lagre på telefonen."));
  });
  const svar = arbeid((navn) => t.objectStore(navn));
  await ferdig;
  return svar;
}

export async function lesAlt() {
  const s = await transaksjon(ALLE, "readonly", (lager) =>
    Object.fromEntries(ALLE.map((navn) => [navn, lager(navn).getAll()])));
  const innstilling = (navn, standard) =>
    s.innstillinger.result.find((i) => i.navn === navn)?.verdi ?? standard;
  return {
    lonningsdag: innstilling("lonningsdag", 1),
    navngiving: innstilling("navngiving", "utbetales"),
    lonn: innstilling("lonn", { vanlig: 0, perioder: {} }),
    ...Object.fromEntries(LISTER.map((navn) => [navn, s[navn].result])),
    // Potter lagret før telefonen kunne ta imot innskudd, mangler lista.
    sparing: s.sparing.result.map((p) => ({ innskudd: [], ...p })),
  };
}

export const lagre = (liste, post) =>
  transaksjon([liste], "readwrite", (lager) => { lager(liste).put({ id: crypto.randomUUID(), ...post }); });

export const slett = (liste, id) =>
  transaksjon([liste], "readwrite", (lager) => { lager(liste).delete(id); });

export const lagreInnstillinger = (verdier) =>
  transaksjon(["innstillinger"], "readwrite", (lager) => {
    for (const [navn, verdi] of Object.entries(verdier)) lager("innstillinger").put({ navn, verdi });
  });

/** Erstatter lønn, faste utgifter, abonnementer, sparepotter og større utgifter fra PC-en.
 * Utgifter legges til og fjernes aldri, og innskudd ført på telefonen følger med potten. */
export const lesInn = (data) => transaksjon(ALLE, "readwrite", (lager) => {
  const erstatt = (liste, poster) => {
    lager(liste).clear();
    for (const post of poster) lager(liste).put({ id: crypto.randomUUID(), ...post });
  };
  for (const liste of ["faste", "abonnementer", "store"]) erstatt(liste, data[liste]);
  const gamle = lager("sparing").getAll();
  gamle.onsuccess = () => erstatt("sparing", flettPotter(gamle.result.map((p) => ({ innskudd: [], ...p })), data.sparing));
  for (const u of data.utgifter) lager("utgifter").put(u); // samme id gir ingen dobbeltføring
  lager("innstillinger").put({ navn: "lonn", verdi: data.lonn });
  lager("innstillinger").put({ navn: "lonningsdag", verdi: data.lonningsdag });
  lager("innstillinger").put({ navn: "navngiving", verdi: data.navngiving });
});

export const slettAlt = () =>
  transaksjon(ALLE, "readwrite", (lager) => { for (const navn of ALLE) lager(navn).clear(); });
