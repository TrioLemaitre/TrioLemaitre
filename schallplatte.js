// Vorschau, Header-Option "Platte": Navigation als Schallplatte unten am Rand (siehe styles/schallplatte.css).
// Die Platte dreht beim Scrollen mit. Man kann sie auch selbst drehen: sie folgt dem Finger direkt,
// und beim Loslassen scrollt die Seite zum Punkt, der oben steht.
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
  let laeuft = false, letzteZeit = 0, aktiv = -1;
  let gesperrtBis = null, sperrTimer = 0; // nach dem Loslassen: Scroll darf das Ziel nicht überschreiben

  function zeichnen() {
    scheibe.style.transform = "rotate(" + (-stand * SCHRITT) + "deg)";
    const n = Math.round(Math.min(Math.max(stand, 0), PUNKTE.length - 1));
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
    if (!ziehen) {
      nav.classList.add("is-eingefahren");
    }
    const punkt = scroll_punkt();
    if (gesperrtBis !== null) {
      if (Math.abs(punkt - gesperrtBis) > 0.01) {
        return;
      }
      entsperren();
    }
    // Beim Scrollen direkt mitdrehen, ohne Feder (die gibt es nur beim Drehen von Hand)
    if (!ziehen) {
      stand = ziel = punkt;
      tempo = 0;
      zeichnen();
    }
  }

  function entsperren() {
    gesperrtBis = null;
    clearTimeout(sperrTimer);
  }

  function gehe_zu(i) {
    gesperrtBis = i;
    clearTimeout(sperrTimer);
    sperrTimer = setTimeout(function () { entsperren(); beim_scrollen(); }, 3000);
    setze_ziel(i);
    links[i].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    if (Math.abs(scroll_punkt() - i) < 0.01) {
      entsperren();
    }
  }

  // Langsamer Anker-Scroll wie bei den Hero-Knöpfen (common.js)
  init_slow_anchor_scroll(".platte a");

  // Drehen mit Finger oder Maus
  let ziehen = null; // { lx, roh, bewegt, n, x, y }

  // Bildschirmpunkt -> Winkel auf der geneigten Platte (0 = oben, im Uhrzeigersinn).
  // Die Neigung dreht um die Plattenmitte, die bleibt also an ihrer ungeneigten Stelle.
  function winkel(event) {
    const stil = getComputedStyle(nav);
    const d = parseFloat(stil.width);
    const t = parseFloat(stil.getPropertyValue("--neigung")) * Math.PI / 180;
    const p = parseFloat(stil.getPropertyValue("--perspektive"));
    const xs = event.clientX - innerWidth / 2;
    const hub = parseFloat(stil.getPropertyValue("--hub")) / 100 * d || 0;
    const ys = event.clientY - (innerHeight - parseFloat(stil.bottom) - d / 2 + hub);
    // Perspektive umkehren: ys = y·cos t · p / (p − y·sin t), xs = x · p / (p − y·sin t)
    const y = ys * p / (p * Math.cos(t) + ys * Math.sin(t));
    const x = xs * (p - y * Math.sin(t)) / p;
    return Math.atan2(x, -y) * 180 / Math.PI;
  }

  // Maus auf der Platte oder Tastatur: wieder ausfahren dürfen (Finger fährt sie nicht aus)
  nav.addEventListener("pointermove", function (event) {
    if (event.pointerType === "mouse") {
      nav.classList.remove("is-eingefahren");
    }
  });
  nav.addEventListener("focusin", function () { nav.classList.remove("is-eingefahren"); });

  nav.addEventListener("pointerdown", function (event) {
    if (event.button !== 0) {
      return;
    }
    ziehen = { lx: event.clientX, roh: stand, bewegt: 0, n: Math.round(stand), x: event.clientX, y: event.clientY };
    entsperren();
  });

  nav.addEventListener("pointermove", function (event) {
    if (!ziehen) {
      return;
    }
    // Nur waagerechtes Wischen dreht: rechts = im Uhrzeigersinn, egal wo der Finger liegt.
    // So bleibt die Richtung auch stabil, während die Platte beim Drehen hochfährt
    // (über den Winkel zur Mitte drehte es dabei, nahe der Mitte und unterhalb falsch herum).
    // Maßstab: die Wörter laufen auf 40 % des Durchmessers
    const delta = (event.clientX - ziehen.lx) / (0.4 * nav.offsetWidth) * 180 / Math.PI;
    ziehen.lx = event.clientX;
    ziehen.bewegt = Math.max(ziehen.bewegt, Math.hypot(event.clientX - ziehen.x, event.clientY - ziehen.y));
    if (ziehen.bewegt < 6) {
      return;
    }
    // Erst jetzt einfangen: sonst landet ein Tippen auf einem Link nicht beim Link
    if (!nav.classList.contains("is-dragging")) {
      nav.classList.add("is-dragging");
      nav.classList.remove("is-eingefahren");
      nav.setPointerCapture(event.pointerId);
    }
    ziehen.roh = Math.min(Math.max(ziehen.roh - delta / SCHRITT, -0.4), PUNKTE.length - 0.6);
    const n = Math.min(Math.max(Math.round(ziehen.roh), 0), PUNKTE.length - 1);
    if (n !== ziehen.n) {
      ziehen.n = n;
      if (navigator.vibrate) {
        navigator.vibrate(4);
      }
    }
    stand = ziel = ziehen.roh;
    tempo = 0;
    zeichnen();
  });

  function loslassen(event) {
    if (!ziehen) {
      return;
    }
    const war = ziehen;
    ziehen = null;
    nav.classList.remove("is-dragging");
    if (war.bewegt >= 6) {
      gehe_zu(war.n);
      return;
    }
    // Tippen: der Link selbst bekommt seinen Klick; daneben auf die Platte -> nächster Punkt in der Richtung
    if (event.type === "pointerup" && !event.target.closest("a")) {
      const versatz = -winkel(event) / SCHRITT;
      const i = Math.min(Math.max(Math.round(stand - versatz), 0), PUNKTE.length - 1);
      gehe_zu(i);
    } else {
      setze_ziel(scroll_punkt());
    }
  }
  nav.addEventListener("pointerup", loslassen);
  nav.addEventListener("pointercancel", loslassen);

  // Nach einem Dreh-Zug keinen Link-Klick auslösen; echte Klicks auf Links sperren das Ziel
  nav.addEventListener("click", function (event) {
    const link = event.target.closest("a");
    if (event.isTrusted && link) {
      gesperrtBis = Number(link.dataset.i);
      clearTimeout(sperrTimer);
      sperrTimer = setTimeout(function () { entsperren(); beim_scrollen(); }, 3000);
      setze_ziel(gesperrtBis);
    }
  }, true);

  content.addEventListener("scroll", beim_scrollen, { passive: true });
  window.addEventListener("resize", beim_scrollen);
  window.addEventListener("load", beim_scrollen);
  stand = ziel = scroll_punkt();
  zeichnen();
  beim_scrollen();
});
