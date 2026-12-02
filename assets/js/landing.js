/* Landing de Enosfera: modal de postulación, formulario por perfil y gráfico de comunidades. */
(function () {
  'use strict';

  // Dirección a la que se envían las postulaciones: la URL /exec del script de
  // Google Sheets (ver scripts/google-sheets/Code.gs). Es la misma planilla que la
  // landing anterior; la columna "Landing" distingue el origen si el script la tiene.
  // Para revisar los estados sin enviar nada: agregar ?demo=ok o ?demo=error a la URL.
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwtGD0_GRoVjnbKD_ILLf5FAh-ZjdaU8gyHfKAn529YcoTfqTgSYgGVVSuLkFe7ZdhtQg/exec';
  var DEMO = new URLSearchParams(location.search).get('demo');

  var MIEMBRO = 'Miembro';
  var PREVENTA = 'Lanzamientos en preventa';
  var PERFILES = [
    ['Productor/a o bodega', 'Bodegas, fincas y productores que presentan sus vinos y lanzamientos.'],
    ['Sommelier', 'Catas, maridajes, cursos y formación.'],
    ['Creador/a de contenido', 'Comunicadores, divulgadores y creadores que comparten sobre vino.'],
    ['Otro profesional del vino', 'Enólogos, docentes y otros profesionales del sector.'],
    ['Comercio', 'Vinotecas, restaurantes y otros comercios vinculados al vino.'],
    [MIEMBRO, 'Personas que disfrutan el vino y quieren descubrirlo, aprender y participar.']
  ];
  var OPCIONES = {
    comunidad: ['Estoy empezando', 'Menos de 1.000 personas', '1.000 a 5.000', '5.000 a 20.000', 'Más de 20.000'],
    interesesProyecto: ['Catas presenciales', 'Catas virtuales', 'Visitas', 'Cursos y contenidos', PREVENTA, 'Comunidad'],
    interesesMiembro: ['Catas y degustaciones', 'Visitas a bodegas', 'Cursos y contenidos', PREVENTA, 'Conocer productores y creadores']
  };
  var PROVINCIAS = ['Buenos Aires', 'Ciudad de Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán'];
  var TEXTOS = {
    proyecto: {
      titulo: 'Presentá tu proyecto y formá parte de Enosfera.',
      intro: 'Queremos conocer quién sos, qué relación tenés con el mundo del vino y qué propuestas te gustaría desarrollar dentro de la comunidad.',
      intereses: '¿Qué propuestas te gustaría desarrollar?',
      boton: 'Enviar postulación',
      nota: 'Postularte es gratuito y no implica ningún compromiso.',
      ok: '¡Recibimos tu postulación!',
      okTexto: 'Vamos a leerla con atención y te responderemos por email o por WhatsApp.'
    },
    miembro: {
      titulo: 'Sumate a la comunidad de Enosfera.',
      intro: 'Contanos qué te interesa del mundo del vino. Te vamos a avisar cuando abramos el ingreso de nuevos miembros.',
      intereses: '¿Qué te interesa del mundo del vino?',
      boton: 'Quiero sumarme',
      nota: 'Sumarte es gratuito y no implica ningún compromiso.',
      ok: '¡Gracias por sumarte!',
      okTexto: 'Te vamos a escribir por email cuando Enosfera abra el ingreso de nuevos miembros.'
    }
  };

  var HINT = '¿Hacés, compartís o disfrutás el vino? Elegí la opción que mejor te describe.';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Menú en celular ---------- */
  var header = $('.site-header'), toggle = $('.nav-toggle');
  function menu(abierto) {
    header.classList.toggle('is-open', abierto);
    toggle.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    toggle.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
  }
  if (toggle) {
    toggle.addEventListener('click', function () { menu(!header.classList.contains('is-open')); });
    $$('#site-nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && header.classList.contains('is-open')) { menu(false); toggle.focus(); } });
    document.addEventListener('click', function (e) { if (header.classList.contains('is-open') && !header.contains(e.target)) menu(false); });
  }

  /* ---------- Gráfico de comunidades ---------- */
  var rings = $('#rings');
  if (rings) {
    var ring = function (cx, cy, r, n, off) {
      for (var i = 0; i < n; i++) {
        var a = off + i * 2 * Math.PI / n;
        var pt = document.createElement('span');
        pt.className = 'pt';
        pt.style.left = Math.round(cx + r * Math.cos(a) - 7) + 'px';
        pt.style.top = Math.round(cy + r * Math.sin(a) - 7) + 'px';
        rings.insertBefore(pt, rings.querySelector('.eno-avatar'));
      }
    };
    ring(240, 215, 112, 11, 0.5);
    ring(86, 84, 64, 6, 0.2);
    ring(400, 92, 64, 6, 1.2);
  }

  /* ---------- Formulario ---------- */
  var modal = $('#modal'), form = $('#form'), success = $('#success');
  var nServer = $('#n-server'), nFields = $('#n-fields'), submitBtn = $('#submit');
  var status = 'idle';
  var modo = 'proyecto';
  var errors = {};
  var opener = null;

  var select = $('#f-prov');
  PROVINCIAS.forEach(function (p) {
    var o = document.createElement('option');
    o.value = p; o.textContent = p;
    select.appendChild(o);
  });

  function crearChips(box, labels, multi, onPick) {
    box.innerHTML = '';
    labels.forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip focusable' + (multi ? ' chip--ico' : '');
      b.setAttribute('aria-pressed', 'false');
      b.dataset.value = label;
      if (multi) {
        var i = document.createElement('i');
        i.className = 'eno-icon icon-plus';
        i.setAttribute('aria-hidden', 'true');
        b.appendChild(i);
      }
      b.appendChild(document.createTextNode(label));
      b.addEventListener('click', function () {
        if (multi) setChip(b, b.getAttribute('aria-pressed') !== 'true');
        else $$('.chip', box).forEach(function (c) { setChip(c, c === b); });
        if (onPick) onPick(label);
      });
      box.appendChild(b);
    });
  }

  function setChip(b, on) {
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    var i = b.querySelector('i');
    if (i) i.className = 'eno-icon icon-' + (on ? 'check' : 'plus');
  }
  function picked(key) {
    return $$('[data-chips="' + key + '"] .chip[aria-pressed="true"]').map(function (c) { return c.dataset.value; });
  }
  function pick(key, value, on) {
    var c = $('[data-chips="' + key + '"] .chip[data-value="' + value + '"]');
    if (c) setChip(c, on !== false);
  }

  crearChips($('[data-chips="perfil"]'), PERFILES.map(function (p) { return p[0]; }), false, function (label) {
    clearError('perfil');
    $('#perfil-hint').textContent = PERFILES.filter(function (p) { return p[0] === label; })[0][1];
    setModo(label === MIEMBRO ? 'miembro' : 'proyecto');
  });
  crearChips($('[data-chips="comunidad"]'), OPCIONES.comunidad, false);

  function setModo(m) {
    var cambio = m !== modo;
    modo = m;
    var t = TEXTOS[m];
    $('#m-t').textContent = t.titulo;
    $('#m-intro').textContent = t.intro;
    $('#l-intereses').textContent = t.intereses;
    $('#submit-note').textContent = t.nota;
    $('#l-whatsapp').textContent = m === 'miembro' ? 'WhatsApp (opcional)' : 'WhatsApp';
    $$('[data-only="proyecto"]', form).forEach(function (el) { el.hidden = m === 'miembro'; });
    if (m === 'miembro') { clearError('red'); clearError('whatsapp'); }
    if (cambio || !$('[data-chips="intereses"] .chip')) {
      crearChips($('[data-chips="intereses"]'), m === 'miembro' ? OPCIONES.interesesMiembro : OPCIONES.interesesProyecto, true);
    }
    render();
  }

  // De dónde llegó la persona: parámetros UTM del link o, si no hay, el sitio que la trajo.
  var ORIGEN = (function () {
    var q = new URLSearchParams(location.search), partes = [];
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (q.get(k)) partes.push(q.get(k)); });
    if (partes.length) return partes.join(' / ');
    try {
      var ref = document.referrer ? new URL(document.referrer).hostname : '';
      if (ref && ref !== location.hostname) return 'referido: ' + ref;
    } catch (e) {}
    return 'directo';
  })();
  var RECORRIDO = { productor: 'Productor', sommelier: 'Sommelier', creador: 'Creador de contenido' };

  function values() {
    var esMiembro = modo === 'miembro';
    var perfil = picked('perfil')[0] || '';
    return {
      modo: esMiembro ? 'Miembro' : 'Proyecto',
      perfil: perfil,
      tipo: perfil,
      nombre: form.nombre.value.trim(),
      email: form.email.value.trim(),
      whatsapp: form.whatsapp.value.trim(),
      provincia: form.provincia.value,
      red: esMiembro ? '' : form.red.value.trim(),
      comunidad: esMiembro ? '' : (picked('comunidad')[0] || ''),
      intereses: picked('intereses'),
      proyecto: esMiembro ? '' : form.proyecto.value.trim(),
      comercializa: esMiembro ? '' : form.hoy.value.trim(),
      recorrido: (typeof persona !== 'undefined' && persona && RECORRIDO[persona]) || 'Versión general',
      origen: ORIGEN,
      acepta: form.acepta.checked,
      landing: 'vista previa (textos preventa)',
      sitio: form.sitio.value
    };
  }

  function showError(key, msg) {
    var w = $('[data-field="' + key + '"]', form);
    if (!w) return;
    var out = $('.eno-field__hint, .err', w);
    w.classList.toggle('is-error', !!msg);
    var ctl = $('.ctl', w); if (ctl) ctl.classList.toggle('is-error', !!msg);
    var input = $('input, select', w); if (input && key !== 'perfil') input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    out.textContent = msg || '';
    out.hidden = !msg;
  }
  function clearError(key) {
    if (!errors[key]) return;
    delete errors[key];
    showError(key, '');
    render();
  }

  function render() {
    var ok = status === 'ok';
    var t = TEXTOS[modo];
    form.hidden = ok;
    success.hidden = !ok;
    $('#s-title').textContent = t.ok;
    $('#s-text').textContent = t.okTexto;
    nServer.hidden = status !== 'error';
    nFields.hidden = status === 'error' || Object.keys(errors).length === 0;
    submitBtn.disabled = status === 'sending';
    submitBtn.textContent = status === 'sending' ? 'Enviando…' : status === 'error' ? 'Probá de nuevo' : t.boton;
  }

  ['nombre', 'email', 'whatsapp', 'red'].forEach(function (k) {
    form[k].addEventListener('input', function () { clearError(k); });
  });
  select.addEventListener('change', function () { clearError('provincia'); });
  form.acepta.addEventListener('change', function () { clearError('acepta'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (status === 'sending') return;
    var v = values(), err = {}, esMiembro = modo === 'miembro';
    if (!v.tipo) err.perfil = 'Elegí el perfil que mejor te describe.';
    if (!v.nombre) err.nombre = 'Ingresá tu nombre y apellido.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) err.email = 'Revisá el email: parece incompleto.';
    var digitos = v.whatsapp.replace(/\D/g, '').length;
    if ((!esMiembro || digitos > 0) && digitos < 8) err.whatsapp = 'Revisá el número: parece incompleto.';
    if (!v.provincia) err.provincia = 'Elegí tu provincia.';
    if (!esMiembro && !v.red) err.red = 'Ingresá un sitio web o una red social.';
    if (!v.acepta) err.acepta = 'Para continuar, tenés que ser mayor de 18 años y aceptar la política de privacidad.';
    ['perfil', 'nombre', 'email', 'whatsapp', 'provincia', 'red', 'acepta'].forEach(function (k) { showError(k, err[k]); });
    errors = err;
    status = 'idle';
    render();
    if (Object.keys(err).length) { modal.scrollTop = 0; return; }

    status = 'sending';
    render();
    send(v).then(function () {
      status = 'ok';
      // Conversión para Google Analytics: sin datos personales, solo el tipo y el perfil.
      if (!DEMO && typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', { tipo: v.modo, perfil: v.perfil, recorrido: v.recorrido });
      }
    }, function () { status = 'error'; }).then(function () {
      render();
      modal.scrollTop = 0;
    });
  });

  function send(v) {
    if (DEMO) {
      return new Promise(function (res, rej) { setTimeout(DEMO === 'error' ? rej : res, 900); });
    }
    if (!ENDPOINT) {
      return new Promise(function (_, rej) { setTimeout(rej, 600); });
    }
    // Apps Script no acepta el preflight de CORS: el JSON viaja como text/plain.
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(v)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (res) { if (!res || res.ok !== true) throw new Error('rechazado'); });
  }

  /* ---------- Modal ---------- */
  function resetForm() {
    form.reset();
    $$('.chip', form).forEach(function (c) { setChip(c, false); });
    Object.keys(errors).forEach(function (k) { showError(k, ''); });
    errors = {};
    status = 'idle';
    $('#perfil-hint').textContent = HINT;
  }


  function preseleccionarPerfil() {
    if (!persona || picked('perfil').length) return;
    var valor = PERSONAS[persona].perfil;
    $$('[data-chips="perfil"] .chip').forEach(function (c) { setChip(c, c.dataset.value === valor); });
    $('#perfil-hint').textContent = PERFILES.filter(function (p) { return p[0] === valor; })[0][1];
  }

  // origen: 'miembro', 'preventa', 'proyecto' o vacío (botón general del encabezado).
  function open(origen) {
    if (status === 'ok') resetForm();
    if (origen === 'miembro') {
      pick('perfil', MIEMBRO);
      $$('[data-chips="perfil"] .chip').forEach(function (c) { setChip(c, c.dataset.value === MIEMBRO); });
      $('#perfil-hint').textContent = PERFILES[PERFILES.length - 1][1];
      setModo('miembro');
    } else if (origen === 'proyecto' || origen === 'preventa') {
      if (picked('perfil')[0] === MIEMBRO) {
        pick('perfil', MIEMBRO, false);
        $('#perfil-hint').textContent = HINT;
      }
      setModo('proyecto');
      preseleccionarPerfil();
      if (origen === 'preventa') pick('intereses', PREVENTA);
    } else {
      setModo(modo);
      if (modo === 'proyecto') preseleccionarPerfil();
    }
    render();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }

  $$('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () { opener = b; open(b.dataset.open); });
  });
  $$('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () { modal.close(); });
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });
  modal.addEventListener('close', function () { if (opener) opener.focus(); });

  setModo('proyecto');

  /* ---------- Recorrido según el perfil ---------- */
  // Cada perfil muestra primero lo que más le sirve. El link se puede compartir con ?perfil=productor|sommelier|creador.
  var PERSONAS = {
    productor: {
      perfil: 'Productor/a o bodega',
      eyebrow: 'Para productores y bodegas',
      titulo: 'Lanzá tus próximos vinos junto a tu comunidad.',
      texto: 'Con las preventas, quienes siguen tu proyecto compran por anticipado y acompañan cada etapa, de la cosecha al embotellado. Además, sumás un espacio propio, experiencias en tu bodega y una reputación que crece con cada propuesta.',
      orden: ['preventas', 'que-hacer', 'pagos'],
      tarjetas: ['lanzamientos', 'espacio', 'catas', 'cursos'],
      ejemplo: ['Una visita a la bodega a $ 50.000', 'Reservá tu lugar']
    },
    sommelier: {
      perfil: 'Sommelier',
      eyebrow: 'Para sommeliers',
      titulo: 'Tus catas y tus cursos, organizados y cobrados en un solo lugar.',
      texto: 'Publicás tu propuesta, definís el precio y los cupos, y Enosfera se ocupa de la inscripción, el cobro y la lista de participantes. Así sabés de antemano cuánto vas a recibir por cada lugar.',
      orden: ['que-hacer', 'pagos', 'preventas'],
      tarjetas: ['catas', 'cursos', 'espacio', 'lanzamientos'],
      ejemplo: ['Una cata a $ 50.000', 'Reservá tu lugar']
    },
    creador: {
      perfil: 'Creador/a de contenido',
      eyebrow: 'Para creadores de contenido',
      titulo: 'Convertí tu audiencia en una comunidad que te elige.',
      texto: 'Publicá contenidos abiertos y exclusivos, ofrecé cursos y experiencias, y cobrá con Mercado Pago en un espacio con tu nombre, que no depende del algoritmo de ninguna red.',
      orden: ['que-hacer', 'pagos', 'preventas'],
      tarjetas: ['cursos', 'espacio', 'catas', 'lanzamientos'],
      ejemplo: ['Un curso a $ 50.000', 'Acceder al curso']
    }
  };
  var ORDEN_BASE = ['que-hacer', 'preventas', 'pagos'];
  var TARJETAS_BASE = ['espacio', 'catas', 'cursos', 'lanzamientos'];
  var persona = null;
  var recorrido = $('#recorrido'), intro = $('#para-vos');

  function ordenar(ids, tarjetas) {
    ids.forEach(function (id) { recorrido.appendChild(document.getElementById(id)); });
    // Fondos alternados entre las secciones claras, para que no queden dos iguales seguidas.
    var blanco = true;
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el.hasAttribute('data-dark')) return;
      el.classList.toggle('sec--white', blanco);
      blanco = !blanco;
    });
    var grid = $('#que-hacer .sell-grid');
    tarjetas.forEach(function (k) { grid.appendChild($('[data-card="' + k + '"]', grid)); });
    // Avisa a motion.js para que las secciones reordenadas vuelvan a animarse al aparecer.
    document.dispatchEvent(new CustomEvent('enosfera:orden'));
  }

  // El teléfono del hero muestra un perfil de ejemplo acorde a lo elegido.
  var TELEFONO = {
    sommelier: 'Ejemplo ilustrativo del perfil de una sommelier en Enosfera, con su próxima cata',
    productor: 'Ejemplo ilustrativo del perfil de una finca en Enosfera, con una preventa en curso',
    creador: 'Ejemplo ilustrativo del perfil de un divulgador en Enosfera, con un curso exclusivo'
  };
  function mostrarTelefono(clave) {
    $$('.phone__body').forEach(function (b) { b.hidden = b.dataset.variant !== clave; });
    $('#hero-mock').setAttribute('aria-label', TELEFONO[clave]);
  }

  var ETIQUETAS = { productor: 'Productor', sommelier: 'Sommelier', creador: 'Creador de contenido', miembro: 'Disfruto el vino' };
  function marcarUrl(valor) {
    try {
      var u = new URL(location.href);
      if (valor) u.searchParams.set('perfil', valor); else u.searchParams.delete('perfil');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  function indicador(texto, accion) {
    $('#persona-now-t').innerHTML = texto;
    $('#persona-now [data-cambiar]').textContent = accion || 'Cambiar perfil';
  }

  // Vista general: sin introducción por perfil, orden base y el teléfono de la sommelier.
  function verGeneral(clave) {
    persona = null;
    intro.hidden = true;
    mostrarTelefono('sommelier');
    $('#hero-mock').setAttribute('aria-label', TELEFONO.sommelier);
    $('#ej-titulo').textContent = 'Una cata a $ 50.000';
    $('#ej-boton').textContent = 'Reservá tu lugar';
    ordenar(ORDEN_BASE, TARJETAS_BASE);
    marcarUrl(clave === 'miembro' ? 'miembro' : null);
    if (clave === 'miembro') indicador('Estás viendo Enosfera como <b>' + ETIQUETAS.miembro + '</b>.');
    else indicador('Estás viendo la versión general.', 'Elegir un perfil');
  }

  function aplicarPersona(clave) {
    var c = PERSONAS[clave];
    if (!c) return;
    persona = clave;
    indicador('Estás viendo Enosfera como <b>' + ETIQUETAS[clave] + '</b>.');
    $('#pv-eyebrow').textContent = c.eyebrow;
    $('#pv-titulo').textContent = c.titulo;
    $('#pv-texto').textContent = c.texto;
    $('#ej-titulo').textContent = c.ejemplo[0];
    $('#ej-boton').textContent = c.ejemplo[1];
    intro.hidden = false;
    mostrarTelefono(clave);
    ordenar(c.orden, c.tarjetas);
    marcarUrl(clave);
  }

  /* ---------- Primera pantalla: elegir cómo conocer Enosfera ---------- */
  // Al elegir, se actualiza la landing y se pasa a la pantalla siguiente (el hero),
  // donde el teléfono ya muestra el perfil elegido.
  function irA(el, suave) {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var top = el.getBoundingClientRect().top + window.scrollY - ($('.site-header').offsetHeight || 0);
    var html = document.documentElement;
    // El CSS tiene scroll suave global: para los saltos instantáneos se desactiva un momento.
    if (!suave || reduce) html.style.scrollBehavior = 'auto';
    window.scrollTo({ top: Math.max(0, top), behavior: suave && !reduce ? 'smooth' : 'auto' });
    if (!suave || reduce) html.style.scrollBehavior = '';
  }
  function marcarElegido(valor) {
    $$('[data-elegir]').forEach(function (b) {
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', b.dataset.elegir === valor ? 'true' : 'false');
    });
  }
  function elegir(valor, suave) {
    if (PERSONAS[valor]) aplicarPersona(valor); else verGeneral(valor);
    marcarElegido(valor);
    // Se espera un cuadro para que el reordenamiento del contenido ya esté aplicado.
    requestAnimationFrame(function () { irA($('#inicio'), suave !== false); });
  }

  $$('[data-elegir]').forEach(function (b) {
    b.addEventListener('click', function () { elegir(b.dataset.elegir); });
  });
  // "Cambiar perfil" vuelve a la primera pantalla.
  $$('[data-cambiar]').forEach(function (b) {
    b.addEventListener('click', function () {
      irA($('#elegir'), true);
      var actual = $('#elegir [aria-pressed="true"]') || $('#elegir [data-elegir]');
      actual.focus({ preventScroll: true });
    });
  });

  // Con ?perfil= en el link, la landing se abre ya personalizada y directo en el hero.
  var inicial = new URLSearchParams(location.search).get('perfil');
  if (PERSONAS[inicial] || inicial === 'miembro') {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    elegir(inicial, false);
    // Las fuentes cambian el alto de la primera pantalla: se vuelve a ubicar el hero cuando cargan.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { irA($('#inicio'), false); });
  } else {
    verGeneral(null);
  }
})();
