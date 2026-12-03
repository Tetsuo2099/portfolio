// Titoli delle intestazioni: un ingresso diverso per pagina, fatto con le lettere stesse (nessun effetto sovrapposto).
//   <h1 data-entrata="decodifica">  home      — ogni lettera passa per caratteri casuali e si "decodifica": l'idea diventa identità
//   <h1 data-entrata="accensione">  eventi    — le lettere si accendono a sfarfallio, in ordine sparso, come le luci di un palco
//   <h1 data-entrata="timbro">      branding  — le lettere scendono e si imprimono come un marchio, con un piccolo rimbalzo
//   <h1 data-entrata="piega">       packaging — le lettere si alzano piegandosi come le alette di una scatola
// Pagine progetto: galoppo, passerella, schermo, battito, schiuma, tassellatura, manifesto, fioritura, bilancia,
// glitch, costruzione, titoli, scorrimento, inchiostro (vedi anim.css).
// Va caricato subito dopo l'h1 (script normale, non differito): divide il testo prima del primo disegno, niente lampi.
// Con "riduci movimento" non fa niente e resta il testo normale.
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var titoli = document.querySelectorAll("h1[data-entrata]:not(.entrata)");
  var SEGNI = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+/=?";

  titoli.forEach(function (h) {
    var tipo = h.dataset.entrata, i = 0, lettere = [];
    h.setAttribute("aria-label", h.textContent.replace(/\u00ad/g, "").replace(/\s+/g, " ").trim());

    // divide ogni nodo di testo in parole (che non si spezzano) e lettere, lasciando intatti <br>, <em>, .line
    (function dividi(nodo) {
      Array.prototype.slice.call(nodo.childNodes).forEach(function (n) {
        if (n.nodeType === 1) return dividi(n);
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        var frammento = document.createDocumentFragment();
        n.textContent.trim().split(/\s+/).forEach(function (parola, k, tutte) {
          // il trattino morbido (&shy;) resta un punto di a capo: la parola si divide lì in due blocchi
          parola.split("\u00ad").forEach(function (pezzo, j, pezzi) {
            var p = document.createElement("span");
            p.className = "parola"; p.setAttribute("aria-hidden", "true");
            Array.from(pezzo).forEach(function (ch) {
              var l = document.createElement("span");
              l.className = "lettera"; l.textContent = ch;
              l.style.setProperty("--i", i++);
              l.style.setProperty("--r", Math.random().toFixed(3)); // per gli ordini sparsi
              p.appendChild(l); lettere.push(l);
            });
            frammento.appendChild(p);
            if (j < pezzi.length - 1) frammento.appendChild(document.createTextNode("\u00ad"));
          });
          if (k < tutte.length - 1) frammento.appendChild(document.createTextNode(" "));
        });
        n.replaceWith(frammento);
      });
    })(h);
    h.style.setProperty("--n", i);
    h.classList.add("entrata");

    if (tipo === "decodifica") decodifica(lettere);
  });

  // le lettere girano tra caratteri casuali e si fermano una dopo l'altra sulla lettera vera
  function decodifica(lettere) {
    var vere = lettere.map(function (l) { return l.textContent; });
    lettere.forEach(function (l) { l.classList.add("in-codice"); }); // invisibili finché il font non c'è
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
      // larghezza fissa per lettera: i caratteri casuali non fanno ballare la riga
      lettere.forEach(function (l) { l.style.width = l.getBoundingClientRect().width + "px"; });
      lettere.forEach(function (l) { l.textContent = " "; });
      var inizio = performance.now() + 200;
      requestAnimationFrame(function (t) { passo(t); });
      function passo(ora) {
        var finite = 0;
        lettere.forEach(function (l, k) {
          var parte = inizio + k * 45, fine = parte + 380;
          if (ora < parte) return;
          if (ora >= fine) {
            if (l.classList.contains("in-codice")) { l.textContent = vere[k]; l.classList.remove("in-codice", "gira"); }
            finite++;
          } else if (Math.random() < 0.55) {
            l.textContent = SEGNI[(Math.random() * SEGNI.length) | 0];
            l.classList.add("gira");
          }
        });
        if (finite < lettere.length) requestAnimationFrame(passo);
        else lettere.forEach(function (l) { l.style.width = ""; }); // finito: il titolo torna libero di adattarsi
      }
    });
  }
})();
