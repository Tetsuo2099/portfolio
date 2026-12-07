/* Cinema — titolo che si mette a fuoco lettera per lettera (come V E R A),
   poi una lettera si ribalta (la firma Я di Vera, qui la N → И).
   Sotto, crediti a cartelli come titoli di coda + timecode in 24 fps. */
(function () {
  var ridotto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.titolo-sala').forEach(function (h) {
    var testo = h.textContent.trim();
    var ribalta = parseInt(h.getAttribute('data-ribalta'), 10);
    h.setAttribute('aria-label', testo);
    h.textContent = '';
    var lettere = [];
    Array.prototype.forEach.call(testo, function (c, i) {
      var s = document.createElement('span');
      s.className = 'l' + (i === ribalta ? ' ribalta' : '');
      s.setAttribute('aria-hidden', 'true');
      s.textContent = c;
      s.style.setProperty('--d', (0.15 + Math.random() * 1.25).toFixed(2) + 's');
      h.appendChild(s);
      lettere.push(s);
    });
    if (ridotto) return;
    h.classList.add('pronto');
    var via = function () {
      requestAnimationFrame(function () { requestAnimationFrame(function () { h.classList.add('a-fuoco'); }); });
      if (!isNaN(ribalta) && lettere[ribalta]) {
        setTimeout(function () { lettere[ribalta].classList.add('girata'); }, 3200);
      }
    };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(via);
    setTimeout(function () { h.classList.add('a-fuoco'); }, 2500); // rete di sicurezza
  });

  // titoli delle pagine progetto: stessa messa a fuoco, rispettando <br> ed <em>
  document.querySelectorAll('.titolo-fuoco').forEach(function (h) {
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    (function dividi(nodo) {
      Array.prototype.slice.call(nodo.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
            var parola = document.createElement('span');   // la parola non si spezza
            parola.style.whiteSpace = 'nowrap'; parola.setAttribute('aria-hidden', 'true');
            Array.prototype.forEach.call(w, function (c) {
              var s = document.createElement('span');
              s.className = 'l'; s.textContent = c;
              s.style.setProperty('--d', (0.1 + Math.random() * 0.9).toFixed(2) + 's');
              parola.appendChild(s);
            });
            frag.appendChild(parola);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') { dividi(n); }
      });
    })(h);
    if (ridotto) return;
    h.classList.add('pronto');
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
      requestAnimationFrame(function () { requestAnimationFrame(function () { h.classList.add('a-fuoco'); }); });
    });
    setTimeout(function () { h.classList.add('a-fuoco'); }, 2200);
  });

  document.querySelectorAll('.crediti').forEach(function (ul) {
    var voci = ul.querySelectorAll('li');
    if (!voci.length) return;
    var i = 0;
    voci[0].classList.add('on');
    if (ridotto || voci.length < 2) return;
    setTimeout(function giro() {
      if (!document.hidden) {
        voci[i].classList.remove('on');
        i = (i + 1) % voci.length;
        voci[i].classList.add('on');
      }
      setTimeout(giro, 2900);
    }, 3600);
  });

  document.querySelectorAll('.tc').forEach(function (el) {
    if (ridotto) return;
    var t0 = performance.now();
    var due = function (n) { return (n < 10 ? '0' : '') + n; };
    (function tic() {
      var f = Math.floor((performance.now() - t0) / (1000 / 24));
      var ss = Math.floor(f / 24);
      el.textContent = due(Math.floor(ss / 3600)) + ':' + due(Math.floor(ss / 60) % 60) + ':' + due(ss % 60) + ':' + due(f % 24);
      requestAnimationFrame(tic);
    })();
  });
})();
