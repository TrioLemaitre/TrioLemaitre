// Gips-Relief im Hero (nur Vorschau): das Video wird per WebGL2 in einer Teal-Gipswand gezeichnet.
// Standard: die Helligkeit des Farbvideos bestimmt den Blauton. Zum Vergleich mit ?hero=tiefe: Relief aus dem Tiefenvideo.
// Die Cursor-Spur lässt das Relief aus der Wand treten, danach sinkt es langsam wieder ein.
// Ohne Maus, bei reduzierter Bewegung oder ohne WebGL2 bleibt das Video mit Teal-Filter wie bisher.
function init_hero_relief() {
  const hero = document.querySelector(".hero");
  const video = hero && hero.querySelector(".hero-video");
  if (!video || !matchMedia("(hover: hover) and (pointer: fine)").matches
    || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "hero-relief";
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;

  const VS = `#version 300 es
    in vec2 p; out vec2 uv;
    void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

  // Spur: alter Wert klingt fleckig ab, dazu ein großer, weicher Pinsel entlang der Mausstrecke a→b.
  // Rauschen (fbm, langsam treibend) verformt den Pinselrand und das Abklingen, damit es kein glatter Kreis ist.
  const SPUR_FS = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 o;
    uniform sampler2D prev; uniform vec2 a, b; uniform float aspect, staerke, zeit;
    float zufall(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float rauschen(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(zufall(i), zufall(i + vec2(1.0, 0.0)), f.x), mix(zufall(i + vec2(0.0, 1.0)), zufall(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) { return rauschen(p) * 0.55 + rauschen(p * 2.1 + 3.7) * 0.3 + rauschen(p * 4.3 + 7.1) * 0.15; }
    void main() {
      vec2 s = vec2(aspect, 1.0), q = uv * s, pa = (uv - a) * s, ba = (b - a) * s;
      float d = length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
      d += (fbm(q * 3.0 + zeit * 0.15) - 0.5) * 0.3; // ausgefranster Rand
      float pinsel = smoothstep(0.32, 0.0, d);
      // Abklingen mindestens 0.0022 pro Bild: kleiner rundet die 8-Bit-Textur auf den alten Wert zurück und die Spur bliebe stehen
      float v = texture(prev, uv).r * 0.995 - (0.0022 + 0.0025 * fbm(q * 7.0 - zeit * 0.1));
      o = vec4(clamp(v + pinsel * pinsel * staerke, 0.0, 1.0));
    }`;

  // Relief nur in Blautönen der Seite: Wand --color-blue, Schatten dunkleres Blau, Lichtkanten --color-blue-light.
  // Die Steigung kommt aus einer Ebenen-Anpassung über 16 Punkte im Radius R (Pixel): das glättet
  // Kompressionsblöcke und 8-Bit-Stufen des Tiefenvideos, die einfache Nachbar-Differenzen als Vierecke zeigen würden.
  const RELIEF_FS = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 o;
    uniform sampler2D video, spur; uniform vec2 res, cover;
    uniform vec3 blau, blauHell; uniform bool helligkeit;
    const float R = 12.0, TIEFE = 260.0;
    float hoehe(vec2 p) { return texture(video, (p - 0.5) * cover + 0.5).r; }
    // t = 0.5 ist die flache Wand (genau --color-blue), darunter dunkleres Blau, darüber --color-blue-light
    vec3 blauton(float t) { return t < 0.5 ? mix(blau * 0.45, blau, t * 2.0) : mix(blau, blauHell, (t - 0.5) * 2.0); }
    void main() {
      // Die Spur blendet nur die Schattierung ein (statt die Höhe anzuheben): sonst wirft die Spur selbst eine Scheibe mit Rand
      float m = texture(spur, uv).r;
      float sichtbar = mix(0.06, 1.0, m * m * (3.0 - 2.0 * m));
      float korn = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      if (helligkeit) {
        float hell = dot(texture(video, (uv - 0.5) * cover + 0.5).rgb, vec3(0.2126, 0.7152, 0.0722));
        o = vec4(blauton(clamp(mix(0.5, smoothstep(0.0, 0.85, hell), sichtbar) + korn * 0.03, 0.0, 1.0)), 1.0);
        return;
      }
      float h0 = hoehe(uv), summe = 0.0, gewicht = 0.0, mitte = 0.0;
      vec2 g = vec2(0.0);
      for (int i = 0; i < 16; i++) {
        float r = sqrt((float(i) + 0.5) / 16.0) * R, w = 1.0 - r / (R * 1.2);
        vec2 off = vec2(cos(float(i) * 2.39996), sin(float(i) * 2.39996)) * r;
        float h = hoehe(uv + off / res);
        g += (h - h0) * off * w;
        summe += r * r * w * 0.5;
        mitte += h * w;
        gewicht += w;
      }
      g /= summe; // Höhe pro Pixel
      float mulde = max(mitte / gewicht - h0, 0.0); // tiefer als die Umgebung: leicht verschattet
      vec2 s = g * TIEFE;
      s /= 1.0 + length(s) * 0.6; // große Tiefensprünge (Silhouetten) als runde Kante statt dunkler Klippe
      vec3 n = normalize(vec3(-s, 1.0));
      vec3 l = normalize(vec3(-0.6, 0.7, 0.8));
      float licht = mix(l.z, dot(n, l), sichtbar);
      float t = clamp(0.5 + (licht - l.z) * 2.4 - mulde * 4.0 * sichtbar + korn * 0.03, 0.0, 1.0);
      o = vec4(blauton(t), 1.0);
    }`;

  function programm(fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function ([typ, quelle]) {
      const s = gl.createShader(typ);
      gl.shaderSource(s, quelle);
      gl.compileShader(s);
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  const spurProg = programm(SPUR_FS);
  const reliefProg = programm(RELIEF_FS);
  if (!spurProg || !reliefProg) return;
  // Zusammenschnitt in Farbe oder als Tiefenvideo (hell = nah, erzeugt lokal mit Video Depth Anything Small), beide bildgleich
  const tiefe = new URLSearchParams(location.search).get("hero") === "tiefe";
  const farbvideo = video.src;
  video.src = tiefe ? video.dataset.tiefe : video.dataset.helligkeit;
  hero.classList.add("hat-tiefe"); // Video und Blur-Linse sofort ausblenden, die Wand blendet ein
  const ort = function (p, name) { return gl.getUniformLocation(p, name); };

  // Farben aus den CSS-Variablen der Seite (general.css)
  const css = getComputedStyle(document.documentElement);
  function farbe(name, ersatz) {
    const hex = (css.getPropertyValue(name).trim() || ersatz).replace("#", "");
    return [0, 2, 4].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; });
  }
  gl.useProgram(reliefProg);
  gl.uniform1i(ort(reliefProg, "helligkeit"), tiefe ? 0 : 1);
  gl.uniform3fv(ort(reliefProg, "blau"), farbe("--color-blue", "#79a8ba"));
  gl.uniform3fv(ort(reliefProg, "blauHell"), farbe("--color-blue-light", "#a9c9d3"));

  // Ein Dreieck über den ganzen Bildschirm
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function textur(filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const videoTex = textur(gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  // Spur als Ping-Pong-Paar in Viertelauflösung (sie ist ohnehin weich)
  const spur = [0, 1].map(function () { return { tex: textur(gl.LINEAR), fbo: gl.createFramebuffer() }; });
  let quelle = 0, spurB = 1, spurH = 1;

  function groesse() {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight));
    spurB = Math.max(1, canvas.width >> 2);
    spurH = Math.max(1, canvas.height >> 2);
    spur.forEach(function (s) {
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, spurB, spurH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
    });
  }

  // Maus in Textur-Koordinaten (y nach oben); getBoundingClientRect berücksichtigt das scale der Intro-Animation
  let maus = null, letzte = null;
  hero.addEventListener("pointermove", function (event) {
    const box = canvas.getBoundingClientRect();
    maus = [(event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height];
  }, { passive: true });
  hero.addEventListener("pointerleave", function () { maus = null; });

  function spur_schritt() {
    const ziel = 1 - quelle;
    gl.bindFramebuffer(gl.FRAMEBUFFER, spur[ziel].fbo);
    gl.viewport(0, 0, spurB, spurH);
    gl.useProgram(spurProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, spur[quelle].tex);
    gl.uniform1i(ort(spurProg, "prev"), 0);
    gl.uniform2fv(ort(spurProg, "a"), letzte || maus || [-9, -9]);
    gl.uniform2fv(ort(spurProg, "b"), maus || [-9, -9]);
    gl.uniform1f(ort(spurProg, "aspect"), canvas.width / canvas.height);
    gl.uniform1f(ort(spurProg, "staerke"), maus ? 0.12 : 0);
    gl.uniform1f(ort(spurProg, "zeit"), performance.now() / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    quelle = ziel;
    letzte = maus;
  }

  // Die Spur läuft in festem 60-Hz-Takt, damit sie auf 120/144-Hz-Bildschirmen nicht schneller verblasst
  const TAKT = 1000 / 60;
  let laeuft = false, frame = 0, sichtbar = false, akku = 0, zuletzt = 0;
  function zeichnen(jetzt) {
    frame = laeuft ? requestAnimationFrame(zeichnen) : 0;
    // Bis das Video lädt, bleibt die Textur schwarz: glatte Wand, das Relief wächst dann heraus
    if (video.readyState >= 2) {
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video);
    }

    akku = Math.min(akku + (jetzt - (zuletzt || jetzt)), 3 * TAKT); // nach Pausen höchstens 3 Schritte nachholen
    zuletzt = jetzt;
    while (akku >= TAKT) {
      spur_schritt();
      akku -= TAKT;
    }

    const va = (video.videoWidth / video.videoHeight) || 16 / 9, ca = canvas.width / canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(reliefProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, spur[quelle].tex);
    gl.uniform1i(ort(reliefProg, "video"), 0);
    gl.uniform1i(ort(reliefProg, "spur"), 1);
    gl.uniform2f(ort(reliefProg, "res"), canvas.width, canvas.height);
    gl.uniform2fv(ort(reliefProg, "cover"), ca > va ? [1, va / ca] : [ca / va, 1]); // wie object-fit: cover
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    hero.classList.add("hat-relief");
  }

  function starten(an) {
    laeuft = an && !document.hidden && sichtbar;
    if (laeuft && !frame) frame = requestAnimationFrame(zeichnen);
  }

  video.after(canvas);
  groesse();
  new ResizeObserver(groesse).observe(canvas);
  new IntersectionObserver(function (eintraege) {
    sichtbar = eintraege[0].isIntersecting;
    starten(true);
  }).observe(hero);
  document.addEventListener("visibilitychange", function () { starten(true); });
  // Kontext verloren: zurück zum Farbvideo mit Teal-Filter
  canvas.addEventListener("webglcontextlost", function () {
    laeuft = false;
    hero.classList.remove("hat-relief", "hat-tiefe");
    video.src = farbvideo;
    video.play();
  });
}
