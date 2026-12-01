// Servizi — le forme dello sciame (Lab 3D, modulo 08): una per tappa.
// COSA FACCIAMO → sfera · EVENTI → anello · BRANDING → il marchio JD · PACKAGING → una scatola.
// Ogni funzione restituisce un Float32Array di n×4 (x, y, z, libero), raggio di riferimento ~1,45.
const vuoto = (n) => new Float32Array(n * 4);
const metti = (a, k, x, y, z) => { a[k * 4] = x; a[k * 4 + 1] = y; a[k * 4 + 2] = z; a[k * 4 + 3] = 1; };

// sfera: spirale di Fibonacci con un velo di spessore (dal 08)
export function formaSfera(n, r = 1.45) {
  const a = vuoto(n), oro = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < n; k++) {
    const y = 1 - (k / (n - 1)) * 2, q = Math.sqrt(1 - y * y), t = k * oro;
    const rr = r * (1 + (Math.random() - 0.5) * 0.05);
    metti(a, k, Math.cos(t) * q * rr, y * rr, Math.sin(t) * q * rr);
  }
  return mescola(a);
}

// anello: toro con densità proporzionale all'area, inclinato verso chi guarda (dal 08)
export function formaAnello(n, R = 1.35, r = 0.3) {
  const a = vuoto(n), cx = Math.cos(0.55), sx = Math.sin(0.55);
  for (let k = 0; k < n; k++) {
    let u, v;
    do { u = Math.random() * Math.PI * 2; v = Math.random() * Math.PI * 2; } while (Math.random() * (R + r) > R + r * Math.cos(v));
    const rr = r * (0.92 + Math.random() * 0.08);
    const x = (R + rr * Math.cos(v)) * Math.cos(u), y = (R + rr * Math.cos(v)) * Math.sin(u), z = rr * Math.sin(v);
    metti(a, k, x, y * cx - z * sx, y * sx + z * cx);
  }
  return a;
}

// scatola: punti sulle sei facce, un terzo sugli spigoli perché si legga come oggetto; vista di tre quarti
export function formaScatola(n, l = 2.05) {
  const a = vuoto(n), h = l / 2;
  const rx = 0.5, ry = 0.62, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  for (let k = 0; k < n; k++) {
    let p;
    if (Math.random() < 0.34) { // spigolo: due coordinate a ±h, la terza libera
      const libera = Math.floor(Math.random() * 3), s1 = Math.random() < 0.5 ? -h : h, s2 = Math.random() < 0.5 ? -h : h;
      const t = (Math.random() * 2 - 1) * h;
      p = libera === 0 ? [t, s1, s2] : libera === 1 ? [s1, t, s2] : [s1, s2, t];
    } else {                    // faccia: una coordinata a ±h
      const fissa = Math.floor(Math.random() * 3), s = Math.random() < 0.5 ? -h : h;
      const t1 = (Math.random() * 2 - 1) * h, t2 = (Math.random() * 2 - 1) * h;
      p = fissa === 0 ? [s, t1, t2] : fissa === 1 ? [t1, s, t2] : [t1, t2, s];
    }
    const j = 1 + (Math.random() - 0.5) * 0.02;
    let [x, y, z] = p.map((c) => c * j);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];  // gira attorno a y
    [y, z] = [y * cx - z * sx, y * sx + z * cx];   // poi si inclina verso chi guarda
    metti(a, k, x, y, z);
  }
  return mescola(a);
}

// il marchio JD (gli stessi tracciati del favicon), riempito, con un po' di spessore
const MARCHIO = [
  "M3.87,43.94c8.81,0,13.22-5.13,13.22-15.38V0H0v43.5c1.17.28,2.45.44,3.87.44Z",
  "M51.94,8.4c-2.49-2.4-5.47-4.29-8.94-5.66v25.54c0,12.23-3.37,21.61-10.12,28.13-6.75,6.52-16.42,9.78-29.01,9.78-1.33,0-2.61-.04-3.87-.12v1.34h25.5c11.27,0,19.94-2.97,26.02-8.92,6.07-5.95,9.11-14.46,9.11-25.54s-2.9-18.95-8.69-24.55Z",
];
export function formaMarchio(n, alto = 2.7, spessore = 0.28) {
  const W = 61, H = 68, sc = 8, c = document.createElement("canvas");
  c.width = W * sc; c.height = H * sc;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(sc, sc); g.fillStyle = "#fff";
  for (const d of MARCHIO) g.fill(new Path2D(d));
  const dati = g.getImageData(0, 0, c.width, c.height).data, pieni = [];
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (dati[(y * c.width + x) * 4 + 3] > 128) pieni.push(x, y);
  const m = pieni.length / 2, a = vuoto(n), s = alto / c.height;
  for (let k = 0; k < n; k++) {
    const q = Math.floor(Math.random() * m);
    const x = pieni[q * 2] + Math.random() * 2, y = pieni[q * 2 + 1] + Math.random() * 2;
    metti(a, k, (x - c.width / 2) * s, -(y - c.height / 2) * s, (Math.random() - 0.5) * spessore);
  }
  return a;
}

// punti vicini con indici vicini: mescolando, la cascata del passaggio si sparpaglia su tutta la forma
function mescola(a) {
  const n = a.length / 4;
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    for (let c = 0; c < 4; c++) { const t = a[k * 4 + c]; a[k * 4 + c] = a[j * 4 + c]; a[j * 4 + c] = t; }
  }
  return a;
}
