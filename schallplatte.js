// Vorschau, Header-Option "Platte": Navigation als Schallplatte unten am Rand (siehe styles/schallplatte.css).
// Die Platte dreht beim Scrollen mit. Antippen oder Wischen klappt sie aus und zeigt alle Punkte zur Auswahl.
document.addEventListener("DOMContentLoaded", function () {
  const content = document.getElementById("content");
  if (!content) {
    return;
  }

  const PUNKTE = [["sound", "Sound"], ["events", "Events"], ["band", "Trio"], ["kontakt", "Booking"]];
  const SCHRITT = 44; // Grad zwischen zwei Punkten
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");

  const nav = document.createElement("nav");
  nav.className = "platte";
  nav.setAttribute("aria-label", "Hauptnavigation");
  // Bahn ab unten im Uhrzeigersinn: 50 % liegt oben, dort steht der Text aufrecht
  nav.innerHTML = '<div class="platte-scheibe"><svg viewBox="-100 -100 200 200" aria-hidden="false">'
    + '<defs><path id="platte-bahn" d="M0 80A80 80 0 1 1 0-80A80 80 0 1 1 0 80"/></defs>'
    + PUNKTE.map(function (punkt, i) {
      return '<a href="#' + punkt[0] + '" data-i="' + i + '" transform="rotate(' + i * SCHRITT + ')">'
        + '<text><textPath href="#platte-bahn" startOffset="50%" text-anchor="middle">' + punkt[1] + '</textPath></text></a>';
    }).join("")
    + '</svg></div><div class="platte-glanz" aria-hidden="true"></div>';
  document.body.appendChild(nav);

  const scheibe = nav.querySelector(".platte-scheibe");
  const links = Array.from(nav.querySelectorAll("a"));
  const sektionen = PUNKTE.map(function (punkt) { return document.getElementById(punkt[0]); });
  if (sektionen.some(function (s) { return !s; })) {
    nav.remove();
    return;
  }

  // Stellung in Punkten (0 = Sound oben, 1 = Events oben ...), federnd zum Ziel
  let stand = 0, tempo = 0, ziel = 0;
  let laeuft = false, letzteZeit = 0, aktiv = -1, offen = false;
  let gesperrtBis = null, sperrTimer = 0; // nach dem Loslassen: Scroll darf das Ziel nicht überschreiben

  function zeichnen() {
    scheibe.style.transform = "rotate(" + (-stand * SCHRITT) + "deg)";
    // Aufgeklappt steht die Platte zwischen den Punkten: markiert bleibt die aktuelle Sektion
    const n = Math.round(Math.min(Math.max(offen ? scroll_punkt() : stand, 0), PUNKTE.length - 1));
    if (n !== aktiv) {
      aktiv = n;
      links.forEach(function (link, i) {
        link.classList.toggle("is-active", i === n);
        if (i === n) { link.setAttribute("aria-current", "true"); } else { link.removeAttribute("aria-current"); }
      });
    }
  }

  // Unterdämpfte Feder: schwingt leicht über, das gibt das Bouncige
  function schritt(jetzt) {
    const dt = Math.min((jetzt - letzteZeit) / 1000, 0.05);
    letzteZeit = jetzt;
    tempo += (180 * (ziel - stand) - 15 * tempo) * dt;
    stand += tempo * dt;
    if (Math.abs(ziel - stand) < 0.001 && Math.abs(tempo) < 0.001) {
      stand = ziel;
      tempo = 0;
      laeuft = false;
    }
    zeichnen();
    if (laeuft) {
      requestAnimationFrame(schritt);
    }
  }

  function setze_ziel(wert) {
    ziel = wert;
    if (ruhig.matches) {
      stand = ziel;
      zeichnen();
      return;
    }
    if (!laeuft) {
      laeuft = true;
      letzteZeit = performance.now();
      requestAnimationFrame(schritt);
    }
  }

  // Scrollstelle -> Punkt: oben an Sektion i heißt Punkt i, dazwischen linear
  function scroll_punkt() {
    const max = content.scrollHeight - content.clientHeight;
    const oben = content.getBoundingClientRect().top - content.scrollTop;
    const marken = sektionen.map(function (s) { return Math.min(s.getBoundingClientRect().top - oben, max); });
    const y = content.scrollTop;
    for (let i = 1; i < marken.length; i++) {
      if (y < marken[i]) {
        return i - 1 + Math.max(y - marken[i - 1], 0) / Math.max(marken[i] - marken[i - 1], 1);
      }
    }
    return marken.length - 1;
  }

  function beim_scrollen() {
    // Sichtbar, sobald die zweite Sektion die halbe Bildschirmhöhe erreicht
    nav.classList.toggle("is-shown", sektionen[0].getBoundingClientRect().top - content.getBoundingClientRect().top < content.clientHeight / 2);
    nav.classList.add("is-eingefahren");
    schliessen();
    const punkt = scroll_punkt();
    if (gesperrtBis !== null) {
      if (Math.abs(punkt - gesperrtBis) > 0.01) {
        return;
      }
      entsperren();
    }
    // Beim Scrollen direkt mitdrehen, ohne Feder (die gibt es nur beim Auf- und Zuklappen)
    stand = ziel = punkt;
    tempo = 0;
    zeichnen();
  }

  function entsperren() {
    gesperrtBis = null;
    clearTimeout(sperrTimer);
  }

  // Langsamer Anker-Scroll wie bei den Hero-Knöpfen (common.js)
  init_slow_anchor_scroll(".platte a");

  // Antippen der Platte (nicht eines Worts): ausklappen und so drehen, dass alle Punkte mittig zu sehen sind.
  // Scrollen, ein Wort wählen oder woanders hintippen klappt sie wieder zu.
  function oeffnen() {
    offen = true;
    nav.classList.add("is-offen");
    nav.classList.remove("is-eingefahren");
    entsperren();
    setze_ziel((PUNKTE.length - 1) / 2);
  }

  function schliessen() {
    if (!offen) {
      return;
    }
    offen = false;
    nav.classList.remove("is-offen");
    setze_ziel(gesperrtBis !== null ? gesperrtBis : scroll_punkt());
  }

  // Wischen über die Platte klappt sie auch auf; der Klick, der danach evtl. noch kommt, zählt nicht
  let wisch = null, nachWisch = false;
  nav.addEventListener("pointerdown", function (event) {
    wisch = { x: event.clientX, y: event.clientY, auf: false };
    nachWisch = false;
  });
  nav.addEventListener("pointermove", function (event) {
    if (wisch && !wisch.auf && Math.hypot(event.clientX - wisch.x, event.clientY - wisch.y) > 8) {
      wisch.auf = true;
      oeffnen();
    }
  });
  function wisch_ende() {
    nachWisch = !!(wisch && wisch.auf);
    wisch = null;
  }
  nav.addEventListener("pointerup", wisch_ende);
  nav.addEventListener("pointercancel", wisch_ende);

  nav.addEventListener("click", function (event) {
    if (nachWisch) {
      nachWisch = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const link = event.target.closest("a");
    // Eingeklappt ist die Platte nur Anzeige: Antippen klappt aus, Links gelten erst im Menü (Tastatur: detail 0, darf immer)
    if (link && !offen && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
      oeffnen();
      return;
    }
    if (!link) {
      if (offen) { schliessen(); } else { oeffnen(); }
      return;
    }
    // Echte Klicks auf Links sperren das Ziel, damit der Anker-Scroll die Platte nicht zurückdreht
    if (event.isTrusted) {
      gesperrtBis = Number(link.dataset.i);
      clearTimeout(sperrTimer);
      sperrTimer = setTimeout(function () { entsperren(); beim_scrollen(); }, 3000);
      setze_ziel(gesperrtBis);
      offen = false;
      nav.classList.remove("is-offen");
    }
  }, true);

  document.addEventListener("pointerdown", function (event) {
    if (!nav.contains(event.target)) {
      schliessen();
    }
  });

  // Maus auf der Platte oder Tastatur: per Hover/Fokus wieder ausfahren dürfen
  nav.addEventListener("pointermove", function (event) {
    if (event.pointerType === "mouse") {
      nav.classList.remove("is-eingefahren");
    }
  });
  nav.addEventListener("focusin", function () { nav.classList.remove("is-eingefahren"); });

  content.addEventListener("scroll", beim_scrollen, { passive: true });
  window.addEventListener("resize", beim_scrollen);
  window.addEventListener("load", beim_scrollen);
  stand = ziel = scroll_punkt();
  zeichnen();
  beim_scrollen();
});
