// Vorschau: das Polaroid im Trio (Benny) lässt sich verschieben und bleibt dann dort liegen.
// Maus: greifen und ziehen, Neigung und Glanz folgen der Maus.
// Finger: kurz halten hebt es an, dann ziehen; normales Wischen scrollt weiter die Seite.
document.addEventListener("DOMContentLoaded", function () {
  const karte = document.querySelector(".members-staggered .member-card--1");
  if (!karte) {
    return;
  }
  const HALTEN = 250; // ms bis zum Anheben per Finger
  let griff = null;

  function greifen(x, y) {
    const stil = getComputedStyle(karte);
    griff = {
      x: x - (parseFloat(stil.getPropertyValue("--dx")) || 0),
      y: y - (parseFloat(stil.getPropertyValue("--dy")) || 0)
    };
    karte.classList.add("is-gegriffen");
  }

  function ziehen(x, y) {
    karte.style.setProperty("--dx", (x - griff.x) + "px");
    karte.style.setProperty("--dy", (y - griff.y) + "px");
  }

  // Neigung und Glanz zur Zeigerstelle, so wirkt das Polaroid räumlich
  function neigen(x, y) {
    const r = karte.getBoundingClientRect();
    // beim Ziehen kann der Zeiger kurz außerhalb sein: begrenzen
    const fx = Math.min(Math.max((x - r.left) / r.width, 0), 1);
    const fy = Math.min(Math.max((y - r.top) / r.height, 0), 1);
    karte.style.setProperty("--ky", ((fx - 0.5) * 10) + "deg");
    karte.style.setProperty("--kx", ((0.5 - fy) * 8) + "deg");
    karte.style.setProperty("--gx", (100 - fx * 100) + "%");
    karte.style.setProperty("--gy", (100 - fy * 100) + "%");
  }

  function gerade() {
    ["--kx", "--ky", "--gx", "--gy"].forEach(function (name) { karte.style.removeProperty(name); });
  }

  function loslassen() {
    griff = null;
    karte.classList.remove("is-gegriffen");
  }

  // Maus und Stift
  karte.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "touch" || event.button !== 0) {
      return;
    }
    event.preventDefault(); // kein Bild-Ziehen, keine Textauswahl
    karte.setPointerCapture(event.pointerId);
    greifen(event.clientX, event.clientY);
  });
  karte.addEventListener("pointermove", function (event) {
    if (event.pointerType === "touch") {
      return;
    }
    neigen(event.clientX, event.clientY);
    if (griff) {
      ziehen(event.clientX, event.clientY);
    }
  });
  karte.addEventListener("pointerleave", function (event) {
    if (event.pointerType !== "touch") {
      gerade();
    }
  });
  karte.addEventListener("pointerup", function (event) {
    if (event.pointerType !== "touch") {
      loslassen();
    }
  });

  // Finger: erst nach kurzem Halten anheben, sonst gehört die Geste dem Scrollen
  let start = null, timer = 0;
  karte.addEventListener("touchstart", function (event) {
    if (event.touches.length !== 1) {
      return;
    }
    const t = event.touches[0];
    start = { x: t.clientX, y: t.clientY };
    neigen(t.clientX, t.clientY);
    timer = setTimeout(function () {
      greifen(start.x, start.y);
      if (navigator.vibrate) {
        navigator.vibrate(8);
      }
    }, HALTEN);
  }, { passive: true });

  karte.addEventListener("touchmove", function (event) {
    const t = event.touches[0];
    if (griff) {
      event.preventDefault(); // angehoben: nicht scrollen, sondern ziehen
      neigen(t.clientX, t.clientY);
      ziehen(t.clientX, t.clientY);
    } else if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) {
      clearTimeout(timer); // bewegt vor dem Anheben: das ist Scrollen
      start = null;
      gerade();
    }
  }, { passive: false });

  function finger_weg() {
    clearTimeout(timer);
    start = null;
    loslassen();
    gerade();
  }
  karte.addEventListener("touchend", finger_weg);
  karte.addEventListener("touchcancel", finger_weg);
  // Langes Drücken soll kein Kontextmenü öffnen
  karte.addEventListener("contextmenu", function (event) { event.preventDefault(); });
});
