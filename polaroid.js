// Vorschau: das Polaroid im Trio (Benny) lässt sich mit der Maus verschieben und bleibt dann dort liegen.
// Nur Maus/Stift: auf dem Handy würde es mit dem Scrollen kollidieren.
document.addEventListener("DOMContentLoaded", function () {
  const karte = document.querySelector(".members-staggered .member-card--1");
  if (!karte) {
    return;
  }
  let griff = null;

  karte.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "touch" || event.button !== 0) {
      return;
    }
    event.preventDefault(); // kein Bild-Ziehen, keine Textauswahl
    const stil = getComputedStyle(karte);
    griff = {
      x: event.clientX - (parseFloat(stil.getPropertyValue("--dx")) || 0),
      y: event.clientY - (parseFloat(stil.getPropertyValue("--dy")) || 0)
    };
    karte.setPointerCapture(event.pointerId);
    karte.classList.add("is-gegriffen");
  });

  // Neigung und Glanz folgen der Maus, so wirkt das Polaroid räumlich
  karte.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "touch") {
      const r = karte.getBoundingClientRect();
      // beim Ziehen kann die Maus kurz außerhalb sein: begrenzen
      const fx = Math.min(Math.max((event.clientX - r.left) / r.width, 0), 1);
      const fy = Math.min(Math.max((event.clientY - r.top) / r.height, 0), 1);
      karte.style.setProperty("--ky", ((fx - 0.5) * 10) + "deg");
      karte.style.setProperty("--kx", ((0.5 - fy) * 8) + "deg");
      karte.style.setProperty("--gx", (100 - fx * 100) + "%");
      karte.style.setProperty("--gy", (100 - fy * 100) + "%");
    }
    if (griff) {
      karte.style.setProperty("--dx", (event.clientX - griff.x) + "px");
      karte.style.setProperty("--dy", (event.clientY - griff.y) + "px");
    }
  });

  function loslassen() {
    griff = null;
    karte.classList.remove("is-gegriffen");
  }
  karte.addEventListener("pointerleave", function () {
    ["--kx", "--ky", "--gx", "--gy"].forEach(function (name) { karte.style.removeProperty(name); });
  });
  karte.addEventListener("pointerup", loslassen);
  karte.addEventListener("pointercancel", loslassen);
});
