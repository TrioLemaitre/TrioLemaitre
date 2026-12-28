// Nur mit index.html?vorschau (Einbindung im <head> dort): Alternativen zur Live-Seite.
// Dazu gehören auch polaroid.js (Polaroids im Trio) und schallplatte.js (Handy-Navigation).

// Beispiel für ein kommendes Event aus der Vorlage in index.html. Wird dort aufgerufen, bevor sich das Script an die Flyer hängt.
function vorschau_upcoming_event() {
  const vorlage = document.getElementById("vorlage-upcoming-event").content.cloneNode(true);
  const flyer = vorlage.querySelector(".past-show");
  flyer.querySelector("img").setAttribute("src", "media/image/flyer-rosenau-2026-11-04.webp"); // Beispielbild
  const regal = document.querySelector(".past-shelf");
  const bisher = regal.querySelector(".is-open");
  bisher.classList.remove("is-open");
  bisher.firstElementChild.setAttribute("aria-expanded", "false");
  document.querySelectorAll("#upcoming [data-panel]").forEach(function (kasten) { kasten.inert = true; });
  regal.prepend(flyer);
  regal.after(vorlage.querySelector("[data-panel]"));
}

// Naemis Polaroid: Handschrift statt Text (der Text bleibt für Screenreader)
document.addEventListener("DOMContentLoaded", function () {
  const text = document.querySelector(".member-card--3 .member-desc");
  text.innerHTML = '<img class="member-handschrift member-handschrift--kopf" src="media/image/naemi-handschrift-kopf.webp" alt="" width="478" height="200" loading="lazy" draggable="false">'
    + '<div class="visually-hidden">' + text.innerHTML + '</div>';
});
