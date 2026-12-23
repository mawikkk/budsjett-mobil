// Skjema- og bekreftelsesdialoger. Backend har siste ord på valideringen; her
// fanges bare det opplagte, slik at brukeren får svar med en gang.

import { el } from "./dom.js";

let teller = 0;

const TALL = /^\d[\d\s]*([.,]\d+)?$/;

function kontroller(felt, verdi) {
  const tekst = String(verdi ?? "").trim();
  if (!tekst) return felt.valgfri ? null : `${felt.etikett} mangler.`;
  if (felt.type === "tall") {
    const uten = tekst.replace(/(kr|%)$/i, "").trim();
    if (uten.startsWith("-")) return `${felt.etikett} kan ikke være negativt.`;
    if (!TALL.test(uten)) return "Skriv et tall, for eksempel 1 250,50.";
  }
  return null;
}

function lagInndata(felt, id, verdi) {
  if (felt.type === "valg") {
    return el("select", { id, name: felt.navn },
      felt.valg.map(([v, etikett]) =>
        el("option", { value: v ?? "", selected: String(v ?? "") === String(verdi ?? "") }, etikett)));
  }
  if (felt.type === "avkryssing") {
    return el("input", { id, name: felt.navn, type: "checkbox", checked: Boolean(verdi) });
  }
  return el("input", {
    id,
    name: felt.navn,
    type: felt.type === "dato" ? "date" : "text",
    inputMode: felt.type === "tall" ? "decimal" : "text",
    value: verdi ?? "",
    maxLength: 200,
    autocomplete: "off",
  });
}

function visDialog(dialog) {
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}

/**
 * Åpner et skjema. Felt: { navn, etikett, type: tekst|tall|dato|valg|avkryssing,
 * valg, hjelp, valgfri, vis(verdier) }. `lagre(verdier)` kaster ApiFeil ved feil.
 * `forhandsvis(verdier)` gir en tekst som vises under feltene mens brukeren skriver.
 * Gir true når skjemaet er lagret, ellers false.
 */
export function skjemadialog({ tittel, felter, verdier = {}, lagre, lagreTekst = "Lagre", forhandsvis }) {
  return new Promise((ferdig) => {
    const nr = ++teller;
    let lagret = false;
    const rader = felter.map((felt) => {
      const id = `felt-${nr}-${felt.navn}`;
      const inndata = lagInndata(felt, id, verdier[felt.navn]);
      const feil = el("p", { className: "feltfeil", id: `${id}-feil` });
      inndata.setAttribute("aria-describedby", feil.id);
      const rad = el("div", { className: felt.type === "avkryssing" ? "felt avkryssing" : "felt" },
        el("label", { htmlFor: id }, felt.etikett), inndata,
        felt.hjelp && el("p", { className: "hjelp" }, felt.hjelp), feil);
      return { felt, inndata, feil, rad };
    });
    const les = () => Object.fromEntries(rader.map(({ felt, inndata }) =>
      [felt.navn, felt.type === "avkryssing" ? inndata.checked : inndata.value]));
    const oppdaterSynlighet = () => {
      const naa = les();
      for (const r of rader) r.rad.hidden = r.felt.vis ? !r.felt.vis(naa) : false;
    };
    const visFeil = (feil) => {
      for (const r of rader) {
        r.feil.textContent = feil[r.felt.navn] ?? "";
        if (feil[r.felt.navn]) r.inndata.setAttribute("aria-invalid", "true");
        else r.inndata.removeAttribute("aria-invalid");
      }
      rader.find((r) => feil[r.felt.navn] && !r.rad.hidden)?.inndata.focus();
    };

    const virkning = el("p", { className: "virkning", "aria-live": "polite" });
    let visning = 0;
    const oppdaterVirkning = async () => {
      if (!forhandsvis) return;
      const nr = ++visning;
      await new Promise((r) => setTimeout(r, 150)); // vent til skrivingen stopper
      if (nr !== visning) return;
      let tekst = "";
      try {
        tekst = await forhandsvis(les());
      } catch { /* ufullstendig eller ugyldig: feilen vises ved lagring */ }
      if (nr === visning) virkning.textContent = tekst;
    };

    const melding = el("p", { className: "feltfeil", role: "alert" });
    const lagreknapp = el("button", { type: "submit", className: "hoved" }, lagreTekst);
    const skjema = el("form", {
      noValidate: true,
      oninput: () => {
        oppdaterSynlighet();
        oppdaterVirkning();
      },
      onsubmit: async (e) => {
        e.preventDefault();
        if (lagreknapp.disabled) return;
        melding.textContent = "";
        const naa = les();
        const feil = {};
        for (const r of rader) {
          const tekst = r.rad.hidden || r.felt.type === "avkryssing"
            ? null : kontroller(r.felt, naa[r.felt.navn]);
          if (tekst) feil[r.felt.navn] = tekst;
        }
        visFeil(feil);
        if (Object.keys(feil).length) return;
        lagreknapp.disabled = true;
        try {
          await lagre(naa);
          lagret = true;
          dialog.close();
        } catch (f) {
          melding.textContent = f.message;
          visFeil(f.felt ?? {});
        } finally {
          lagreknapp.disabled = false;
        }
      },
    },
    rader.map((r) => r.rad), forhandsvis && virkning, melding,
    el("div", { className: "knapperad" },
      el("button", { type: "button", onclick: () => dialog.close() }, "Avbryt"), lagreknapp));

    const dialog = el("dialog", { "aria-label": tittel }, el("h2", {}, tittel), skjema);
    dialog.addEventListener("close", () => ferdig(lagret));
    oppdaterSynlighet();
    oppdaterVirkning();
    visDialog(dialog);
  });
}

/** Dialog som viser noe. Fyll `innhold`; `lukket` er ferdig når den lukkes. */
export function visningsdialog(tittel) {
  const innhold = el("div", { className: "innhold" });
  const dialog = el("dialog", { "aria-label": tittel }, innhold,
    el("div", { className: "knapperad" }, el("button", { type: "button", onclick: () => dialog.close() }, "Lukk")));
  const lukket = new Promise((ferdig) => { dialog.addEventListener("close", ferdig); });
  visDialog(dialog);
  return { innhold, lukket };
}

/** Spør før sletting. `utfor` kjøres ved ja. Gir true når det er gjort. */
export function bekreft({ tittel, tekst, knapp, utfor }) {
  return new Promise((ferdig) => {
    let gjort = false;
    const melding = el("p", { className: "feltfeil", role: "alert" });
    const ja = el("button", {
      type: "button",
      className: "fare",
      onclick: async () => {
        ja.disabled = true;
        try {
          await utfor();
          gjort = true;
          dialog.close();
        } catch (f) {
          melding.textContent = f.message;
          ja.disabled = false;
        }
      },
    }, knapp);
    const dialog = el("dialog", { "aria-label": tittel },
      el("h2", {}, tittel), el("p", {}, tekst), melding,
      el("div", { className: "knapperad" },
        el("button", { type: "button", onclick: () => dialog.close() }, "Avbryt"), ja));
    dialog.addEventListener("close", () => ferdig(gjort));
    visDialog(dialog);
  });
}
