// Campiona le lettere di un elemento HTML così come sono a schermo (font, misura, letter-spacing, righe) e restituisce
// n punti in unità del mondo (u = unità per px CSS), centrati sul box dell'elemento. Usato da polvere.js e servizi-scroll.js.
//   righe: gli elementi .riga dentro l'elemento (una per riga), altrimenti l'elemento stesso è una riga sola
export function campiona(el, n, u) {
  const box = el.getBoundingClientRect();
  const righe = el.querySelectorAll(".riga").length ? [...el.querySelectorAll(".riga")] : [el];
  const K = 2, pad = 16, W = Math.ceil((box.width + pad * 2) * K), H = Math.ceil((box.height + pad * 2) * K);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(K, K);
  g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  for (const riga of righe) {
    const r = riga.getBoundingClientRect(), cs = getComputedStyle(riga), fs = parseFloat(cs.fontSize);
    const testo = riga.textContent.trim();
    if (!testo) continue;
    g.font = `${cs.fontWeight} ${fs}px Inter`;
    g.letterSpacing = cs.letterSpacing;
    const m = g.measureText(testo);
    // linea di base: il font sta centrato sulla riga (vale per elementi inline e per righe a blocco di una riga)
    const base = (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    g.fillText(testo, r.left - box.left + pad, r.top - box.top + pad + base);
  }
  const d = g.getImageData(0, 0, W, H).data, pieni = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 140) pieni.push(x, y);
  const q = pieni.length / 2, punti = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const j = Math.floor(Math.random() * q);
    const px = (pieni[j * 2] + Math.random()) / K - pad - box.width / 2, py = (pieni[j * 2 + 1] + Math.random()) / K - pad - box.height / 2;
    punti[k * 4] = px * u; punti[k * 4 + 1] = -py * u; punti[k * 4 + 2] = (Math.random() - 0.5) * 0.02; punti[k * 4 + 3] = 1;
  }
  return { punti, area: q / (K * K) }; // area: px² pieni
}

// la scritta che si sfalda: ogni granello si sposta poco dal suo posto, in avanti e verso l'alto (polvere nel vento)
export function sfalda(base, forza = 1) {
  const a = new Float32Array(base.length);
  for (let k = 0; k < base.length / 4; k++) {
    const f = Math.random() ** 1.6 * forza;
    a[k * 4] = base[k * 4] + (Math.random() - 0.35) * 0.5 * f;
    a[k * 4 + 1] = base[k * 4 + 1] + (Math.random() - 0.25) * 0.35 * f;
    a[k * 4 + 2] = (Math.random() - 0.5) * 1.4 * f; a[k * 4 + 3] = 1;
  }
  return a;
}

// granelli più grandi sulle parole più grandi: stessa densità ovunque (n è fisso). Tarato su "IL TUO" a 104 px.
export const DIM = 0.022, AREA_RIF = 11554;
export const dimPer = (area, n, max = 2) => DIM * Math.min(max, Math.max(0.5, Math.sqrt((area / AREA_RIF) * (16384 / n))));
