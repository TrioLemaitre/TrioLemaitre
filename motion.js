// Vorschau: Micro-Interactions (Gegenstück: Abschnitt "Bewegung" in styles/vorschau.css). Nur auf vorschau.html geladen.
(function () {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const maus = matchMedia("(hover: hover) and (pointer: fine)").matches;

  document.addEventListener("DOMContentLoaded", function () {
    lautstaerke_klappen();
    if (maus) {
      cursor_leben();
    }
    if (ruhig) {
      return;
    }
    // Beim Reinscrollen in eine Sektion: Headline-Wörter werden nacheinander scharf, Einleitungstexte blenden als Block ein (CSS)
    document.querySelectorAll("#content > section:not(.hero) h2").forEach(function (h2) {
      in_woerter(h2, "hat-woerter");
    });
    document.querySelectorAll(":is(.sound-heading, .events-heading, .band-intro) > div:last-child p, .booking-bottom > p").forEach(function (absatz) {
      absatz.classList.add("blendet-ein");
    });
    if (maus) {
      magnet_knoepfe();
      kacheln_neigen();
    }
  });

  // Lautstärke-Regler klappt bei Hover, Fokus oder Klick auf (CSS: .volume-container.is-open) und nach 2,5 s Ruhe wieder zu
  function lautstaerke_klappen() {
    const breit = matchMedia("(min-width: 801px)");
    document.querySelectorAll(".video-wrapper .volume-container").forEach(function (feld) {
      let uhr = 0;
      function zu() {
        // Unter dem Cursor oder mit Tastaturfokus bleibt er offen
        if (feld.matches(":hover, :has(:focus-visible)")) {
          uhr = setTimeout(zu, 2500);
          return;
        }
        feld.classList.remove("is-open");
      }
      function auf() {
        feld.classList.add("is-open");
        clearTimeout(uhr);
        uhr = setTimeout(zu, 2500);
      }
      feld.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse") auf();
      });
      feld.addEventListener("pointerleave", function () {
        clearTimeout(uhr);
        uhr = setTimeout(zu, 1200);
      });
      feld.addEventListener("focusin", function () {
        if (feld.matches(":has(:focus-visible)")) auf();
      });
      feld.addEventListener("input", auf);
      // Zu und per Touch: der erste Tipp öffnet nur, schaltet nicht stumm (Handy: kein Regler, Tipp schaltet direkt)
      feld.querySelector(".mute-btn").addEventListener("click", function (event) {
        if (breit.matches && !feld.classList.contains("is-open")) event.stopImmediatePropagation();
        auf();
      }, true);
    });
  }

  // Jedes Wort in ein span.wort mit --i (Nummer) und --t (Anteil 0..1), Struktur (br, spans) bleibt
  function in_woerter(element, klasse) {
    const texte = [];
    const gang = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (gang.nextNode()) {
      texte.push(gang.currentNode);
    }
    const woerter = [];
    texte.forEach(function (text) {
      const stueck = document.createDocumentFragment();
      text.textContent.split(/(\s+)/).forEach(function (teil) {
        if (!teil.trim()) {
          stueck.append(teil);
          return;
        }
        const wort = document.createElement("span");
        wort.className = "wort";
        wort.textContent = teil;
        woerter.push(wort);
        stueck.append(wort);
      });
      text.replaceWith(stueck);
    });
    woerter.forEach(function (wort, i) {
      wort.style.setProperty("--i", i);
      wort.style.setProperty("--t", (i / Math.max(woerter.length - 1, 1)).toFixed(3));
    });
    element.classList.add(klasse);
  }

  // Cursor (aus common.js): dehnt sich in Bewegungsrichtung und drückt sich beim Klicken.
  // Zustände als ein System (CSS): is-link (Pfeil), is-ziehen (Verschieben), is-feld (Textfeld); Play/Pause setzt vorschau.html
  function cursor_leben() {
    let cursor = null;
    let x = 0, y = 0, zeit = 0;
    let ziel = 0, dehnung = 0, winkel = 0, druckZiel = 1, druck = 1, frame = 0;

    function schritt() {
      dehnung += (ziel - dehnung) * 0.3;
      ziel *= 0.8; // ohne neue Bewegung klingt die Dehnung ab
      druck += (druckZiel - druck) * 0.35;
      cursor.style.setProperty("--sx", (1 + dehnung).toFixed(3));
      cursor.style.setProperty("--sy", (1 - dehnung * 0.45).toFixed(3));
      cursor.style.setProperty("--richtung", winkel.toFixed(1) + "deg");
      cursor.style.setProperty("--druck", druck.toFixed(3));
      const ruht = dehnung < 0.002 && ziel < 0.002 && Math.abs(druckZiel - druck) < 0.002;
      frame = ruht ? 0 : requestAnimationFrame(schritt);
    }

    function los() {
      cursor = cursor || document.querySelector(".custom-cursor");
      if (cursor && !frame) {
        frame = requestAnimationFrame(schritt);
      }
    }

    function zustand(element) {
      if (!cursor || !(element instanceof Element)) {
        return;
      }
      // Medien und Videosteuerung haben eigene Zustände; Flyer öffnen schon beim Hover, dort bleibt der Punkt
      const medien = element.closest(".video-kachel__knopf, .video-wrapper, .members-staggered .member-card, .past-shelf");
      cursor.classList.toggle("is-link", !medien && Boolean(element.closest("a, button, label, select, [role='button']")));
      cursor.classList.toggle("is-feld", Boolean(element.closest("input:not([type='checkbox'], [type='range']), textarea")));
      cursor.classList.toggle("is-ziehen", Boolean(element.closest(".members-staggered .member-card")));
    }

    document.addEventListener("pointermove", function (event) {
      if (event.pointerType !== "mouse") {
        return;
      }
      if (zeit) {
        const dx = event.clientX - x, dy = event.clientY - y;
        const tempo = Math.hypot(dx, dy) / Math.max(event.timeStamp - zeit, 1); // px pro ms
        if (tempo > 0.05) {
          winkel = Math.atan2(dy, dx) * 180 / Math.PI;
        }
        ziel = Math.min(tempo * 0.12, 0.35);
      }
      x = event.clientX;
      y = event.clientY;
      zeit = event.timeStamp;
      los();
      zustand(event.target);
    }, { passive: true });

    document.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse") {
        druckZiel = 0.75;
        los();
      }
    });
    document.addEventListener("pointerup", function () {
      druckZiel = 1;
      los();
    });
  }

  // Knöpfe ziehen sich ein paar Pixel zum Cursor, der Inhalt etwas mehr (CSS: --mx/--my)
  function magnet_knoepfe() {
    document.querySelectorAll(".button-link").forEach(function (knopf) {
      knopf.addEventListener("pointermove", function (event) {
        if (event.pointerType !== "mouse") {
          return;
        }
        const r = knopf.getBoundingClientRect();
        knopf.style.setProperty("--mx", (((event.clientX - r.left) / r.width - 0.5) * 10).toFixed(1) + "px");
        knopf.style.setProperty("--my", (((event.clientY - r.top) / r.height - 0.5) * 8).toFixed(1) + "px");
      });
      knopf.addEventListener("pointerleave", function () {
        knopf.style.removeProperty("--mx");
        knopf.style.removeProperty("--my");
      });
    });
  }

  // Video-Kacheln neigen sich zum Cursor (CSS: --kx/--ky am Bild)
  function kacheln_neigen() {
    document.querySelectorAll(".video-kachel__knopf").forEach(function (knopf) {
      knopf.addEventListener("pointermove", function (event) {
        const r = knopf.getBoundingClientRect();
        const fx = Math.min(Math.max((event.clientX - r.left) / r.width, 0), 1);
        const fy = Math.min(Math.max((event.clientY - r.top) / r.height, 0), 1);
        knopf.style.setProperty("--kx", ((0.5 - fy) * 10).toFixed(2) + "deg");
        knopf.style.setProperty("--ky", ((fx - 0.5) * 14).toFixed(2) + "deg");
      });
      knopf.addEventListener("pointerleave", function () {
        knopf.style.removeProperty("--kx");
        knopf.style.removeProperty("--ky");
      });
    });
  }
})();
