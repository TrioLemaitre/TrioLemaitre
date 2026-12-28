// Fade-Sections: siehe styles/fade-sections.css. Ohne dieses Script bleibt die Seite unverändert.
document.addEventListener("DOMContentLoaded", function () {
  const content = document.getElementById("content");
  const sections = content && content.querySelectorAll(":scope > section");

  if (!sections || !sections.length || !("IntersectionObserver" in window)) {
    return;
  }

  // Farben lesen, bevor die Sektionen durchsichtig werden
  const colors = new Map();
  sections.forEach(function (section) {
    colors.set(section, getComputedStyle(section).backgroundColor);
  });
  // Hinter der Hero liegt schon die Farbe der ersten Section danach, damit beim Runterscrollen kein Blau durchblitzt
  const hero = content.querySelector(":scope > section.hero");
  const afterHero = hero && hero.nextElementSibling;
  if (afterHero && colors.has(afterHero)) {
    colors.set(hero, colors.get(afterHero));
  }

  const root = document.documentElement;
  root.classList.add("fade-sections");

  // Aktiv ist die Sektion, die die Bildschirmmitte schneidet. Per Rechteck statt entry.isIntersecting,
  // weil der erste Observer-Aufruf beim Laden zu früh kommen kann.
  function update() {
    const middle = window.innerHeight / 2;
    let current = null;
    sections.forEach(function (section) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= middle && rect.bottom > middle) {
        current = section;
      }
    });
    // Mitte liegt schon im Footer (z. B. Sprung ans Seitenende): letzte Sektion bleibt sichtbar
    const last = sections[sections.length - 1];
    const lastRect = last.getBoundingClientRect();
    if (!current && lastRect.height && lastRect.bottom <= middle) {
      current = last;
    }
    if (!current) {
      return;
    }
    sections.forEach(function (section) {
      section.classList.toggle("is-current", section === current);
    });
    content.style.backgroundColor = colors.get(current);
    // Erster Zustand steht ohne Animation, danach Übergänge an
    if (!root.classList.contains("is-ready")) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          root.classList.add("is-ready");
        });
      });
    }
  }

  const observer = new IntersectionObserver(update, {
    rootMargin: "-50% 0px -50% 0px",
    threshold: 0
  });

  sections.forEach(function (section) {
    observer.observe(section);
  });
  update();
  window.addEventListener("load", update);
});
