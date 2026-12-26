(function () {
  'use strict';
  /* lingua della pagina: le pagine in /en/ hanno <html lang="en"> */
  var EN = (document.documentElement.lang || '').slice(0, 2) === 'en';
  function T(it, en) { return EN ? en : it; }

  /* ── SCROLL REVEAL ── */
  var obs = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  /* ── CURSOR ── */
  function initCursor() {
    if (window.matchMedia('(hover: none)').matches) return;

    var dot  = document.createElement('div');
    var ring = document.createElement('div');
    dot.className  = 'jd-cursor';
    ring.className = 'jd-cursor-ring';
    document.body.appendChild(dot);
    document.body.appendChild(ring);
    document.body.classList.add('jd-cursor-on');

    /* start both elements off-screen so they don't flash at 0,0 */
    dot.style.transform  = 'translate(-200px, -200px)';
    ring.style.transform = 'translate(-200px, -200px)';

    var mx = -200, my = -200;
    var rx = -200, ry = -200;

    function updateCursorColor() {
      var el = document.elementFromPoint(mx, my);
      while (el) {
        var bg = window.getComputedStyle(el).backgroundColor;
        var rgb = bg.match(/\d+/g);
        if (rgb && rgb.length >= 3 && !(rgb[0] === '0' && rgb[1] === '0' && rgb[2] === '0' && rgb[3] === '0')) {
          var brightness = (parseInt(rgb[0]) * 299 + parseInt(rgb[1]) * 587 + parseInt(rgb[2]) * 114) / 1000;
          var isDark = brightness < 100;
          dot.classList.toggle('light', isDark);
          ring.classList.toggle('light', isDark);
          return;
        }
        el = el.parentElement;
      }
    }

    document.addEventListener('mousemove', function (e) {
      mx = e.clientX;
      my = e.clientY;
      dot.style.transform = 'translate(calc(' + mx + 'px - 50%), calc(' + my + 'px - 50%))';
      updateCursorColor();
    });

    /* ring follows with lerp via rAF — GPU compositing only, no layout reflow */
    (function loop() {
      rx += (mx - rx) * 0.12;
      ry += (my - ry) * 0.12;
      ring.style.transform = 'translate(calc(' + rx + 'px - 50%), calc(' + ry + 'px - 50%))';
      requestAnimationFrame(loop);
    })();

    document.querySelectorAll('a, button, [role="button"], input, textarea, select, label').forEach(function (el) {
      el.addEventListener('mouseenter', function () { document.body.classList.add('jd-cursor-hover'); });
      el.addEventListener('mouseleave', function () { document.body.classList.remove('jd-cursor-hover'); });
    });
  }

  /* ── MOBILE NAV ── */
  function initMobileNav() {
    var header = document.querySelector('header');
    var nav    = header && header.querySelector('nav');
    if (!nav) return;

    /* hamburger button — stili inline per evitare conflitti CSS */
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', T('Apri il menu', 'Open menu'));
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'jd-menu');
    btn.style.cssText = 'display:none;flex-direction:column;justify-content:center;gap:6px;width:36px;height:36px;background:none;border:none;cursor:pointer;padding:4px;position:relative;z-index:601;color:#fff;';
    btn.innerHTML =
      '<span style="display:block;width:100%;height:1.5px;background:currentColor;transition:transform 0.4s,opacity 0.3s;transform-origin:center;"></span>' +
      '<span style="display:block;width:100%;height:1.5px;background:currentColor;transition:transform 0.4s,opacity 0.3s;transform-origin:center;"></span>';
    header.appendChild(btn);

    /* mostra su mobile */
    var isOpen = false;
    var stretto = window.matchMedia('(max-width: 860px)');   /* stesso limite in anim.css */
    function checkMobile() {
      btn.style.display = stretto.matches ? 'flex' : 'none';
      if (!stretto.matches && isOpen) apri(false);
    }
    checkMobile();
    stretto.addEventListener('change', checkMobile);

    /* overlay — tutto inline */
    var overlay = document.createElement('div');
    overlay.id = 'jd-menu';
    overlay.inert = true;
    overlay.style.cssText = 'position:fixed;inset:0;z-index:600;background:#111;display:flex;flex-direction:column;justify-content:center;padding:80px 36px 60px;opacity:0;pointer-events:none;transition:opacity 0.35s ease;';

    /* voci menu */
    nav.querySelectorAll('a').forEach(function (link) {
      var a = document.createElement('a');
      a.href = link.getAttribute('href');
      a.textContent = link.textContent;
      a.style.cssText = 'display:block;font-family:Inter,-apple-system,Helvetica,sans-serif;font-size:clamp(40px,12vw,64px);font-weight:800;letter-spacing:-0.03em;text-transform:uppercase;text-decoration:none;color:rgba(255,255,255,0.6);line-height:1.15;transition:color 0.2s;';
      a.addEventListener('mouseenter', function () { a.style.color = '#fff'; });
      a.addEventListener('mouseleave', function () { a.style.color = 'rgba(255,255,255,0.6)'; });
      overlay.appendChild(a);
    });

    /* contatti diretti nel menu */
    var cont = document.createElement('div');
    cont.style.cssText = 'display:flex;gap:8px;margin-top:36px;';
    [['WhatsApp', CONTATTI.wa, true], [T('Chiama', 'Call'), CONTATTI.tel], ['Mail', CONTATTI.mail]].forEach(function (c, i) {
      var a = document.createElement('a');
      a.href = c[1]; a.textContent = c[0];
      if (c[2]) { a.target = '_blank'; a.rel = 'noopener'; }
      a.style.cssText = 'flex:1;text-align:center;padding:14px 6px;border-radius:999px;font-family:Inter,-apple-system,Helvetica,sans-serif;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;' +
        (i === 0 ? 'background:#c4b49c;color:#111;' : 'border:1px solid #2a2a2a;color:rgba(255,255,255,0.75);');
      cont.appendChild(a);
    });
    overlay.appendChild(cont);

    /* social footer */
    var footer = document.createElement('div');
    footer.style.cssText = 'position:absolute;bottom:40px;left:36px;right:36px;display:flex;gap:24px;';
    [['Instagram','https://www.instagram.com/juridabiankov'],
     ['Behance','https://www.behance.net/juridabiankov'],
     ['LinkedIn','https://www.linkedin.com/in/juri-dabiankov-51998220/']].forEach(function(item) {
      var a = document.createElement('a');
      a.href = item[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = item[0];
      a.style.cssText = 'font-family:Inter,-apple-system,Helvetica,sans-serif;font-size:12px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;color:rgba(255,255,255,.62);transition:color 0.2s;';
      a.addEventListener('mouseenter', function () { a.style.color = '#fff'; });
      a.addEventListener('mouseleave', function () { a.style.color = 'rgba(255,255,255,0.62)'; });
      footer.appendChild(a);
    });
    overlay.appendChild(footer);

    document.body.appendChild(overlay);

    /* tutte le pagine sono scure (#111): il pulsante resta bianco, anche con l'header pieno */
    var fuori = [];
    function apri(si) {
      if (si === isOpen) return;
      isOpen = si;
      overlay.style.opacity        = si ? '1' : '0';
      overlay.style.pointerEvents  = si ? 'auto' : 'none';
      overlay.inert = !si;
      document.body.style.overflow = si ? 'hidden' : '';
      /* l'header sale sopra il menu, così la X si vede e si tocca */
      header.style.zIndex         = si ? '601' : '';
      header.style.background     = si ? 'transparent' : '';
      header.style.borderColor    = si ? 'transparent' : '';
      btn.setAttribute('aria-expanded', si ? 'true' : 'false');
      btn.setAttribute('aria-label', si ? T('Chiudi il menu', 'Close menu') : T('Apri il menu', 'Open menu'));
      var spans = btn.querySelectorAll('span');
      spans[0].style.transform = si ? 'translateY(3.75px) rotate(45deg)'  : '';
      spans[1].style.transform = si ? 'translateY(-3.75px) rotate(-45deg)' : '';
      /* a menu aperto il fuoco resta tra header e menu: il resto della pagina è inerte */
      if (si) {
        fuori = [].filter.call(document.body.children, function (el) { return el !== header && el !== overlay && !el.inert; });
        fuori.forEach(function (el) { el.inert = true; });
      } else {
        fuori.forEach(function (el) { el.inert = false; });
        fuori = [];
      }
    }
    btn.addEventListener('click', function () { apri(!isOpen); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) { apri(false); btn.focus(); }
    });
    overlay.addEventListener('click', function (e) {
      if (e.target.closest('a')) apri(false);
    });
  }

  /* ── PREVENT # JUMP ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#"]');
    if (a) e.preventDefault();
  });

  /* ── PAGE TRANSITIONS ── */
  function initTransitions() {
    var overlay = document.createElement('div');
    overlay.className = 'jd-transition';
    overlay.style.cssText = 'background:#111111;transform:scaleY(0);transform-origin:bottom;';
    document.body.appendChild(overlay);

    document.querySelectorAll('a[href]').forEach(function (link) {
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto') === 0 || href.indexOf('tel') === 0 || href.indexOf('http') === 0 || link.target === '_blank') return;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var dest = link.href;
        if (dest === window.location.href) {
          window.location.reload();
          return;
        }
        overlay.style.transition      = 'transform 0.38s cubic-bezier(0.76,0,0.24,1)';
        overlay.style.transformOrigin = 'bottom';
        overlay.style.transform       = 'scaleY(1)';
        setTimeout(function () { window.location.assign(dest); }, 360);
      });
    });

    window.addEventListener('pageshow', function () {
      overlay.style.transition = 'none';
      overlay.style.transform  = 'scaleY(0)';
    });
  }

  /* ── VIDEO HEADERS ── */
  function initVideos() {
    document.querySelectorAll('.project-video, .hero-video').forEach(function (video) {
      function show() { video.classList.add('loaded'); }
      if (video.readyState >= 1) {
        show();
      } else {
        video.addEventListener('loadedmetadata', show, { once: true });
        video.addEventListener('canplay', show, { once: true });
        setTimeout(show, 800);
      }
    });
  }

  /* ── MASONRY (galleria immagini senza crop e senza buchi) ── */
  function initMasonry() {
    document.querySelectorAll('.id, .it, .iq').forEach(function (group) {
      var imgs = Array.prototype.slice.call(group.querySelectorAll('img'));
      if (imgs.length < 2) return;

      var cols = group.classList.contains('it') ? 3 : 2;
      var colEls = [];
      var colHeights = [];
      for (var i = 0; i < cols; i++) {
        var c = document.createElement('div');
        c.className = 'jd-mcol';
        colEls.push(c);
        colHeights.push(0);
      }

      function place(img) {
        var ratio = (img.naturalWidth && img.naturalHeight) ? (img.naturalHeight / img.naturalWidth) : 1;
        var shortest = 0;
        for (var i = 1; i < cols; i++) {
          if (colHeights[i] < colHeights[shortest]) shortest = i;
        }
        colEls[shortest].appendChild(img);
        colHeights[shortest] += ratio;
      }

      function finish() {
        imgs.forEach(place);
        group.innerHTML = '';
        colEls.forEach(function (c) { group.appendChild(c); });
        group.classList.add('jd-ready');
      }

      var pending = 0;
      imgs.forEach(function (img) {
        if (!(img.complete && img.naturalWidth)) {
          pending++;
          img.addEventListener('load', function () {
            pending--;
            if (pending === 0) finish();
          }, { once: true });
        }
      });
      if (pending === 0) finish();
    });
  }

  /* ── LIGHTBOX ── */
  function initLightbox() {
    var imgs = Array.prototype.slice.call(
      document.querySelectorAll('.if img, .id img, .it img, .iq img, .ial img, .iar img, .img-duo img, .img-quad img, .img-asym-l img, .img-asym-r img, .img-full img, .img-full-inset img')
    );
    if (!imgs.length) return;

    var overlay = document.createElement('div');
    overlay.className = 'jd-lightbox';

    var imgEl = document.createElement('img');
    var closeBtn = document.createElement('button');
    closeBtn.className = 'jd-lightbox-close';
    closeBtn.setAttribute('aria-label', T('Chiudi', 'Close'));
    closeBtn.textContent = T('Chiudi ✕', 'Close ✕');
    var prevBtn = document.createElement('button');
    prevBtn.className = 'jd-lightbox-prev';
    prevBtn.setAttribute('aria-label', 'Immagine precedente');
    prevBtn.innerHTML = '←';
    var nextBtn = document.createElement('button');
    nextBtn.className = 'jd-lightbox-next';
    nextBtn.setAttribute('aria-label', 'Immagine successiva');
    nextBtn.innerHTML = '→';
    var counter = document.createElement('div');
    counter.className = 'jd-lightbox-counter';

    overlay.appendChild(imgEl);
    overlay.appendChild(closeBtn);
    overlay.appendChild(prevBtn);
    overlay.appendChild(nextBtn);
    overlay.appendChild(counter);
    document.body.appendChild(overlay);

    var current = 0;

    function show(i) {
      current = (i + imgs.length) % imgs.length;
      imgEl.src = imgs[current].currentSrc || imgs[current].src;
      imgEl.alt = imgs[current].alt || '';
      counter.textContent = (current + 1) + ' / ' + imgs.length;
      var multi = imgs.length > 1;
      prevBtn.style.display = multi ? '' : 'none';
      nextBtn.style.display = multi ? '' : 'none';
      counter.style.display = multi ? '' : 'none';
    }

    function open(i) {
      show(i);
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    function close() {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }

    imgs.forEach(function (img, i) {
      img.addEventListener('click', function () { open(i); });
    });

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { show(current - 1); });
    nextBtn.addEventListener('click', function () { show(current + 1); });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('active')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'ArrowRight') show(current + 1);
    });
  }

  /* ── CONTATTI: dock fisso + tracciamento clic (WhatsApp / telefono / mail) ── */
  var CONTATTI = {
    wa:   'https://wa.me/390694533770?text=' + encodeURIComponent(T('Ciao Juri, ti scrivo dal sito per un progetto: ', 'Hi Juri, I\'m writing from your website about a project: ')),
    tel:  'tel:+390694533770',
    mail: 'mailto:info@juridabiankov.com?subject=' + encodeURIComponent(T('Nuovo progetto', 'New project'))
  };
  var ICONE = {
    wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" fill="currentColor"/>',
    tel: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1Z" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m3.5 6 8.5 7 8.5-7" fill="none" stroke="currentColor" stroke-width="1.5"/>'
  };

  /* la pagina di provenienza entra nel testo WhatsApp: «dal sito (pagina Vera)» */
  function nomePagina() {
    if (/^\/(index\.html)?$/.test(location.pathname)) return 'Home';
    return (document.title.split(/\s[—|]\s/)[0] || '').trim() || location.pathname;
  }
  function conFonte(h) {
    var i = h.indexOf('text=');
    if (i < 0) return h + (h.indexOf('?') < 0 ? '?' : '&') + 'text=' + encodeURIComponent(T('Ciao Juri, ti scrivo dal sito (pagina ', 'Hi Juri, I\'m writing from your website (page ') + nomePagina() + '): ');
    var testo;
    try { testo = decodeURIComponent(h.slice(i + 5).replace(/\+/g, ' ')); } catch (err) { return h; }
    if (testo.indexOf('(pagina ') > -1 || testo.indexOf('(page ') > -1) return h;
    if (testo.indexOf('dal sito') > -1) testo = testo.replace('dal sito', 'dal sito (pagina ' + nomePagina() + ')');
    else if (testo.indexOf('your website') > -1) testo = testo.replace('your website', 'your website (page ' + nomePagina() + ')');
    else testo = '[' + T('pagina ', 'page ') + nomePagina() + '] ' + testo;
    return h.slice(0, i + 5) + encodeURIComponent(testo);
  }

  /* ── FINE CASO STUDIO: «Un progetto come questo?» + WhatsApp / telefono / mail ──
     Solo sulle pagine works/ che non hanno già un blocco contatti (Cinema, Sampdoria hanno il loro).
     Il messaggio WhatsApp cita la pagina da sé: conFonte() aggiunge «(pagina <nome progetto>)». */
  function initFineCaso() {
    var generale = /\/(about|services|works|en\/work)(\.html)?$/.test(location.pathname);
    if (!generale && !/\/works\//.test(location.pathname)) return;
    if (document.querySelector('.contatto-sala, [data-contatti], meta[http-equiv="refresh"]')) return;
    var dopo = document.querySelector('a.next') || document.querySelector('body > footer') || document.querySelector('footer');
    if (!dopo) return;
    var st = document.createElement('style');
    st.textContent =
      '.jd-fine{display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:end;padding:120px 64px;border-top:1px solid #2a2a2a;background:#111;color:#fff;font-family:Inter,-apple-system,Helvetica,sans-serif;}' +
      '.jd-fine .lbl{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#9a9a90;margin:0 0 24px;}' +
      '.jd-fine h2{font-size:clamp(34px,4.6vw,68px);font-weight:800;line-height:.95;letter-spacing:-.03em;text-transform:uppercase;margin:0;}' +
      '.jd-fine h2 em{font-style:normal;color:#c4b49c;}' +
      '.jd-fine p{font-size:15px;line-height:1.7;color:#9a9a90;max-width:440px;margin:24px 0 0;}' +
      '.jd-fine .az{display:flex;flex-direction:column;}' +
      '.jd-fine .az a{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 0;border-bottom:1px solid #2a2a2a;font-size:12px;letter-spacing:.16em;text-transform:uppercase;text-decoration:none;color:#fff;transition:color .2s,padding .3s;}' +
      '.jd-fine .az a:first-child{border-top:1px solid #2a2a2a;}' +
      '.jd-fine .az a span:last-child{color:#9a9a90;letter-spacing:.06em;text-transform:none;font-size:14px;}' +
      '.jd-fine .az a:hover{color:#c4b49c;padding-left:8px;}' +
      '.jd-fine .az a.wa{color:#c4b49c;}' +
      '@media(max-width:900px){.jd-fine{grid-template-columns:1fr;gap:40px;padding:80px 24px;}}' +
      '@media(prefers-reduced-motion:reduce){.jd-fine .az a{transition:none;}}';
    document.head.appendChild(st);
    var s = document.createElement('section');
    s.className = 'jd-fine';
    s.setAttribute('data-contatti', '');
    s.setAttribute('aria-label', T('Contatti', 'Contact'));
    s.innerHTML =
      '<div><p class="lbl">' + (generale ? T('Contatti', 'Contact') : 'Ti serve qualcosa di simile?') + '</p>' +
      '<h2>' + (generale ? T('Un progetto<br><em>in mente?</em>', 'A project<br><em>in mind?</em>') : 'Un progetto<br>come <em>questo?</em>') + '</h2>' +
      '<p>' + T('Prima chiacchierata gratuita. Poi un preventivo scritto. Rispondiamo entro 24 ore.', 'First call free. Then a written quote. We reply within 24 hours.') + '</p></div>' +
      '<div class="az">' +
      '<a class="wa" href="https://wa.me/390694533770?text=' + encodeURIComponent(generale ? T('Ciao Juri, ti scrivo dal sito per un progetto: ', 'Hi Juri, I\'m writing from your website about a project: ') : 'Ciao Juri, ti scrivo dal sito: vorrei un progetto simile. ') + '" target="_blank" rel="noopener"><span>WhatsApp</span><span>' + T('Scrivici in chat', 'Chat with us') + '</span></a>' +
      '<a href="' + T('/contact.html', '/en/contact.html') + '?tipo=call#modulo"><span>' + T('Call gratuita', 'Free call') + '</span><span>' + T('30 minuti sul tuo brand', '30 minutes on your brand') + '</span></a>' +
      '<a href="' + CONTATTI.tel + '"><span>' + T('Telefono', 'Phone') + '</span><span>06 9453 3770</span></a>' +
      '<a href="mailto:info@juridabiankov.com?subject=' + encodeURIComponent(generale ? T('Nuovo progetto', 'New project') : 'Un progetto come ' + nomePagina()) + '"><span>Email</span><span>info@juridabiankov.com</span></a>' +
      '</div>';
    dopo.parentNode.insertBefore(s, dopo);
  }

  function initContatti() {
    /* tracciamento: ogni clic su WhatsApp, telefono o mail diventa un evento (GA4 quando sarà installato) */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var h = a.getAttribute('href') || '';
      var metodo = h.indexOf('wa.me') > -1 ? 'whatsapp' : h.indexOf('tel:') === 0 ? 'telefono' : h.indexOf('mailto:') === 0 ? 'email' : '';
      if (!metodo) return;
      if (metodo === 'whatsapp') a.setAttribute('href', conFonte(h));
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'contatto', { metodo: metodo, pagina: location.pathname });
      }
    }, true);

    /* niente dock su intro, biglietto da visita e pagina contatti */
    var p = location.pathname;
    if (/intro\.html|\/card\/|contact\.html/.test(p) || document.body.hasAttribute('data-no-dock')) return;

    var st = document.createElement('style');
    st.textContent =
      '.jd-dock{position:fixed;right:24px;bottom:24px;z-index:500;display:flex;align-items:center;gap:2px;padding:6px;' +
      'background:rgba(17,17,17,.92);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #2a2a2a;border-radius:999px;' +
      'opacity:0;transform:translateY(16px);pointer-events:none;transition:opacity .45s cubic-bezier(.22,1,.36,1),transform .45s cubic-bezier(.22,1,.36,1);}' +
      '.jd-dock.on{opacity:1;transform:none;pointer-events:auto;}' +
      '.jd-dock a{display:flex;align-items:center;gap:10px;height:40px;padding:0 12px;border-radius:999px;color:rgba(255,255,255,.62);text-decoration:none;' +
      'font:500 12px/1 Inter,-apple-system,Helvetica,sans-serif;letter-spacing:.08em;text-transform:uppercase;transition:color .2s,background .2s;}' +
      '.jd-dock a:hover,.jd-dock a:focus-visible{color:#111;background:#c4b49c;outline:none;}' +
      '.jd-dock a.wa{color:#111;background:#c4b49c;padding:0 16px;}' +
      '.jd-dock a.wa:hover{background:#fff;}' +
      '.jd-dock svg{width:16px;height:16px;flex-shrink:0;}' +
      '.jd-dock .lbl-x{display:none;}' +
      '@media(max-width:600px){.jd-dock{left:12px;right:12px;bottom:12px;justify-content:space-between;}.jd-dock a{flex:1;justify-content:center;padding:0 8px;}.jd-dock .lbl-x{display:inline;}}' +
      '@media(max-width:360px){.jd-dock a{padding:0 4px;gap:6px;letter-spacing:.02em;}.jd-dock a.wa{padding:0 10px;}}' +
      '@media(prefers-reduced-motion:reduce){.jd-dock{transition:none;}}';
    document.head.appendChild(st);

    var dock = document.createElement('nav');
    dock.className = 'jd-dock';
    dock.setAttribute('aria-label', T('Contatti rapidi', 'Quick contacts'));
    function voce(k, cls, label, extra, ext) {
      return '<a class="' + cls + '" href="' + CONTATTI[k] + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + ' aria-label="' + label + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE[k] + '</svg>' + extra + '</a>';
    }
    dock.innerHTML =
      voce('wa', 'wa', T('Scrivici su WhatsApp', 'Message us on WhatsApp'), '<span>WhatsApp</span>', true) +
      voce('tel', 'tel', T('Chiamaci', 'Call us'), '<span class="lbl-x">' + T('Chiama', 'Call') + '</span>') +
      voce('mail', 'mail', T('Scrivici una mail', 'Email us'), '<span class="lbl-x">Mail</span>');
    document.body.appendChild(dock);

    /* compare dopo il primo schermo; sparisce quando sono già visibili altri contatti (CTA, footer) */
    var visibili = 0;
    function aggiorna() {
      var on = window.scrollY > window.innerHeight * 0.6 && visibili === 0 && !window._jdBanner;
      dock.classList.toggle('on', on);
    }
    window._jdDockAggiorna = aggiorna;
    var bersagli = document.querySelectorAll('.contatto-sala, footer, .footer-cta, [data-contatti]');
    if ('IntersectionObserver' in window && bersagli.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.target._vis !== en.isIntersecting) {
            visibili += en.isIntersecting ? 1 : -1;
            en.target._vis = en.isIntersecting;
          }
        });
        aggiorna();
      });
      bersagli.forEach(function (b) { b._vis = false; io.observe(b); });
    }
    window.addEventListener('scroll', aggiorna, { passive: true });
    aggiorna();
  }

  /* ── CONSENSO COOKIE + GOOGLE ANALYTICS (GA4 parte solo dopo "Accetta") ── */
  var GA_ID = 'G-WJ510ST5XG';
  var CHIAVE = 'jd-consenso';

  function caricaGA() {
    if (window._jdGA || location.hostname !== 'juridabiankov.com') return;
    window._jdGA = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  function leggiConsenso() {
    try { return localStorage.getItem(CHIAVE); } catch (e) { return null; }
  }
  function salvaConsenso(v) {
    try { localStorage.setItem(CHIAVE, v); } catch (e) {}
  }

  /* usato dalla pagina privacy: "Cambia le preferenze" */
  window.jdRiapriConsenso = function () {
    try { localStorage.removeItem(CHIAVE); } catch (e) {}
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (n.indexOf('_ga') === 0) {
        document.cookie = n + '=; Max-Age=0; path=/; domain=.juridabiankov.com';
        document.cookie = n + '=; Max-Age=0; path=/';
      }
    });
    location.reload();
  };

  function initConsenso() {
    /* link Privacy in ogni footer */
    document.querySelectorAll('footer').forEach(function (f) {
      if (f.querySelector('a[href*="privacy"]')) return;
      /* nella riga dei link (Behance · LinkedIn · Instagram), con lo stesso stile; mai dentro la frase grande */
      var riga = f.querySelector('.footer-links:not(.footer-servizi)') || [].slice.call(f.querySelectorAll('div')).filter(function (d) {
        return d.children.length && [].every.call(d.children, function (c) { return c.tagName === 'A'; }) && !d.querySelector('[data-polvere]');
      })[0];
      var a = document.createElement('a');
      a.href = T('/privacy.html', '/en/privacy.html'); a.textContent = 'Privacy';
      if (riga) { a.className = (riga.querySelector('a') || {}).className || ''; riga.appendChild(a); return; }
      var copy = f.querySelector('.footer-copy, .fc, [class*="copy"]');
      if (copy) { a.style.cssText = 'color:inherit;text-decoration:none'; copy.appendChild(document.createTextNode(' · ')); copy.appendChild(a); }
    });

    var scelta = leggiConsenso();
    if (scelta === 'si') { caricaGA(); return; }
    if (scelta === 'no' || /\/card\//.test(location.pathname)) return;

    var st = document.createElement('style');
    st.textContent =
      '.jd-consenso{position:fixed;right:24px;bottom:24px;z-index:520;max-width:380px;padding:22px 22px 18px;background:#1b1b1b;border:1px solid #2a2a2a;color:rgba(255,255,255,.72);' +
      'font:300 13px/1.65 Inter,-apple-system,Helvetica,sans-serif;opacity:0;transform:translateY(12px);transition:opacity .4s,transform .4s;}' +
      '.jd-consenso.on{opacity:1;transform:none;}' +
      '.jd-consenso p{margin:0 0 16px;}' +
      '.jd-consenso a{color:#c4b49c;text-decoration:none;}' +
      '.jd-consenso .b{display:flex;gap:8px;}' +
      '.jd-consenso button{flex:1;height:40px;border-radius:999px;font:600 12px/1 Inter,-apple-system,Helvetica,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;' +
      'border:1px solid #c4b49c;background:transparent;color:#c4b49c;transition:background .2s,color .2s;}' +
      '.jd-consenso button:hover,.jd-consenso button:focus-visible{background:#c4b49c;color:#111;outline:none;}' +
      '@media(max-width:600px){.jd-consenso{left:12px;right:12px;bottom:12px;max-width:none;}}';
    document.head.appendChild(st);

    var box = document.createElement('div');
    box.className = 'jd-consenso';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', T('Preferenze cookie', 'Cookie preferences'));
    box.innerHTML =
      T('<p>Usiamo cookie di analisi (Google Analytics) per capire quali pagine funzionano, solo se ci dai l\'ok. Niente pubblicità. <a href="/privacy.html">Privacy</a></p>',
        '<p>We use analytics cookies (Google Analytics) to see which pages work, only if you say yes. No advertising. <a href="/en/privacy.html">Privacy</a></p>') +
      '<div class="b"><button type="button" data-v="no">' + T('Rifiuta', 'Decline') + '</button><button type="button" data-v="si">' + T('Accetta', 'Accept') + '</button></div>';
    document.body.appendChild(box);
    window._jdBanner = true;
    document.body.classList.add('jd-con-banner');
    requestAnimationFrame(function () { box.classList.add('on'); });

    box.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-v');
      if (!v) return;
      salvaConsenso(v);
      if (v === 'si') caricaGA();
      box.remove();
      window._jdBanner = false;
      document.body.classList.remove('jd-con-banner');
      if (window._jdDockAggiorna) window._jdDockAggiorna();
    });
  }

  /* ── INIT ── */
  function init() {
    document.querySelectorAll('[data-anim]').forEach(function (el) {
      obs.observe(el);
    });
    /* initCursor(); — disabilitato temporaneamente */
    initMobileNav();
    initTransitions();
    initVideos();
    initMasonry();
    initLightbox();
    initConsenso();
    initFineCaso();
    initContatti();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
