// Servizi — "COSA FACCIAMO." → EVENTI. → BRANDING. → PACKAGING. a scroll.
// Al centro lo sciame del Lab 3D (modulo 08, 16.384 punti su GPU) che a ogni tappa si sfalda e si ricompone in
// un'altra forma: sfera → anello → marchio JD → scatola, col post-processing del 07 (bagliore, grana, vignetta,
// colpi di aberrazione). Il cursore apre un varco nei punti, tenendo premuto l'onda si allarga.
// Sopra, le scritte vettoriali (testo vero):
// a ogni cambio le lettere escono verso l'alto una dopo l'altra, le nuove salgono da sotto come contorno e si
// riempiono dal basso. Le lettere restano bianche pulite, la forma sta solo dietro.
// Senza WebGL o con "riduci movimento" le tappe restano testo normale, una sotto l'altra.
import * as THREE from "./three.module.min.js";
import { postFx } from "./post.js";
import { sciame } from "./sciame.js";
import { formaSfera, formaAnello, formaMarchio, formaScatola } from "./forme-servizi.js";

const sez = document.querySelector(".scorri-servizi");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const webgl = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();

if (sez && !reduce && webgl) avvia().catch((e) => { sez.classList.remove("attivo"); document.documentElement.classList.remove("servizi-attesa"); console.warn("servizi a scroll non disponibili:", e); });

// ogni lettera in una maschera: <span class="l"><span style="--i:k">E</span></span>; il titolo intero resta in aria-label
function spezza(h) {
  h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
  const righe = h.querySelectorAll(".riga").length ? [...h.querySelectorAll(".riga")] : [h];
  let k = 0;
  for (const r of righe) {
    const testo = r.textContent.trim();
    r.textContent = "";
    for (const ch of testo) {
      const l = document.createElement("span"), c = document.createElement("span");
      l.className = "l" + (ch === "." ? " punto" : "");
      l.setAttribute("aria-hidden", "true");
      c.textContent = ch === " " ? " " : ch;
      c.style.setProperty("--i", k++);
      l.append(c); r.append(l);
    }
  }
  return k;
}

async function avvia() {
  const touch = matchMedia("(pointer: coarse)").matches;
  const palco = sez.querySelector(".scorri-palco"), canvas = sez.querySelector(".scorri-canvas");
  const tappe = [...sez.querySelectorAll(".tappa")];
  const segni = [...sez.querySelectorAll(".scorri-segni span")];
  sez.style.setProperty("--tappe", tappe.length);
  await document.fonts.ready;
  tappe.forEach((t) => t.style.setProperty("--n", spezza(t.querySelector(".hero-headline"))));
  sez.classList.add("attivo");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 6.5);

  // una forma per tappa; gira = forma piena che può ruotare tutta, le piatte (il marchio) dondolano soltanto
  const sc = sciame(renderer, {
    touch, colore: "#f1ece2", accento: "#c4b49c",          // bianco caldo; solo i punti in corsa prendono l'oro
    scintille: 0.05, durata: 1.3, molla: 10,   // le forme si compongono in fretta
  });
  scena.add(sc.oggetto);
  // [nome, punti, gira, colore]: oro → ciano → rosso → verde. I punti sono additivi: dove si sovrappongono la luce
  // si somma e senza freno andrebbe al bianco, quindi la tinta base è più scura; i punti in corsa la prendono piena
  const forme = [
    ["sfera", formaSfera(sc.n), true, "#e6b869"], ["anello", formaAnello(sc.n), true, "#00d9ff"],
    ["marchio", formaMarchio(sc.n), false, "#ff2b2b"], ["scatola", formaScatola(sc.n), true, "#14e07a"],
  ];
  const tinte = forme.map(([, , , c]) => { const t = new THREE.Color(c); return [t.clone().multiplyScalar(0.55), t.clone().lerp(new THREE.Color("#ffffff"), 0.15)]; });
  sc.uniform.punti.uColore.value.copy(tinte[0][0]); sc.uniform.punti.uAccento.value.copy(tinte[0][1]);
  tappe.forEach((t, k) => t.style.setProperty("--tinta", forme[k % forme.length][3]));   // il punto del titolo prende la tinta
  forme.forEach(([nome, arr]) => sc.aggiungiForma(nome, arr));

  const fx = postFx(renderer, { touch, reduce });
  fx.imposta({ bloom: 0.55, soglia: 0.85, raggio: 0.8, aberrazione: 0.1, vignetta: 0.35, morbidezza: 0.7, grana: 0.06, contrasto: 1.06, saturazione: 1.4 }, 0);

  let posti = [], posto = null;
  function misura() {
    const w = palco.clientWidth, h = palco.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // largo: forma al centro, dietro la scritta. Verticale o quasi quadrato (stessa soglia del CSS, 6/5):
    // la forma sta nello spazio sopra il titolo di ogni tappa, con uno stacco, più leggera (è additiva)
    const sopra = w / h <= 1.2, pxMondo = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / h;
    const cima = palco.getBoundingClientRect().top;
    posti = tappe.map((t) => {
      if (!sopra) return { s: 1, y: 0 };
      const su = 150, giu = t.querySelector(".hero-headline").getBoundingClientRect().top - cima - Math.max(40, h * 0.05);
      const diam = Math.min(giu - su, w * 0.8), raggio = 1.6;   // le forme stanno in un raggio di ~1,6
      return { s: Math.min(1, (diam * pxMondo) / (2 * raggio)), y: (h / 2 - (su + giu) / 2) * pxMondo };
    });
    sc.imposta({ opacita: !sopra ? 0.5 : w < h * 0.75 ? 0.34 : 0.45 });
    posto ||= { ...posti[0] };
  }
  misura();

  // ── scroll: avanzamento continuo 0..1 della sezione
  const avanzamento = () => {
    const r = sez.getBoundingClientRect(), corsa = r.height - innerHeight;
    return corsa > 0 ? Math.min(1, Math.max(0, -r.top / corsa)) : 0;
  };
  const colpo = (ab = 0.9, bl = 0.35) => { fx.impulso.aberrazione = Math.max(fx.impulso.aberrazione, ab); fx.impulso.bloom = Math.max(fx.impulso.bloom, bl); };

  // ── le scritte: esce la vecchia (lettere verso l'alto), entra la nuova (da sotto, contorno → pieno)
  let attuale = -1;
  function vaiA(i) {
    if (i === attuale) return;
    const vecchia = tappe[attuale];
    if (vecchia) {
      vecchia.classList.remove("corrente");
      vecchia.classList.add("uscita");
      setTimeout(() => {                                     // torna sotto la maschera senza farsi vedere
        if (vecchia.classList.contains("corrente")) return;
        vecchia.classList.add("senza"); vecchia.classList.remove("uscita");
        void vecchia.offsetWidth; vecchia.classList.remove("senza");
      }, 1100);
      colpo();
    }
    attuale = i;
    sc.forma(forme[i % forme.length][0]);                   // si sfalda e si ricompone nella forma della tappa
    tappe[i].classList.remove("uscita", "senza");
    tappe[i].classList.add("corrente");
    segni.forEach((g, k) => g.classList.toggle("on", k === i));
  }
  requestAnimationFrame(() => vaiA(Math.min(tappe.length - 1, Math.floor(avanzamento() * tappe.length * 0.999))));

  // hover sulle parole-link: il pieno scende e risale, lettera per lettera
  tappe.forEach((t) => {
    const a = t.querySelector(".hero-headline a");
    if (!a) return;
    a.addEventListener("pointerenter", () => {
      if (t.classList.contains("ripassa") || !t.classList.contains("corrente")) return;
      t.classList.add("ripassa"); colpo(0.4, 0.15);
      setTimeout(() => t.classList.remove("ripassa"), 1500);
    });
  });

  // ── ciclo: solo mentre la sezione è a schermo
  let ultimo = performance.now(), ultimoY = scrollY, mx = 0, my = 0, giro = 0, tempo = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  function fotogramma(ora) {
    const dt = Math.min((ora - ultimo) / 1000, 1 / 20); ultimo = ora; tempo += dt;
    const p = avanzamento();
    if (attuale >= 0) vaiA(Math.min(tappe.length - 1, Math.floor(p * tappe.length * 0.999)));
    // le forme piene girano piano; il marchio torna di fronte e dondola senza mai mettersi di taglio
    const k = 1 - Math.exp(-dt * 1.8);
    if (forme[attuale % forme.length]?.[2]) giro += dt * 0.22;
    else giro += (Math.round(giro / (2 * Math.PI)) * 2 * Math.PI + Math.sin(tempo * 0.4) * 0.3 - giro) * k;
    sc.punti.rotation.y = giro;
    sc.oggetto.rotation.y += (mx * 0.35 - sc.oggetto.rotation.y) * (1 - Math.exp(-dt * 1.5));
    sc.oggetto.rotation.x += (my * 0.25 - sc.oggetto.rotation.x) * (1 - Math.exp(-dt * 1.5));
    const [tinta, luce] = tinte[Math.max(0, attuale) % tinte.length];      // il colore sfuma insieme al passaggio
    sc.uniform.punti.uColore.value.lerp(tinta, 1 - Math.exp(-dt * 2.5)); sc.uniform.punti.uAccento.value.lerp(luce, 1 - Math.exp(-dt * 2.5));
    const dove = posti[attuale] || posti[0];               // la forma scivola al posto della tappa
    posto.s += (dove.s - posto.s) * k; posto.y += (dove.y - posto.y) * k;
    sc.oggetto.scale.setScalar(posto.s); sc.oggetto.position.y = posto.y;
    sc.aggiorna(dt, camera);
    // velocità di scroll → aberrazione; i colpi decadono da soli
    const v = Math.abs(scrollY - ultimoY) / Math.max(dt, 1e-3); ultimoY = scrollY;
    fx.impulso.aberrazione = Math.max(fx.impulso.aberrazione * Math.exp(-dt * 4.5), Math.min(0.8, v / 3500));
    fx.impulso.bloom *= Math.exp(-dt * 4.5);
    renderer.render(scena, camera);
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { ultimo = performance.now(); ultimoY = scrollY; renderer.setAnimationLoop(fotogramma); }
    else renderer.setAnimationLoop(null);
  }, { rootMargin: "100px 0px" }).observe(sez);
  addEventListener("resize", misura);
}
