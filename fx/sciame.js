// Lab 3D — 08 / particelle su GPU (passo B7, da Aether 1, Cerebrium, Otsuka /zeroz)
//
// Migliaia di punti che prendono forma, viaggiano da una forma all'altra, si disperdono e scansano il mouse.
// La fisica sta tutta sulla GPU: due texture float lato×lato (posizione e velocità), ognuna in due copie che
// si scambiano a ogni fotogramma (ping-pong). Un pixel = una particella. Niente GPUComputationRenderer:
// due passaggi a schermo pieno su una scena di un triangolo, tutto qui.
//
//   velocità += molla verso la forma + vortice di rumore (curl) + spinta e vortice attorno al raggio del mouse
//   posizione += velocità
//
// Uso dentro una scena qualsiasi (04, 07, un sito cliente):
//   const s = sciame(renderer, { lato: 128 });
//   scena.add(s.oggetto);
//   s.aggiungiForma("sfera", formaSfera(s.n));
//   s.forma("sfera");
//   nel ciclo: s.aggiorna(dt, camera) PRIMA di renderer.render(scena, camera)
// Uso da solo: palcoParticelle(canvas) in palco.js (renderer, camera, ciclo, regia data-forma).
import * as THREE from "./three.module.min.js";

// --- rumore nostro: gradiente 3D su hash, e il suo curl (campo senza divergenza: le particelle girano, non si ammucchiano)
const GLSL_RUMORE = /* glsl */ `
vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) * 2. - 1.; }
float rumore(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(mix(dot(hash33(i), f), dot(hash33(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(hash33(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(hash33(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(hash33(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(hash33(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(hash33(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(hash33(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}
vec3 potenziale(vec3 p){ return vec3(rumore(p), rumore(p + vec3(31.4, -12.7, 5.3)), rumore(p + vec3(-7.1, 19.9, 43.2))); }
vec3 curl(vec3 p){
  const float e = .1;
  vec3 x0 = potenziale(p - vec3(e,0,0)), x1 = potenziale(p + vec3(e,0,0));
  vec3 y0 = potenziale(p - vec3(0,e,0)), y1 = potenziale(p + vec3(0,e,0));
  vec3 z0 = potenziale(p - vec3(0,0,e)), z1 = potenziale(p + vec3(0,0,e));
  return vec3((y1.z - y0.z) - (z1.y - z0.y), (z1.x - z0.x) - (x1.z - x0.z), (x1.y - x0.y) - (y1.x - y0.x)) / (2. * e);
}`;

const VERT_QUAD = /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

// velocità: tutta la "personalità" dello sciame è qui
const FRAG_VEL = /* glsl */ `
uniform sampler2D tPos, tVel, tFormaA, tFormaB;
uniform float uMix, uDt, uTempo, uMolla, uAttrito, uRumore, uScatto, uDisperdi, uScala;
uniform vec3 uRo, uRd;           // raggio del mouse nello spazio dello sciame
uniform float uMouseOn, uMouseR, uMouseF, uPremuto;
varying vec2 vUv;
${GLSL_RUMORE}
void main(){
  vec4 P = texture2D(tPos, vUv);
  vec3 V = texture2D(tVel, vUv).xyz;
  float s = P.w;                                            // caso della particella, fisso
  // passaggio a cascata: ogni particella parte con il suo ritardo (s), così la forma si sfalda e si ricompone
  float k = smoothstep(s * .45, s * .45 + .55, uMix);
  vec3 meta = mix(texture2D(tFormaA, vUv).xyz, texture2D(tFormaB, vUv).xyz, k);
  float viaggio = sin(3.14159 * k);                         // 0 ai capi, 1 a metà strada

  vec3 acc = (meta - P.xyz) * uMolla * (1. - uDisperdi * .92);
  acc += curl(P.xyz * .55 / uScala + vec3(0., 0., uTempo * .07)) * (uRumore + viaggio * uScatto + uDisperdi * 1.4) * uScala;

  // mouse: distanza dal raggio camera→cursore; fuori = spinta, attorno = vortice; premuto = onda più larga e forte
  vec3 w = P.xyz - uRo;
  vec3 r = w - uRd * dot(w, uRd);
  float d = length(r);
  float raggio = uMouseR * (1. + uPremuto * 1.2);
  float f = (1. - smoothstep(0., raggio, d)) * uMouseOn;
  vec3 fuori = r / (d + 1e-4);
  acc += (fuori * (1. + uPremuto * 3.) + cross(uRd, fuori) * .7) * f * uMouseF;

  V = V * pow(uAttrito, uDt * 60.) + acc * uDt;
  float l = length(V), vmax = 7. * uScala;
  if (l > vmax) V *= vmax / l;
  gl_FragColor = vec4(V, 1.);
}`;

const FRAG_POS = /* glsl */ `
uniform sampler2D tPos, tVel; uniform float uDt; varying vec2 vUv;
void main(){ vec4 P = texture2D(tPos, vUv); P.xyz += texture2D(tVel, vUv).xyz * uDt; gl_FragColor = P; }`;

const FRAG_COPIA = /* glsl */ `uniform sampler2D tIn; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tIn, vUv); }`;

// disegno: punti con profondità di campo (bokeh ad anello, da Aether), scintille che lampeggiano (da Otsuka),
// accento solo sulle particelle veloci: il colore caldo cade dove passa la mano
const VERT_PUNTI = /* glsl */ `
uniform sampler2D tPos, tVel, tStatico;
uniform float uDim, uMezzaAltezza, uFuoco, uSfoca, uTempo, uStatico, uScintille;
attribute vec2 aRif; attribute float aCaso;
varying float vVel, vSfoca, vLuce, vAlfa;
void main(){
  vec3 pos = mix(texture2D(tPos, aRif).xyz, texture2D(tStatico, aRif).xyz, uStatico);
  vec3 V = texture2D(tVel, aRif).xyz * (1. - uStatico);
  vec4 mv = modelViewMatrix * vec4(pos, 1.);
  float z = max(-mv.z, .05);
  vSfoca = clamp(abs(z - uFuoco) * uSfoca, 0., 1.);
  vVel = clamp(length(V) * .3, 0., 1.);
  float sc = step(1. - uScintille, aCaso) * (1. - uStatico);
  float fase = fract(uTempo * (.18 + fract(aCaso * 91.) * .35) + aCaso * 13.);
  vLuce = 1. + sc * pow(max(0., 4. * fase * (1. - fase)), 8.) * 4.;   // parabola stretta: lampo breve
  float dim = uDim * (.5 + fract(aCaso * 57.) * .9) * (1. + vSfoca * 2.2) * (1. + sc * .5);
  gl_PointSize = dim * projectionMatrix[1][1] * uMezzaAltezza / z;
  vAlfa = 1. / (1. + vSfoca * vSfoca * 5.);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG_PUNTI = /* glsl */ `
uniform vec3 uColore, uAccento; uniform float uOpacita;
varying float vVel, vSfoca, vLuce, vAlfa;
void main(){
  float d = length(gl_PointCoord - .5) * 2.;
  if (d > 1.) discard;
  float nitido = 1. - smoothstep(.15, 1., d);
  float bokeh = (1. - smoothstep(.82, 1., d)) * .3 + smoothstep(.6, .88, d) * (1. - smoothstep(.88, 1., d)) * .55;
  float a = mix(nitido, bokeh, smoothstep(.15, .7, vSfoca));
  vec3 col = mix(uColore, uAccento, smoothstep(.2, .75, vVel)) * vLuce;
  gl_FragColor = vec4(col, a * vAlfa * uOpacita);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function sciame(renderer, opz = {}) {
  const lab = window.lab || {};
  const reduce = opz.reduce ?? lab.reduce ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = opz.touch ?? lab.touch ?? matchMedia("(pointer: coarse)").matches;
  const lato = opz.lato ?? (touch ? 96 : 128);
  const n = lato * lato;
  const scala = opz.scala ?? 1; // misura delle forme (raggio ~1,5): la fisica si adegua

  // float a 32 bit se si può scriverci, altrimenti 16 (telefoni vecchi)
  const tipo = renderer.extensions.has("EXT_color_buffer_float") ? THREE.FloatType : THREE.HalfFloatType;
  const opzRT = { type: tipo, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false };
  const rt = () => new THREE.WebGLRenderTarget(lato, lato, opzRT);
  const pos = [rt(), rt()], vel = [rt(), rt()];
  let i = 0; // indice della copia "attuale"

  // scena del calcolo: un triangolo che copre lo schermo
  const simScena = new THREE.Scene(), simCam = new THREE.Camera();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri);
  quad.frustumCulled = false;
  simScena.add(quad);
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT_QUAD, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

  const vuota = new THREE.DataTexture(new Float32Array(n * 4), lato, lato, THREE.RGBAFormat, THREE.FloatType);
  vuota.needsUpdate = true;
  const uVel = {
    tPos: { value: null }, tVel: { value: null }, tFormaA: { value: vuota }, tFormaB: { value: vuota },
    uMix: { value: 1 }, uDt: { value: 0 }, uTempo: { value: 0 }, uScala: { value: scala },
    uMolla: { value: opz.molla ?? 7 }, uAttrito: { value: opz.attrito ?? 0.9 }, uRumore: { value: opz.rumore ?? 0.35 },
    uScatto: { value: opz.scatto ?? 2.6 }, uDisperdi: { value: 0 },
    uRo: { value: new THREE.Vector3(0, 0, 50) }, uRd: { value: new THREE.Vector3(0, 0, -1) },
    uMouseOn: { value: 0 }, uMouseR: { value: (opz.raggioMouse ?? 0.55) * scala }, uMouseF: { value: (opz.forzaMouse ?? 26) * scala }, uPremuto: { value: 0 },
  };
  const matVel = mat(FRAG_VEL, uVel);
  const uPos = { tPos: { value: null }, tVel: { value: null }, uDt: { value: 0 } };
  const matPos = mat(FRAG_POS, uPos);
  const uCopia = { tIn: { value: null } };
  const matCopia = mat(FRAG_COPIA, uCopia);

  function passa(materiale, dest) {
    const prima = renderer.getRenderTarget();
    quad.material = materiale;
    renderer.setRenderTarget(dest);
    renderer.render(simScena, simCam);
    renderer.setRenderTarget(prima);
  }
  function scrivi(tex, dest) { uCopia.tIn.value = tex; passa(matCopia, dest); }

  // --- i punti: un vertice per pixel della simulazione
  const geo = new THREE.BufferGeometry();
  const rif = new Float32Array(n * 2), caso = new Float32Array(n), finto = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    rif[k * 2] = ((k % lato) + 0.5) / lato;
    rif[k * 2 + 1] = (Math.floor(k / lato) + 0.5) / lato;
    caso[k] = Math.random();
  }
  geo.setAttribute("position", new THREE.BufferAttribute(finto, 3)); // il vero posto lo dà la texture
  geo.setAttribute("aRif", new THREE.BufferAttribute(rif, 2));
  geo.setAttribute("aCaso", new THREE.BufferAttribute(caso, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6 * scala);
  const uPunti = {
    tPos: { value: null }, tVel: { value: null }, tStatico: { value: vuota },
    uDim: { value: (opz.dim ?? 0.015) * scala }, uMezzaAltezza: { value: 450 },
    uFuoco: { value: opz.fuoco ?? 6.5 }, uSfoca: { value: opz.sfoca ?? 0.55 }, uTempo: { value: 0 },
    uStatico: { value: reduce ? 1 : 0 }, uScintille: { value: opz.scintille ?? 0.04 },
    uColore: { value: new THREE.Color(opz.colore ?? "#f3f0e9") }, uAccento: { value: new THREE.Color(opz.accento ?? "#f43b0e") },
    uOpacita: { value: opz.opacita ?? 0.5 },
  };
  const matPunti = new THREE.ShaderMaterial({
    vertexShader: VERT_PUNTI, fragmentShader: FRAG_PUNTI, uniforms: uPunti,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const punti = new THREE.Points(geo, matPunti);
  punti.frustumCulled = false;
  const oggetto = new THREE.Group();
  oggetto.add(punti);

  // --- forme
  const forme = new Map();
  let attuale = null, prossima = null, partito = false;
  function texForma(arr) {
    const t = new THREE.DataTexture(arr, lato, lato, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    return t;
  }
  function aggiungiForma(nome, arr) {
    if (arr.length !== n * 4) throw new Error(`forma "${nome}": servono ${n} punti (×4), arrivati ${arr.length / 4}`);
    forme.get(nome)?.dispose();
    forme.set(nome, texForma(arr));
  }

  // partenza: una nuvola larga che si raccoglie nella prima forma
  function avvia(tex) {
    const a = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = (2.5 + Math.random() * 3) * scala;
      const q = Math.sqrt(1 - u * u);
      a[k * 4] = q * Math.cos(t) * r; a[k * 4 + 1] = u * r; a[k * 4 + 2] = q * Math.sin(t) * r; a[k * 4 + 3] = caso[k];
    }
    const nuvola = texForma(a);
    scrivi(nuvola, pos[0]); scrivi(nuvola, pos[1]);
    scrivi(vuota, vel[0]); scrivi(vuota, vel[1]);
    nuvola.dispose();
    uVel.tFormaA.value = uVel.tFormaB.value = tex;
    uVel.uMix.value = 1;
    partito = true;
  }

  // gsap se c'è (curva e durata), altrimenti un'interpolazione nostra
  let tween = null;
  function forma(nome, { durata = opz.durata ?? 2.2 } = {}) {
    const tex = typeof nome === "string" ? forme.get(nome) : nome;
    if (!tex || tex === prossima) return;
    prossima = tex;
    uPunti.tStatico.value = tex;
    if (reduce) { attuale = tex; return; }
    if (!partito) { attuale = tex; avvia(tex); return; }
    // si parte dalla destinazione precedente: con la molla il salto non si vede
    uVel.tFormaA.value = uVel.tFormaB.value;
    uVel.tFormaB.value = tex;
    uVel.uMix.value = 0;
    tween?.kill?.();
    const gsap = window.gsap;
    if (gsap) tween = gsap.to(uVel.uMix, { value: 1, duration: durata, ease: "power2.inOut", onComplete: () => (attuale = tex) });
    else { tween = { t: 0, durata, kill() { this.morto = true; } }; }
  }

  function disperdi(v, durata = 1.2) {
    const gsap = window.gsap;
    if (gsap && !reduce) gsap.to(uVel.uDisperdi, { value: v, duration: durata, ease: "power2.out", overwrite: true });
    else uVel.uDisperdi.value = v;
  }

  // --- mouse: il raggio parte dalla camera e passa per il cursore, poi entra nello spazio dello sciame
  const ndc = new THREE.Vector2(), ray = new THREE.Ray(), inv = new THREE.Matrix4();
  let mouseVisto = false, mouseOn = 0, premuto = 0, giu = false, ultimoMov = 0;
  const vivo = { mouse: opz.mouse ?? true };
  function puntatore(x, y) { ndc.set((x / (renderer.domElement.clientWidth || innerWidth)) * 2 - 1, -(y / (renderer.domElement.clientHeight || innerHeight)) * 2 + 1); mouseVisto = true; ultimoMov = performance.now(); }
  const onMove = (e) => puntatore(e.clientX, e.clientY);
  const onDown = (e) => { puntatore(e.clientX, e.clientY); if (e.pointerType === "mouse") giu = true; };
  const onUp = () => { giu = false; };
  const onLeave = () => { mouseVisto = false; giu = false; };
  if (!reduce) {
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("pointerup", onUp, { passive: true });
    addEventListener("pointercancel", onLeave, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }

  // --- un passo: chiamare prima del render della scena
  let tempo = 0;
  const dimBuf = new THREE.Vector2();
  function aggiorna(dt, camera) {
    renderer.getDrawingBufferSize(dimBuf);
    uPunti.uMezzaAltezza.value = dimBuf.y / 2;
    if (reduce || !partito) {
      uPunti.tPos.value = uPunti.tVel.value = uPunti.tStatico.value;
      return;
    }
    dt = Math.min(dt, 1 / 30);
    tempo += dt;
    if (tween && tween.durata && !tween.morto) { tween.t += dt; const x = Math.min(tween.t / tween.durata, 1); uVel.uMix.value = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; if (x >= 1) { tween.morto = true; attuale = prossima; } }

    // il mouse si spegne piano se fermo da 2 s (sul telefono dopo il tocco), premuto sale e scende morbido
    const fermo = performance.now() - ultimoMov > (touch ? 600 : 2000);
    mouseOn += ((vivo.mouse && mouseVisto && !fermo ? 1 : 0) - mouseOn) * Math.min(dt * 5, 1);
    premuto += ((giu ? 1 : 0) - premuto) * Math.min(dt * 6, 1);
    if (camera && mouseOn > 0.001) {
      camera.updateMatrixWorld();
      oggetto.updateMatrixWorld();
      ray.origin.setFromMatrixPosition(camera.matrixWorld);
      ray.direction.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(ray.origin).normalize();
      inv.copy(oggetto.matrixWorld).invert();
      ray.applyMatrix4(inv);
      uVel.uRo.value.copy(ray.origin);
      uVel.uRd.value.copy(ray.direction).normalize();
    }
    uVel.uMouseOn.value = mouseOn;
    uVel.uPremuto.value = premuto;
    uVel.uDt.value = uPos.uDt.value = dt;
    uVel.uTempo.value = uPunti.uTempo.value = tempo;

    const j = 1 - i;
    uVel.tPos.value = pos[i].texture; uVel.tVel.value = vel[i].texture;
    passa(matVel, vel[j]);
    uPos.tPos.value = pos[i].texture; uPos.tVel.value = vel[j].texture;
    passa(matPos, pos[j]);
    i = j;
    uPunti.tPos.value = pos[i].texture;
    uPunti.tVel.value = vel[i].texture;
  }

  function distruggi() {
    for (const r of [...pos, ...vel]) r.dispose();
    for (const t of forme.values()) t.dispose();
    vuota.dispose(); geo.dispose(); tri.dispose();
    for (const m of [matVel, matPos, matCopia, matPunti]) m.dispose();
    removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown);
    removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onLeave);
    document.documentElement.removeEventListener("pointerleave", onLeave);
  }

  return {
    n, lato, oggetto, punti, reduce, touch, scala,
    aggiungiForma, forma, disperdi, aggiorna, distruggi,
    get forme() { return [...forme.keys()]; },
    get attuale() { for (const [k, v] of forme) if (v === prossima) return k; return null; },
    imposta(v) { // valori al volo: s.imposta({ molla: 4, rumore: .6, colore: "#d8b26a" })
      const m = { molla: uVel.uMolla, attrito: uVel.uAttrito, rumore: uVel.uRumore, scatto: uVel.uScatto, forzaMouse: uVel.uMouseF, raggioMouse: uVel.uMouseR, dim: uPunti.uDim, fuoco: uPunti.uFuoco, sfoca: uPunti.uSfoca, scintille: uPunti.uScintille, opacita: uPunti.uOpacita };
      for (const [k, x] of Object.entries(v)) {
        if (k === "colore") uPunti.uColore.value.set(x);
        else if (k === "accento") uPunti.uAccento.value.set(x);
        else if (k === "mouse") vivo.mouse = !!x;
        else if (m[k]) m[k].value = (k === "forzaMouse" || k === "raggioMouse" || k === "dim") ? x * scala : x;
      }
    },
    uniform: { vel: uVel, punti: uPunti },
  };
}
