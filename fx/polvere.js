// Parole fatte di polvere d'oro. Dal Lab 3D, modulo 08 (sciame.js). Un solo canvas per pagina, fisso a tutto schermo,
// che non prende i clic: ogni parola ha il suo sciame, disegnato solo dentro la sua zona (la sezione che la contiene,
// con lo scissor) e solo mentre la zona è a schermo. Lo sciame si aggancia in ogni fotogramma al box della parola
// (1 px CSS = u unità del mondo sul piano z=0). Il testo HTML resta (Google, screen reader, layout) ma invisibile.
//
// La parola si compone da una nuvola quando arriva; al passaggio del mouse si sfalda e si ricompone; il cursore
// apre un varco nella polvere.
import * as THREE from "./three.module.min.js";
import { sciame } from "./sciame.js?v=3";
import { campiona, sfalda, dimPer } from "./campiona.js";

const ORO = "#c4b49c", LUCE = "#fff3dc";
let palco = null;

function creaPalco(touch) {
  const canvas = document.createElement("canvas");
  canvas.className = "fx-polvere";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  document.body.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);   // il canvas sta sopra la pagina: va pulito trasparente, mai nero
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 6.5);
  const tanMezzo = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const P = { renderer, camera, touch, u: 1, voci: [], girando: false };

  // Sul telefono la barra dell'indirizzo cambia innerHeight mentre si scorre: il canvas usa l'altezza GRANDE
  // dello schermo (100lvh), fissa, così la polvere resta agganciata al testo e non si ricalcola a ogni scroll.
  const sonda = document.createElement("div");
  sonda.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.append(sonda);
  function misura() {
    const W = innerWidth, H = Math.max(sonda.offsetHeight, innerHeight);
    if (W === P.W && H === P.H) return false;
    P.W = W; P.H = H;
    renderer.setSize(W, H, true);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    P.u = (2 * camera.position.z * tanMezzo) / H;
    return true;
  }
  misura();
  let attesa = 0;
  addEventListener("resize", () => {
    clearTimeout(attesa);
    attesa = setTimeout(() => { if (misura()) P.voci.forEach((v) => v.costruisci(true)); }, 200);
  });

  let ultimo = performance.now();
  function fotogramma(ora) {
    const dt = Math.min((ora - ultimo) / 1000, 1 / 20); ultimo = ora;
    renderer.setScissorTest(false);
    renderer.setRenderTarget(null);
    renderer.clear();
    const W = P.W, H = P.H;
    for (const v of P.voci) {
      if (!v.attiva) continue;
      const r = v.el.getBoundingClientRect(), z = v.zona.getBoundingClientRect();
      v.s.oggetto.position.set((r.left + r.width / 2 - W / 2) * P.u, -(r.top + r.height / 2 - H / 2) * P.u, 0);
      v.s.aggiorna(dt, camera);              // la simulazione scrive nei suoi buffer: senza scissor
      const x0 = Math.max(0, z.left), y0 = Math.max(0, z.top), x1 = Math.min(W, z.right), y1 = Math.min(H, z.bottom);
      if (x1 <= x0 || y1 <= y0) continue;
      renderer.setScissorTest(true);
      renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0); // la polvere resta nella sua sezione
      renderer.render(v.scena, camera);
      renderer.setScissorTest(false);
    }
  }
  P.aggiornaCiclo = () => {
    const serve = P.voci.some((v) => v.attiva);
    if (serve && !P.girando) { ultimo = performance.now(); renderer.setAnimationLoop(fotogramma); P.girando = true; }
    else if (!serve && P.girando) { renderer.setAnimationLoop(null); renderer.setScissorTest(false); renderer.clear(); P.girando = false; }
  };
  return P;
}

export async function aggiungi(el, { touch, rivelato }) {
  palco ||= creaPalco(touch);
  const P = palco;
  const s = sciame(P.renderer, {
    lato: touch ? 80 : 128, scala: 0.35,
    colore: ORO, accento: LUCE,                     // le particelle veloci schiariscono verso la luce
    opacita: 0.4, scintille: 0.05,
    molla: 9, rumore: 0.12, scatto: 1.8, raggioMouse: 1.0, forzaMouse: 18, fuoco: 6.5, sfoca: 0.45,
    durata: 1.8,
  });
  const scena = new THREE.Scene();
  scena.add(s.oggetto);
  const zona = el.closest("[data-polvere-zona]") || el.closest("section, footer, header, main") || document.body;
  const v = { el, zona, s, scena, attiva: false, viva: false };

  await document.fonts.ready;
  v.costruisci = (salta) => {
    const { punti, area } = campiona(el, s.n, P.u);
    s.imposta({ dim: dimPer(area, s.n) });
    s.aggiungiForma("parola", punti);
    s.aggiungiForma("sfalda", sfalda(punti));
    if (salta && v.viva) s.forma("parola", { durata: 0.4 });
  };
  v.costruisci();
  P.voci.push(v);

  rivelato.then(() => { s.forma("parola"); v.viva = true; }); // la nuvola si raccoglie nelle lettere
  let timer = 0, ultimoHover = 0;
  const sfaldaERicomponi = () => {
    if (!v.viva || performance.now() - ultimoHover < 900) return;
    ultimoHover = performance.now();
    clearTimeout(timer);
    s.forma("sfalda", { durata: 0.55 });
    timer = setTimeout(() => s.forma("parola", { durata: 1.3 }), 520);
  };
  const bersaglio = el.closest("a") || el;
  bersaglio.addEventListener("pointerenter", sfaldaERicomponi);
  bersaglio.addEventListener("focus", sfaldaERicomponi);

  new IntersectionObserver(([e]) => { v.attiva = e.isIntersecting; P.aggiornaCiclo(); }, { rootMargin: "100px 0px" }).observe(zona);
}
