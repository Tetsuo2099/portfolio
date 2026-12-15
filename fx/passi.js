// Agenzia — «Quattro passi»: lo sciame del Lab 3D (modulo 08) accanto ai passi del metodo.
// A ogni passo i punti si sfaldano e si ricompongono: ASCOLTO → onda sonora · IDEA → scintilla ·
// PROGETTO → griglia in prospettiva · CONSEGNA → il marchio JD. Un solo colore: bianco caldo, oro sui punti in corsa.
// Senza WebGL 2 o con «riduci movimento» la sezione resta la griglia di testo a quattro colonne.
import * as THREE from "./three.module.min.js";
import { postFx } from "./post.js";
import { sciame } from "./sciame.js";
import { formaMarchio } from "./forme-servizi.js";

const sez = document.querySelector(".passi-3d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const webgl = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();

const vuoto = (n) => new Float32Array(n * 4);
const metti = (a, k, x, y, z) => { a[k * 4] = x; a[k * 4 + 1] = y; a[k * 4 + 2] = z; a[k * 4 + 3] = 1; };
function mescola(a) {
  const n = a.length / 4;
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    for (let c = 0; c < 4; c++) { const t = a[k * 4 + c]; a[k * 4 + c] = a[j * 4 + c]; a[j * 4 + c] = t; }
  }
  return a;
}

// ASCOLTO: cinque fili d'onda sovrapposti, come una voce registrata; l'ampiezza cresce al centro e si spegne ai lati
function formaOnda(n) {
  const a = vuoto(n), fili = 5;
  for (let k = 0; k < n; k++) {
    const f = k % fili, x = (Math.random() * 2 - 1) * 1.9;
    const busta = Math.exp(-x * x * 0.9);
    const y = busta * 0.75 * Math.sin(x * (5 + f * 1.3) + f * 1.1) * (1 - f * 0.13);
    metti(a, k, x, y + (Math.random() - 0.5) * 0.025, (f - 2) * 0.12 + (Math.random() - 0.5) * 0.04);
  }
  return mescola(a);
}

// IDEA: un nucleo denso da cui partono raggi, come una scintilla
function formaScintilla(n) {
  const a = vuoto(n), raggi = 28, dir = [];
  for (let r = 0; r < raggi; r++) {           // direzioni sparse sulla sfera (Fibonacci), lunghezze alterne
    const y = 1 - (r / (raggi - 1)) * 2, q = Math.sqrt(1 - y * y), t = r * Math.PI * (3 - Math.sqrt(5));
    dir.push([Math.cos(t) * q, y, Math.sin(t) * q, r % 2 ? 1.05 : 1.6]);
  }
  for (let k = 0; k < n; k++) {
    if (Math.random() < 0.38) {               // nucleo
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u), rr = 0.32 * Math.cbrt(Math.random());
      metti(a, k, Math.cos(t) * q * rr, u * rr, Math.sin(t) * q * rr);
    } else {                                  // raggio: più fitto vicino al centro
      const [x, y, z, L] = dir[Math.floor(Math.random() * raggi)], s = 0.3 + Math.pow(Math.random(), 1.6) * L;
      const j = 0.015 + s * 0.012;
      metti(a, k, x * s + (Math.random() - 0.5) * j, y * s + (Math.random() - 0.5) * j, z * s + (Math.random() - 0.5) * j);
    }
  }
  return mescola(a);
}

// PROGETTO: una griglia 3D (reticolo 4×4×4 sugli spigoli), vista di tre quarti come un disegno tecnico
function formaGriglia(n) {
  const a = vuoto(n), m = 4, h = 1.05, passo = (2 * h) / (m - 1);
  const rx = 0.5, ry = 0.7, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  for (let k = 0; k < n; k++) {
    const asse = Math.floor(Math.random() * 3);
    const i1 = -h + Math.floor(Math.random() * m) * passo, i2 = -h + Math.floor(Math.random() * m) * passo;
    const t = (Math.random() * 2 - 1) * h, j = () => (Math.random() - 0.5) * 0.02;
    let [x, y, z] = asse === 0 ? [t, i1, i2] : asse === 1 ? [i1, t, i2] : [i1, i2, t];
    x += j(); y += j(); z += j();
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    metti(a, k, x, y, z);
  }
  return mescola(a);
}

async function avvia() {
  const touch = matchMedia("(pointer: coarse)").matches;
  const palco = sez.querySelector(".passi-palco"), canvas = sez.querySelector(".passi-canvas");
  const passi = [...sez.querySelectorAll(".passo")];
  sez.classList.add("attivo");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 6.5);

  const sc = sciame(renderer, { touch, colore: "#a39a8a", accento: "#e9d9bd", scintille: 0.05, durata: 1.3, molla: 10 });
  scena.add(sc.oggetto);
  // [nome, punti, gira]: le forme piatte (onda, marchio) dondolano soltanto
  const forme = [
    ["onda", formaOnda(sc.n), false], ["scintilla", formaScintilla(sc.n), true],
    ["griglia", formaGriglia(sc.n), true], ["marchio", formaMarchio(sc.n), false],
  ];
  forme.forEach(([nome, arr]) => sc.aggiungiForma(nome, arr));

  const fx = postFx(renderer, { touch, reduce });
  fx.imposta({ bloom: 0.5, soglia: 0.85, raggio: 0.8, aberrazione: 0.08, vignetta: 0, morbidezza: 0.7, grana: 0, contrasto: 1.05, saturazione: 1.1 }, 0);

  function misura() {
    const w = palco.clientWidth, h = palco.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const s = Math.min(1, (w / h) * 0.95);            // su schermi stretti la forma si rimpicciolisce per restare intera
    sc.oggetto.scale.setScalar(s);
    sc.imposta({ opacita: w < 500 ? 0.4 : 0.5 });
  }
  misura();
  addEventListener("resize", misura);

  let attuale = -1;
  function vaiA(i) {
    if (i === attuale) return;
    if (attuale >= 0) { fx.impulso.aberrazione = Math.max(fx.impulso.aberrazione, 0.7); fx.impulso.bloom = Math.max(fx.impulso.bloom, 0.3); }
    attuale = i;
    sc.forma(forme[i][0]);
    passi.forEach((p, k) => p.classList.toggle("corrente", k === i));
  }
  // il passo corrente è quello che attraversa la fascia centrale dello schermo
  const io = new IntersectionObserver((voci) => {
    voci.forEach((v) => { if (v.isIntersecting) vaiA(passi.indexOf(v.target)); });
  }, { rootMargin: "-45% 0px -45% 0px" });
  passi.forEach((p) => io.observe(p));
  vaiA(0);

  let ultimo = performance.now(), mx = 0, my = 0, giro = 0, tempo = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  function fotogramma(ora) {
    const dt = Math.min((ora - ultimo) / 1000, 1 / 20); ultimo = ora; tempo += dt;
    const k = 1 - Math.exp(-dt * 1.8);
    if (forme[attuale][2]) giro += dt * 0.22;
    else giro += (Math.round(giro / (2 * Math.PI)) * 2 * Math.PI + Math.sin(tempo * 0.4) * 0.3 - giro) * k;
    sc.punti.rotation.y = giro;
    sc.oggetto.rotation.y += (mx * 0.35 - sc.oggetto.rotation.y) * (1 - Math.exp(-dt * 1.5));
    sc.oggetto.rotation.x += (my * 0.25 - sc.oggetto.rotation.x) * (1 - Math.exp(-dt * 1.5));
    sc.aggiorna(dt, camera);
    fx.impulso.aberrazione *= Math.exp(-dt * 4.5);
    fx.impulso.bloom *= Math.exp(-dt * 4.5);
    renderer.render(scena, camera);
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { ultimo = performance.now(); renderer.setAnimationLoop(fotogramma); }
    else renderer.setAnimationLoop(null);
  }, { rootMargin: "100px 0px" }).observe(sez);
}

if (sez && !reduce && webgl) avvia().catch((e) => { sez.classList.remove("attivo"); console.warn("passi 3D non disponibili:", e); });
