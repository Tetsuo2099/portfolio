// Parole di polvere d'oro — avvio leggero. Ogni elemento con data-polvere diventa polvere (fx/polvere.js);
// Three.js e le particelle si caricano solo quando la prima parola si avvicina.
// Uso: <em data-polvere>UNA</em>, anche dentro un link: <a class="cta-polvere" href="contact.html"><em data-polvere>IL TUO</em></a>
// Senza WebGL o con "riduci movimento" resta il testo normale.
const parole = [...document.querySelectorAll("[data-polvere]")];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const webgl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();

// quando la parola è "arrivata": dopo l'entrata di anim.js ([data-anim] → .in) o dopo la salita delle righe del titolo
function rivelato(el) {
  return new Promise((ok) => {
    const anim = el.closest("[data-anim]");
    if (!anim) return document.fonts.ready.then(() => setTimeout(ok, el.closest(".line") ? 1100 : 300));
    const pronto = () => setTimeout(ok, anim.dataset.anim === "line" ? 750 : 500);
    if (anim.classList.contains("in")) return pronto();
    new MutationObserver((m, o) => { if (anim.classList.contains("in")) { o.disconnect(); pronto(); } })
      .observe(anim, { attributes: true, attributeFilter: ["class"] });
  });
}

if (parole.length && !reduce && webgl) {
  const touch = matchMedia("(pointer: coarse)").matches;
  let modulo = null;
  for (const el of parole) {
    el.classList.add("polvere");            // invisibile: si vedrà solo come polvere
    const quando = rivelato(el);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      (modulo ||= import("./polvere.js?v=2"))
        .then((m) => m.aggiungi(el, { touch, rivelato: quando }))
        .catch((err) => { el.classList.remove("polvere"); console.warn("polvere non disponibile:", err); });
    }, { rootMargin: "150% 0px" });
    io.observe(el);
  }
}
