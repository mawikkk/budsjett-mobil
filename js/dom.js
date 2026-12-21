// Små hjelpere for å bygge HTML. Tekst settes alltid som tekst, aldri som HTML.

export function el(tagg, egenskaper = {}, ...barn) {
  const node = document.createElement(tagg);
  for (const [navn, verdi] of Object.entries(egenskaper)) {
    if (verdi === undefined || verdi === null || verdi === false) continue;
    if (navn.startsWith("on")) node.addEventListener(navn.slice(2), verdi);
    else if (navn in node && navn !== "list") node[navn] = verdi;
    else node.setAttribute(navn, verdi === true ? "" : verdi);
  }
  node.append(...barn.flat().filter((b) => b !== null && b !== undefined && b !== false));
  return node;
}

// ISO-dato fra backend -> Date i lokal tid (new Date("2026-12-24") ville vært UTC).
const tilDato = (iso) => new Date(`${iso}T00:00`);

export const kortDato = (iso) =>
  tilDato(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "short" });

export const langDato = (iso) =>
  tilDato(iso).toLocaleDateString("nb-NO", { day: "2-digit", month: "2-digit", year: "numeric" });

export function maanedsnavn(aar, maaned) {
  const tekst = new Date(aar, maaned - 1, 1)
    .toLocaleDateString("nb-NO", { month: "long", year: "numeric" });
  return tekst[0].toUpperCase() + tekst.slice(1);
}

export const tall = (n) => n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });
