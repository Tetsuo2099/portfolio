// Dal Lab 3D — 07 post-processing (passo B6, studio di Edolus, Hirotos, SŌM).
// Si appoggia a qualsiasi WebGLRenderer già esistente: avvolge renderer.render(), quindi il modulo che disegna
// (04, uno starter, una scena qualunque) non va toccato. Catena, in un fotogramma:
//   1. scena      → buffer HalfFloat (MSAA 4× su desktop)                    1,00 schermo
//   2. bloom      → soglia + 5 discese + 5 risalite da metà risoluzione        ~0,67 schermo (0,17 sul telefono)
//   3. finale     → UN solo passaggio: aberrazione spettrale, bloom, bilanciamento del bianco, tone mapping,
//                   sRGB, color grading, vignetta, grana, dither                1,00 schermo
// Lezioni dai siti: Hirotos (pmndrs) fonde gli effetti in un solo shader → qui c'è un solo passaggio pieno;
// Edolus tiene la grana sempre accesa e pesata sui mezzitoni e cambia "look" per sezione → data-fx;
// Hirotos usa l'aberrazione come colpo che decade in 0,24 s → fx.colpo(); SŌM fa il resto in CSS → grana-css.js.
// Uscita premoltiplicata: funziona su canvas trasparenti (il fondo CSS resta del modulo sotto) e la vignetta
// e la grana scuriscono/sgranano anche il testo HTML che sta dietro il canvas.
import * as THREE from "./three.module.min.js";

// FullScreenQuad come in three/addons/postprocessing/Pass.js (un triangolo che copre lo schermo), qui senza addons
const _camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const _geoQuad = new THREE.BufferGeometry();
_geoQuad.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
_geoQuad.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
class FullScreenQuad {
  constructor(materiale) { this._mesh = new THREE.Mesh(_geoQuad, materiale); }
  get material() { return this._mesh.material; }
  set material(v) { this._mesh.material = v; }
  render(renderer) { renderer.render(this._mesh, _camQuad); }
  dispose() {}
}

export const BASE = {
  esposizione: 1, bloom: 0.6, soglia: 1, raggio: 0.85,
  aberrazione: 0.12, distorsione: 0,
  vignetta: 0.3, morbidezza: 0.6,
  grana: 0.05, granaDim: 1,
  contrasto: 1, saturazione: 1, temperatura: 0, tinta: 0,
  ombre: "#808080", ombreForza: 0, luci: "#808080", luciForza: 0,
};

// Look pronti (data-fx="look notte" oppure fx.imposta(LOOK.notte))
export const LOOK = {
  neutro: { bloom: 0, aberrazione: 0, vignetta: 0, grana: 0, contrasto: 1, saturazione: 1, temperatura: 0, tinta: 0, ombreForza: 0, luciForza: 0 },
  pellicola: { bloom: 0.5, grana: 0.12, vignetta: 0.45, contrasto: 1.06, saturazione: 0.88, temperatura: 0.25, ombre: "#2f4a52", ombreForza: 0.35, luci: "#ffd9a0", luciForza: 0.3 },
  notte: { bloom: 1.4, soglia: 0.85, grana: 0.06, vignetta: 0.5, contrasto: 1.12, saturazione: 0.75, temperatura: -0.35, ombre: "#123848", ombreForza: 0.6, luci: "#f2c98a", luciForza: 0.25 },
  impatto: { bloom: 0.9, aberrazione: 0.9, distorsione: 0.12, vignetta: 0.4, grana: 0.07, contrasto: 1.15 },
  oro: { bloom: 1, soglia: 0.9, grana: 0.05, vignetta: 0.35, contrasto: 1.08, temperatura: 0.18, luci: "#ffcf7a", luciForza: 0.35 },
};

const NUMERI = Object.keys(BASE).filter((k) => typeof BASE[k] === "number");
const COLORI = ["ombre", "luci"];

// "bloom 1.2, grana .08, ombre #123848, look notte" → { bloom: 1.2, grana: 0.08, ombre: "#123848", ...LOOK.notte }
export function leggiFx(testo = "") {
  const out = {};
  for (const parte of String(testo).split(/[,;]/)) {
    const [k, v] = parte.trim().split(/[\s:=]+/);
    if (!k || v === undefined) continue;
    if (k === "look") Object.assign(out, LOOK[v] || {});
    else if (COLORI.includes(k)) out[k] = v;
    else if (k in BASE && !isNaN(Number(v))) out[k] = Number(v);
  }
  return out;
}

const hexRGB = (h) => {
  const c = String(h).replace("#", "");
  const n = parseInt(c.length === 3 ? c.split("").map((x) => x + x).join("") : c, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; // sRGB, come lo vede il grafico
};
const statoDa = (v) => { const s = {}; for (const k of NUMERI) s[k] = v[k]; for (const k of COLORI) s[k] = hexRGB(v[k]); return s; };

// ---------- shader ----------
const VERT = /* glsl */ `
precision highp float;
attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// soglia morbida (ginocchio) + 4 campioni: la parte che "trabocca" diventa bloom
const SOGLIA = /* glsl */ `
precision highp float;
uniform sampler2D tIn; uniform vec2 uTexel; uniform float uSoglia;
varying vec2 vUv;
void main(){
  vec3 c = (texture2D(tIn, vUv + uTexel * vec2(-1.0,-1.0)).rgb + texture2D(tIn, vUv + uTexel * vec2(1.0,-1.0)).rgb
          + texture2D(tIn, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tIn, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.25;
  c = min(c, vec3(32.0));                                   // niente lucciole: un pixel solo non accende mezzo schermo
  float br = max(c.r, max(c.g, c.b)), k = uSoglia * 0.5;
  float morb = clamp(br - uSoglia + k, 0.0, 2.0 * k); morb = morb * morb / (4.0 * k + 1e-4);
  gl_FragColor = vec4(c * max(morb, br - uSoglia) / max(br, 1e-4), 1.0);
}`;

// discesa "dual filter": 5 campioni, metà risoluzione a ogni livello
const GIU = /* glsl */ `
precision highp float;
uniform sampler2D tIn; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tIn, vUv).rgb * 4.0;
  c += texture2D(tIn, vUv - uTexel).rgb + texture2D(tIn, vUv + uTexel).rgb;
  c += texture2D(tIn, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tIn, vUv - vec2(uTexel.x, -uTexel.y)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0);
}`;

// risalita: tenda a 8 campioni del livello piccolo + il livello della discesa alla stessa misura
const SU = /* glsl */ `
precision highp float;
uniform sampler2D tPiccola; uniform sampler2D tGiu; uniform vec2 uTexel; uniform float uRaggio; varying vec2 vUv;
void main(){
  vec2 h = uTexel;
  vec3 s = texture2D(tPiccola, vUv + vec2(-2.0, 0.0) * h).rgb + texture2D(tPiccola, vUv + vec2(2.0, 0.0) * h).rgb
         + texture2D(tPiccola, vUv + vec2(0.0, -2.0) * h).rgb + texture2D(tPiccola, vUv + vec2(0.0, 2.0) * h).rgb;
  s += 2.0 * (texture2D(tPiccola, vUv + vec2(-1.0, 1.0) * h).rgb + texture2D(tPiccola, vUv + vec2(1.0, 1.0) * h).rgb
            + texture2D(tPiccola, vUv + vec2(-1.0,-1.0) * h).rgb + texture2D(tPiccola, vUv + vec2(1.0,-1.0) * h).rgb);
  gl_FragColor = vec4(texture2D(tGiu, vUv).rgb + s / 12.0 * uRaggio, 1.0);
}`;

const FINALE = /* glsl */ `
precision highp float;
uniform sampler2D tScena; uniform sampler2D tBloom;
uniform vec2 uRis; uniform float uAspetto, uDpr, uTempo, uConfronto, uBloomNorm;
uniform float uBloom, uAberr, uDistors, uVign, uMorb, uGrana, uGranaDim;
uniform float uContr, uSat, uTemp, uTinta, uOmbreF, uLuciF;
uniform vec3 uOmbre, uLuci;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
varying vec2 vUv;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

vec3 tm(vec3 c){
  #if defined( ACES_FILMIC_TONE_MAPPING )
    c = ACESFilmicToneMapping(c);
  #elif defined( AGX_TONE_MAPPING )
    c = AgXToneMapping(c);
  #elif defined( CINEON_TONE_MAPPING )
    c = OptimizedCineonToneMapping(c);
  #elif defined( REINHARD_TONE_MAPPING )
    c = ReinhardToneMapping(c);
  #else
    c = clamp(c * toneMappingExposure, 0.0, 1.0);
  #endif
  return sRGBTransferOETF(vec4(c, 1.0)).rgb;
}

// color grading in spazio schermo (come in Resolve: contrasto, saturazione, ombre e luci tinte)
vec3 grade(vec3 c){
  float l = luma(c);
  c = (c - 0.42) * uContr + 0.42;
  c = mix(vec3(luma(c)), c, uSat);
  c += (uOmbre - luma(uOmbre)) * uOmbreF * (1.0 - l) * (1.0 - l);
  c += (uLuci - luma(uLuci)) * uLuciF * l * l;
  return clamp(c, 0.0, 1.0);
}

void main(){
  vec2 d = vUv - 0.5;
  vec2 da = d * vec2(uAspetto, 1.0);
  float r2 = dot(da, da);
  vec2 uv = vUv + d * uDistors * r2;                       // barile leggero (Edolus)

  // aberrazione spettrale: CAMPIONI letture lungo il raggio, pesate rosso → verde → blu; cresce verso i bordi
  vec4 sc;
  if (uAberr > 0.0005) {
    vec3 somma = vec3(0.0), pesi = vec3(0.0); float a = 0.0;
    for (int i = 0; i < CAMPIONI; i++) {
      float t = float(i) / float(CAMPIONI - 1);
      vec3 w = clamp(vec3(1.0 - 2.0 * t, 1.0 - abs(2.0 * t - 1.0), 2.0 * t - 1.0), 0.0, 1.0) + 0.0001;
      vec4 s = texture2D(tScena, uv - d * uAberr * 0.045 * (t - 0.5) * (0.25 + r2 * 2.0));
      somma += w * s.rgb; pesi += w; a = max(a, s.a);
    }
    sc = vec4(somma / pesi, a);
  } else sc = texture2D(tScena, uv);

  float a = clamp(sc.a, 0.0, 1.0);
  vec3 lin = a > 0.0005 ? sc.rgb / a : vec3(0.0);
  vec3 wb = vec3(1.0 + 0.2 * uTemp, 1.0 - 0.08 * uTinta, 1.0 - 0.2 * uTemp); // bilanciamento del bianco
  vec3 b = texture2D(tBloom, uv).rgb * uBloom * uBloomNorm;

  vec3 col = grade(tm((lin + b) * wb)) * a + tm(b * wb) * (1.0 - a); // premoltiplicato: la luce del bloom esce anche sul fondo CSS
  float alpha = a;
  if (vUv.x < uConfronto) { col = tm(lin) * a; alpha = a; }       // "prima": solo tone mapping

  // vignetta = un velo nero sopra tutto (anche sul testo dietro il canvas)
  float dist = length(d * vec2(mix(1.0, uAspetto, 0.5), 1.0)) * 1.414;
  float k = (vUv.x < uConfronto) ? 0.0 : uVign * smoothstep(1.0 - uMorb, 1.25, dist);
  col *= 1.0 - k; alpha = k + alpha * (1.0 - k);

  // grana: due ottave di rumore, cambia 24 volte al secondo; più forte nei mezzitoni (Edolus), mai assente nei neri
  if (uGrana > 0.0005 && vUv.x >= uConfronto) {
    vec2 gp = floor(gl_FragCoord.xy / (uGranaDim * uDpr));
    vec2 seme = vec2(113.17, 71.31) * uTempo;
    float n = (hash(gp + seme) + 0.5 * hash(floor(gp * 0.5) + seme * 1.7)) / 1.5 * 2.0 - 1.0;
    float l = clamp(luma(col) + (1.0 - alpha) * 0.08, 0.0, 1.0); // premoltiplicato: dove è trasparente si suppone un fondo scuro
    float g = n * uGrana * (0.4 + 0.6 * (1.0 - abs(l - 0.5) * 2.0));
    float ga = abs(g);
    col = col * (1.0 - ga) + vec3(max(g, 0.0)); alpha = ga + alpha * (1.0 - ga);
  }

  col += (hash(gl_FragCoord.xy + 7.0) - 0.5) / 255.0;      // dither: niente scalini nelle sfumature scure
  if (uConfronto > 0.0 && abs(gl_FragCoord.x - uConfronto * uRis.x) < uDpr) { col = vec3(0.95); alpha = 1.0; }
  gl_FragColor = vec4(max(col, 0.0), alpha);
}`;

const TM = { [THREE.ACESFilmicToneMapping]: "ACES_FILMIC_TONE_MAPPING", [THREE.AgXToneMapping]: "AGX_TONE_MAPPING", [THREE.CineonToneMapping]: "CINEON_TONE_MAPPING", [THREE.ReinhardToneMapping]: "REINHARD_TONE_MAPPING" };

const materiale = (frag, uniforms, defines = {}) => new THREE.RawShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false });

export function postFx(renderer, opz = {}) {
  const lab = window.lab || {};
  const gsap = window.gsap;
  const reduce = opz.reduce ?? lab.reduce ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = opz.touch ?? lab.touch ?? matchMedia("(pointer: coarse)").matches;
  const gl2 = renderer.capabilities.isWebGL2;
  const msaa = opz.msaa ?? (gl2 && !touch ? 4 : 0);
  const campioni = opz.campioni ?? (touch ? 3 : 7);
  const divisore = opz.divisoreBloom ?? (touch ? 4 : 2);    // il bloom parte da 1/2 (telefono 1/4) della risoluzione

  const base = { ...BASE, ...(opz.base || {}) };
  const stato = statoDa(base);
  const colpo = { aberrazione: 0, bloom: 0, distorsione: 0, esposizione: 0 };
  let confronto = 0, attivo = true;

  // --- buffer ---
  const opzRT = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const rtScena = new THREE.WebGLRenderTarget(1, 1, { ...opzRT, depthBuffer: true, samples: msaa });
  let giu = [], su = [];
  const dim = new THREE.Vector2(), ultima = new THREE.Vector2(-1, -1);

  const uSoglia = { tIn: { value: null }, uTexel: { value: new THREE.Vector2() }, uSoglia: { value: 1 } };
  const uGiu = { tIn: { value: null }, uTexel: { value: new THREE.Vector2() } };
  const uSu = { tPiccola: { value: null }, tGiu: { value: null }, uTexel: { value: new THREE.Vector2() }, uRaggio: { value: 0.85 } };
  const U = {
    tScena: { value: rtScena.texture }, tBloom: { value: null }, uRis: { value: new THREE.Vector2() }, uAspetto: { value: 1 },
    uDpr: { value: 1 }, uTempo: { value: 0 }, uConfronto: { value: 0 }, uBloomNorm: { value: 1 }, toneMappingExposure: { value: 1 },
    uBloom: { value: 0 }, uAberr: { value: 0 }, uDistors: { value: 0 }, uVign: { value: 0 }, uMorb: { value: 0.6 }, uGrana: { value: 0 }, uGranaDim: { value: 1 },
    uContr: { value: 1 }, uSat: { value: 1 }, uTemp: { value: 0 }, uTinta: { value: 0 }, uOmbreF: { value: 0 }, uLuciF: { value: 0 },
    uOmbre: { value: new THREE.Vector3() }, uLuci: { value: new THREE.Vector3() },
  };
  const qSoglia = new FullScreenQuad(materiale(SOGLIA, uSoglia));
  const qGiu = new FullScreenQuad(materiale(GIU, uGiu));
  const qSu = new FullScreenQuad(materiale(SU, uSu));
  const matFinale = materiale(FINALE, U, { CAMPIONI: campioni });
  const qFinale = new FullScreenQuad(matFinale);
  let tmCorrente = null;

  function misura() {
    renderer.getDrawingBufferSize(dim);
    if (dim.equals(ultima)) return;
    ultima.copy(dim);
    rtScena.setSize(dim.x, dim.y);
    [...giu, ...su].forEach((r) => r.dispose());
    giu = []; su = [];
    let w = Math.max(1, Math.round(dim.x / divisore)), h = Math.max(1, Math.round(dim.y / divisore));
    for (let i = 0; i < 6 && Math.min(w, h) >= 8; i++) {
      giu.push(new THREE.WebGLRenderTarget(w, h, opzRT));
      su.push(new THREE.WebGLRenderTarget(w, h, opzRT));
      w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
    }
    U.uRis.value.copy(dim);
    U.uAspetto.value = dim.x / dim.y;
    U.uDpr.value = renderer.getPixelRatio();
  }

  const quad = (q, target) => { renderer.setRenderTarget(target); q.render(renderer); };

  function bloom() {
    const n = giu.length;
    uSoglia.tIn.value = rtScena.texture; uSoglia.uTexel.value.set(1 / dim.x, 1 / dim.y); uSoglia.uSoglia.value = stato.soglia;
    quad(qSoglia, giu[0]);
    for (let i = 1; i < n; i++) {
      uGiu.tIn.value = giu[i - 1].texture; uGiu.uTexel.value.set(1 / giu[i - 1].width, 1 / giu[i - 1].height);
      quad(qGiu, giu[i]);
    }
    uSu.uRaggio.value = stato.raggio;
    for (let i = n - 2; i >= 0; i--) {
      const piccola = i === n - 2 ? giu[n - 1] : su[i + 1];
      uSu.tPiccola.value = piccola.texture; uSu.tGiu.value = giu[i].texture;
      uSu.uTexel.value.set(1 / piccola.width, 1 / piccola.height);
      quad(qSu, su[i]);
    }
    U.uBloomNorm.value = 1 / (1 + stato.raggio * (n - 1));
    return n > 1 ? su[0].texture : giu[0].texture;
  }

  function uniforms() {
    const s = stato, c = colpo;
    if (tmCorrente !== renderer.toneMapping) {
      tmCorrente = renderer.toneMapping;
      matFinale.defines = { CAMPIONI: campioni };
      if (TM[tmCorrente]) matFinale.defines[TM[tmCorrente]] = "";
      matFinale.needsUpdate = true;
    }
    U.toneMappingExposure.value = renderer.toneMappingExposure * (s.esposizione + c.esposizione);
    U.uBloom.value = s.bloom + c.bloom; U.uAberr.value = s.aberrazione + c.aberrazione; U.uDistors.value = s.distorsione + c.distorsione;
    U.uVign.value = s.vignetta; U.uMorb.value = s.morbidezza; U.uGrana.value = s.grana; U.uGranaDim.value = s.granaDim;
    U.uContr.value = s.contrasto; U.uSat.value = s.saturazione; U.uTemp.value = s.temperatura; U.uTinta.value = s.tinta;
    U.uOmbreF.value = s.ombreForza; U.uLuciF.value = s.luciForza;
    U.uOmbre.value.fromArray(s.ombre); U.uLuci.value.fromArray(s.luci);
    U.uConfronto.value = confronto;
    U.uTempo.value = reduce ? 0.37 : Math.floor(performance.now() / 1000 * 24) / 24 % 97; // grana a 24 fps, ferma con reduced motion
  }

  // --- l'aggancio: renderer.render(scena, camera) passa dalla nostra catena ---
  // Solo i render diretti allo SCHERMO: PMREM (stanza di luci del 04), ombre, specchi disegnano in un loro
  // buffer e devono restare intatti.
  const originale = renderer.render;
  let dentro = false;
  renderer.render = function (scena, camera) {
    if (dentro || !attivo || renderer.getRenderTarget() !== null || renderer.xr?.isPresenting) return originale.call(this, scena, camera);
    dentro = true;
    try {
      misura();
      renderer.setRenderTarget(rtScena);
      originale.call(renderer, scena, camera);
      uniforms();
      U.tBloom.value = U.uBloom.value > 0.001 && giu.length ? bloom() : rtScena.texture;
      if (U.tBloom.value === rtScena.texture) U.uBloom.value = 0;
      quad(qFinale, null);
    } finally { dentro = false; }
  };

  // --- regia ---
  const tweens = new Set();
  function imposta(valori = {}, durata = 1.1) {
    const meta = {};
    for (const k of NUMERI) if (k in valori) meta[k] = valori[k];
    for (const k of COLORI) if (k in valori) meta[k] = hexRGB(valori[k]);
    if (reduce || !gsap || durata <= 0) { Object.assign(stato, meta); return; }
    gsap.to(stato, { ...meta, duration: durata, ease: "power2.inOut", overwrite: "auto" });
  }
  // colpo alla Hirotos: tiene il picco per 0,05 s poi decade in expo-out
  function colpisci(valori = { aberrazione: 1, bloom: 0.5 }, durata = 0.6) {
    if (reduce || !gsap) return;
    for (const k of Object.keys(colpo)) colpo[k] = valori[k] || 0;
    gsap.to(colpo, { aberrazione: 0, bloom: 0, distorsione: 0, esposizione: 0, duration: durata, delay: 0.05, ease: "expo.out", overwrite: true });
  }

  // ogni [data-fx] dentro radice cambia il look mentre è al centro dello schermo; fuori, torna alla base
  function regia(radice = document, { inizio = "top 55%", fine = "bottom 45%" } = {}) {
    const ST = window.ScrollTrigger;
    const baseRegia = { ...base, ...leggiFx(radice.dataset?.fx) };
    imposta(baseRegia, 0);
    if (!ST) return [];
    let corrente = null;
    const els = [...radice.querySelectorAll("[data-fx]")];
    const triggers = els.map((el) => ST.create({
      trigger: el, start: inizio, end: fine,
      onToggle(t) {
        if (t.isActive) {
          corrente = el;
          imposta({ ...baseRegia, ...leggiFx(el.dataset.fx) }, Number(el.dataset.fxDurata || 1.1));
          if (el.dataset.fxColpo !== undefined) colpisci({ aberrazione: 1, bloom: 0.5, ...leggiFx(el.dataset.fxColpo) });
        } else if (corrente === el) { corrente = null; imposta(baseRegia); }
      },
    }));
    triggers.forEach((t) => tweens.add(t));
    return triggers;
  }

  const fx = {
    renderer, stato, base, impulso: colpo,
    imposta, colpo: colpisci, regia,
    confronto(x) { confronto = x == null ? 0 : Math.min(1, Math.max(0, x)); },
    accendi(v = true) { attivo = v; },
    get acceso() { return attivo; },
    // per i test: catena e pixel per fotogramma, in schermi
    get catena() {
      const px = dim.x * dim.y || 1;
      const b = giu.reduce((a, r) => a + r.width * r.height, 0) + su.slice(0, -1).reduce((a, r) => a + r.width * r.height, 0);
      return { msaa, campioni, livelliBloom: giu.length, scena: 1, bloom: +(b / px).toFixed(2), finale: 1 };
    },
    distruggi() {
      renderer.render = originale;
      tweens.forEach((t) => t.kill?.());
      [rtScena, ...giu, ...su].forEach((r) => r.dispose());
      [qSoglia, qGiu, qSu, qFinale].forEach((q) => { q.material.dispose(); q.dispose(); });
    },
  };
  return fx;
}

// --- sopra il modulo 04: la sezione [data-modello] dà la base (data-fx), le tappe il look di ognuna ---
export function fxSuModello(api, opz = {}) {
  const fx = postFx(api.renderer, { ...opz, base: { ...BASE, ...LOOK.oro, ...(opz.base || {}) } });
  fx.regia(api.sezione);
  api.fx = fx;
  return fx;
}
// da chiamare PRIMA di modelli(): aggancia il post a ogni modello del 04 appena è pronto
export function fxSuModelli(opz = {}) {
  const lista = [];
  document.addEventListener("modello:pronto", (e) => lista.push(fxSuModello(e.detail, opz)));
  return lista;
}
