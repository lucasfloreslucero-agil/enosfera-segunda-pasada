/* Movimiento de la landing: aparición al hacer scroll, números que cuentan, barras que se llenan
   y detalles del gráfico de comunidades. Respeta "reducir movimiento" del sistema. */
(function () {
  'use strict';

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  if (!('IntersectionObserver' in window)) { html.classList.remove('js-anim'); return; }

  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- Qué aparece y cómo ---------- */
  // [selector, variante, demora entre hermanos en ms]
  var GRUPOS = [
    ['main .eyebrow, main .h-sec, main .h-hero, main .lead, main .persona-now', '', 0],
    ['.chooser__opts .persona__opt', 'reveal--zoom', 90],
    ['#inicio .eno-btn', '', 80],
    ['.hero-mock', 'reveal--right', 0],
    ['.sell', '', 110],
    ['#preventas .step, #preventas .row', 'reveal--left', 90],
    ['#preventas .card', 'reveal--right', 140],
    ['#pagos .rows .row', 'reveal--left', 90],
    ['#pagos .costs > div', '', 80],
    ['#pagos .example', 'reveal--right', 0],
    ['.rings', 'reveal--zoom', 0],
    ['#comunidad .row', 'reveal--left', 100],
    ['.member', '', 100],
    ['.start', '', 110],
    ['#participar .eno-notice', '', 0],
    ['.faq details', '', 45],
    ['.closing-box', 'reveal--zoom', 0]
  ];

  var vistos = new WeakSet();
  GRUPOS.forEach(function (g) {
    var porPadre = new Map();
    $$(g[0]).forEach(function (el) {
      if (vistos.has(el)) return;
      vistos.add(el);
      el.classList.add('reveal');
      if (g[1]) el.classList.add(g[1]);
      var p = el.parentNode, n = porPadre.get(p) || 0;
      porPadre.set(p, n + 1);
      el.style.setProperty('--d', Math.min(n * g[2], 600) + 'ms');
    });
  });

  var obs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      obs.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('.reveal').forEach(function (el) { obs.observe(el); });

  // Respaldo: con saltos rápidos (anclas del menú) el observador puede llegar tarde;
  // al terminar de desplazarse se muestra todo lo que ya está a la vista o quedó arriba.
  var espera = null;
  function revisar() {
    var alto = window.innerHeight;
    $$('.reveal:not(.is-in)').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width && r.top < alto) { el.classList.add('is-in'); obs.unobserve(el); }
    });
  }
  window.addEventListener('scroll', function () { clearTimeout(espera); espera = setTimeout(revisar, 160); }, { passive: true });
  window.addEventListener('load', revisar);

  // Al cambiar de perfil se reordena el recorrido: lo que todavía no se ve vuelve a animarse.
  document.addEventListener('enosfera:orden', function () {
    $$('#recorrido .reveal').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top > window.innerHeight) { el.classList.remove('is-in'); obs.observe(el); }
    });
    $$('#recorrido .bar > div').forEach(prepararBarra);
    $$('#recorrido [data-cuenta]').forEach(function (el) { el.removeAttribute('data-hecho'); numObs.observe(el); });
  });

  /* ---------- Barras que se llenan ---------- */
  var barObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var d = e.target;
      requestAnimationFrame(function () { d.style.width = d.dataset.w; });
      barObs.unobserve(d);
    });
  }, { threshold: 0.4 });
  function prepararBarra(d) {
    if (reduce) return;
    if (!d.dataset.w) d.dataset.w = d.style.width;
    var r = d.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0 && r.width) return;
    d.style.width = '0';
    barObs.observe(d);
  }
  $$('.bar > div').forEach(prepararBarra);

  /* ---------- Números que cuentan ---------- */
  var formato = new Intl.NumberFormat('es-AR');
  function contar(el) {
    if (el.dataset.hecho) return;
    el.dataset.hecho = '1';
    var fin = Number(el.dataset.cuenta), prefijo = el.dataset.prefijo || '', t0 = null, dur = 1300;
    function paso(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur), v = Math.round(fin * (1 - Math.pow(1 - k, 3)));
      el.textContent = prefijo + formato.format(v);
      if (k < 1) requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }
  var numObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      contar(e.target);
      numObs.unobserve(e.target);
    });
  }, { threshold: 0.6 });
  // Cifras que conviene animar: métricas del panel y del teléfono, avance de la preventa y montos del ejemplo.
  $$('.stat b, .phone__stats b, #preventas .num, .example .eno-pricebox b, .example b.num, .eno-pricebox b').forEach(function (el) {
    var txt = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.nodeValue : el.textContent;
    var m = txt.match(/^(\$\s)?([\d.]+)\s*$/) || txt.match(/^(\$\s)?([\d.]+)\s/);
    if (!m || reduce) return;
    var valor = Number(m[2].replace(/\./g, ''));
    if (!valor || el.children.length) {
      if (!el.children.length) return;
      // Caso "86 <span>de 100 cajas…</span>": se anima solo el número inicial.
      var span = document.createElement('span');
      span.textContent = m[2];
      el.firstChild.nodeValue = txt.replace(m[2], '');
      el.insertBefore(span, el.firstChild);
      el = span;
    }
    el.dataset.cuenta = valor;
    if (m[1]) el.dataset.prefijo = m[1];
    numObs.observe(el);
  });

  /* ---------- Gráfico de comunidades: puntos que laten en ronda ---------- */
  function escalonarPuntos() {
    $$('.rings .pt').forEach(function (p, i) { p.style.setProperty('--pd', (i * 0.13).toFixed(2) + 's'); });
  }
  // landing.js crea los puntos; se espera a que existan.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', escalonarPuntos);
  else setTimeout(escalonarPuntos, 0);
  window.addEventListener('load', escalonarPuntos);

  /* ---------- Encabezado con sombra al bajar ---------- */
  var header = document.querySelector('.site-header');
  function sombra() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', sombra, { passive: true });
  sombra();
})();
