// Leser QR-koden fra PC-en med kameraet. Bildet behandles på telefonen og lagres ikke.

import { el } from "./dom.js";
import { MERKE } from "./kode.js";

let leser;

function hentLeser() {
  leser ??= new Promise((ok, feil) => {
    document.head.append(el("script", {
      src: "js/tredjepart/jsQR.js",
      onload: () => ok(window.jsQR),
      onerror: () => { leser = undefined; feil(new Error("Fikk ikke startet QR-leseren.")); },
    }));
  });
  return leser;
}

/** Åpner kameraet. Gir koden, eller null hvis brukeren avbryter. */
export async function skannKode() {
  const jsQR = await hentLeser();
  let strom;
  try {
    strom = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch {
    throw new Error("Fikk ikke tilgang til kameraet. Gi tilgang på telefonen, eller lim inn koden.");
  }
  return new Promise((ferdig) => {
    let kode = null;
    const video = el("video", { muted: true, playsInline: true, autoplay: true });
    const hjelp = el("p", { className: "dempet", role: "status" }, "Hold QR-koden på PC-skjermen inne i bildet.");
    const dialog = el("dialog", { "aria-label": "Skann kode" }, el("h2", {}, "Skann kode"), video, hjelp,
      el("div", { className: "knapperad" },
        el("button", { type: "button", onclick: () => dialog.close() }, "Avbryt")));
    const flate = document.createElement("canvas");
    const tegneflate = flate.getContext("2d", { willReadFrequently: true });

    const les = () => {
      if (!dialog.open) return;
      if (video.videoWidth) {
        // Midten av bildet, i nok oppløsning til en tett kode.
        const side = Math.min(video.videoWidth, video.videoHeight);
        flate.width = flate.height = Math.min(side, 900);
        tegneflate.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2,
          side, side, 0, 0, flate.width, flate.height);
        const bilde = tegneflate.getImageData(0, 0, flate.width, flate.height);
        const treff = jsQR(bilde.data, flate.width, flate.height, { inversionAttempts: "dontInvert" });
        if (treff?.data.startsWith(MERKE)) {
          kode = treff.data;
          dialog.close();
          return;
        }
        if (treff?.data) hjelp.textContent = "Dette er ikke koden fra budsjettappen.";
      }
      setTimeout(les, 60);
    };
    dialog.addEventListener("close", () => {
      for (const spor of strom.getTracks()) spor.stop();
      dialog.remove();
      ferdig(kode);
    });
    document.body.append(dialog);
    video.srcObject = strom;
    dialog.showModal();
    video.play().catch(() => {});
    les();
  });
}
