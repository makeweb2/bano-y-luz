/* =========================================================
   Baño y Luz · Interacción, citas y animaciones (GSAP)
   ========================================================= */
(() => {
  'use strict';

  /* ---------------------------------------------------------
     CONFIGURACIÓN: revisa estos datos antes de publicar
     --------------------------------------------------------- */
  const CONFIG = {
    phone: '+34965213731',
    phoneDisplay: '965 21 37 31',

    // Número que RECIBE las solicitudes por WhatsApp.
    // Formato internacional sin "+" ni espacios. Si el fijo no tiene
    // WhatsApp Business, pon aquí el móvil de la empresa (ej. '34600000000').
    whatsapp: '34965213731',

    // Opcional: endpoint para recibir además una copia por email
    // (Formspree, Getform, Make, n8n...). Déjalo vacío si no se usa.
    formEndpoint: '',

    address: 'Avinguda Benito Pérez Galdós, 38, 03004 Alicante',
    timeZone: 'Europe/Madrid',

    // Horario por día de la semana (0 = domingo ... 6 = sábado)
    hours: {
      0: [],
      1: [['10:00', '13:30'], ['17:00', '20:00']],
      2: [['10:00', '13:30'], ['17:00', '20:00']],
      3: [['10:00', '13:30'], ['17:00', '20:00']],
      4: [['10:00', '13:30'], ['17:00', '20:00']],
      5: [['10:00', '20:00']],
      6: []
    },
    slotMinutes: 30,
    lastSlotBeforeClose: 30,
    minNoticeMinutes: 90,
    daysAhead: 35,

    // Días cerrados (festivos, vacaciones). Formato AAAA-MM-DD.
    closedDates: ['2026-12-25', '2027-01-01', '2027-01-06']
  };

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = hasGSAP && !reduceMotion;
  const phoneOk = (v) => /^(\+?34)?[6789]\d{8}$/.test(v.replace(/[\s.-]/g, ''));
  const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------------------------------------------------------
     Fechas (siempre en hora de Alicante)
     --------------------------------------------------------- */
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const fmtMin = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const pad = (n) => String(n).padStart(2, '0');

  function nowInSpain() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: CONFIG.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    return { date: new Date(Date.UTC(get('year'), get('month') - 1, get('day'))), minutes: (get('hour') % 24) * 60 + get('minute') };
  }
  const dateKey = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
  const rangesFor = (d) => (CONFIG.closedDates.includes(dateKey(d)) ? [] : CONFIG.hours[d.getUTCDay()] || []);
  const fmt = (opts) => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...opts });
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const weekdayShort = (d) => cap(fmt({ weekday: 'short' }).format(d).replace('.', ''));
  const monthShort = (d) => fmt({ month: 'short' }).format(d).replace('.', '');
  const longDate = (d) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const dateFromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

  function track(event, params = {}) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...params });
  }

  function openWhatsApp(text) {
    const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
    const win = window.open(url, '_blank');
    if (win) win.opener = null;
    return { url, blocked: !win };
  }

  function sendCopy(payload) {
    if (!CONFIG.formEndpoint) return;
    fetch(CONFIG.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  /* ---------------------------------------------------------
     Estado de apertura + fila de hoy en el horario
     --------------------------------------------------------- */
  function initOpenStatus() {
    const { date, minutes } = nowInSpain();
    $$('[data-hours] tr').forEach((tr) => tr.classList.toggle('is-today', Number(tr.dataset.day) === date.getUTCDay()));

    const pill = $('[data-open-status]');
    const text = $('[data-open-text]');
    if (!pill || !text) return;
    const today = rangesFor(date).map(([a, b]) => [toMin(a), toMin(b)]);
    const current = today.find(([a, b]) => minutes >= a && minutes < b);
    if (current) {
      pill.classList.add('is-open');
      text.textContent = `Exposición abierta ahora, hasta las ${fmtMin(current[1])}`;
      return;
    }
    const later = today.find(([a]) => minutes < a);
    if (later) { text.textContent = `Exposición cerrada, abrimos hoy a las ${fmtMin(later[0])}`; return; }
    for (let i = 1; i <= 14; i++) {
      const d = addDays(date, i);
      const r = rangesFor(d);
      if (r.length) {
        const when = i === 1 ? 'mañana' : `el ${fmt({ weekday: 'long' }).format(d)}`;
        text.textContent = `Exposición cerrada, abrimos ${when} a las ${r[0][0]}`;
        return;
      }
    }
  }

  /* ---------------------------------------------------------
     Cabecera, menú, submenú de servicios, barra móvil
     --------------------------------------------------------- */
  function initHeader() {
    const header = $('[data-header]');
    const toggle = $('[data-nav-toggle]');
    const nav = $('#main-nav');
    const sub = $('[data-sub]');
    const subBtn = sub && $('.nav-sub-toggle', sub);
    const bar = $('[data-mobile-bar]');
    const hero = $('.hero');
    const booking = $('#cita');
    let bookingVisible = false;

    const setNavTop = () => {
      const r = header.getBoundingClientRect();
      document.documentElement.style.setProperty('--nav-top', `${Math.max(0, r.bottom)}px`);
    };

    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
      if (bar && hero) bar.classList.toggle('is-visible', hero.getBoundingClientRect().bottom < 60 && !bookingVisible);
    };
    if (booking && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { bookingVisible = e.isIntersecting; onScroll(); }, { threshold: 0.1 }).observe(booking);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const closeNav = () => {
      nav.classList.remove('is-open');
      toggle?.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };
    toggle?.addEventListener('click', () => {
      setNavTop();
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
      if (open && animate) gsap.from($$(':scope > *', nav), { y: 10, opacity: 0, duration: 0.35, stagger: 0.04, ease: 'power2.out' });
    });
    $$('a', nav).forEach((a) => a.addEventListener('click', closeNav));

    const setSub = (open) => {
      sub.classList.toggle('is-open', open);
      subBtn.setAttribute('aria-expanded', String(open));
    };
    subBtn?.addEventListener('click', (e) => { e.stopPropagation(); setSub(!sub.classList.contains('is-open')); });
    document.addEventListener('click', (e) => { if (sub && !sub.contains(e.target)) setSub(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (sub?.classList.contains('is-open')) { setSub(false); subBtn.focus(); }
      closeNav();
    });

    // Enlace activo según la sección visible (solo anclas de esta página)
    const links = $$('.main-nav a.nav-link').filter((a) => {
      const href = a.getAttribute('href');
      return href.startsWith('#') || (href.startsWith('./#') && !document.body.dataset.service);
    });
    const targetOf = (a) => $(a.getAttribute('href').replace('./', ''));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.toggle('is-active', targetOf(a) === entry.target));
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      links.map(targetOf).filter(Boolean).forEach((s) => io.observe(s));
    }
  }

  /* ---------------------------------------------------------
     FAQ con apertura animada
     --------------------------------------------------------- */
  function initFaq() {
    if (!animate) return;
    $$('.faq-item').forEach((item) => {
      const summary = $('summary', item);
      const body = $('.faq-body', item);
      summary.addEventListener('click', (e) => {
        e.preventDefault();
        if (item.open) {
          gsap.to(body, { height: 0, opacity: 0, duration: 0.3, ease: 'power2.inOut', onComplete: () => { item.open = false; gsap.set(body, { clearProps: 'all' }); } });
        } else {
          item.open = true;
          gsap.fromTo(body, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.4, ease: 'power2.out', clearProps: 'height' });
        }
      });
    });
  }

  /* ---------------------------------------------------------
     SISTEMA DE CITAS (paso 2)
     --------------------------------------------------------- */
  function initBooking() {
    const form = $('#booking-form');
    if (!form) return null;
    const daysEl = $('[data-days]', form);
    const slotsWrap = $('[data-slots-wrap]', form);
    const slotsEl = $('[data-slots]', form);
    const prevBtn = $('[data-days-prev]', form);
    const nextBtn = $('[data-days-next]', form);
    const summary = $('[data-summary]', form);
    const addressField = $('[data-address-field]', form);
    const hello = $('[data-booking-hello]', form);
    const success = $('[data-success]');
    const card = $('.booking-card');
    const smallScreen = window.matchMedia('(max-width: 600px)');
    let page = 0;
    let lastBooking = null;

    function slotsFor(d) {
      const { date: today, minutes: nowMin } = nowInSpain();
      const isToday = dateKey(d) === dateKey(today);
      const out = [];
      rangesFor(d).forEach(([a, b]) => {
        for (let m = toMin(a); m <= toMin(b) - CONFIG.lastSlotBeforeClose; m += CONFIG.slotMinutes) {
          if (isToday && m < nowMin + CONFIG.minNoticeMinutes) continue;
          out.push(m);
        }
      });
      return out;
    }
    const allDays = (() => {
      const { date: today } = nowInSpain();
      const days = [];
      for (let i = 0; i <= CONFIG.daysAhead; i++) {
        const d = addDays(today, i);
        if (slotsFor(d).length) days.push({ date: d, isToday: i === 0, isTomorrow: i === 1 });
      }
      return days;
    })();
    const pageSize = () => (smallScreen.matches ? 4 : 5);

    function renderDays() {
      const size = pageSize();
      const maxPage = Math.max(0, Math.ceil(allDays.length / size) - 1);
      page = Math.min(Math.max(page, 0), maxPage);
      const selected = form.elements.date?.value;
      daysEl.innerHTML = allDays.slice(page * size, page * size + size).map(({ date, isToday, isTomorrow }) => {
        const key = dateKey(date);
        const tag = isToday ? '<span class="day-today">Hoy</span>' : isTomorrow ? '<span class="day-today">Mañana</span>' : `<span class="day-mo">${monthShort(date)}</span>`;
        return `<label class="day"><input type="radio" name="date" value="${key}" ${key === selected ? 'checked' : ''} aria-label="${longDate(date)}"><span><span class="day-wd">${weekdayShort(date)}</span><span class="day-num">${date.getUTCDate()}</span>${tag}</span></label>`;
      }).join('');
      prevBtn.disabled = page === 0;
      nextBtn.disabled = page >= maxPage;
      if (animate) gsap.from($$('.day', daysEl), { opacity: 0, x: 10, duration: 0.3, stagger: 0.03, ease: 'power2.out' });
    }

    function renderSlots(key) {
      const day = allDays.find((d) => dateKey(d.date) === key);
      if (!day) { slotsWrap.hidden = true; return; }
      const slots = slotsFor(day.date);
      const group = (label, list) => (list.length
        ? `<span class="slot-group">${label}</span>` + list.map((m) => `<label class="slot"><input type="radio" name="time" value="${fmtMin(m)}"><span>${fmtMin(m)}</span></label>`).join('')
        : '');
      slotsEl.innerHTML = (group('Mañana', slots.filter((m) => m < 840)) + group('Tarde', slots.filter((m) => m >= 840)))
        || '<p class="slots-empty">No quedan horas libres este día. Prueba con otro.</p>';
      slotsWrap.hidden = false;
      if (animate) gsap.from($$('.slot', slotsEl), { opacity: 0, y: 8, duration: 0.3, stagger: 0.015, ease: 'power2.out' });
    }

    function getData() {
      const f = form.elements;
      return {
        service: f.service.value, place: f.place.value, address: f.address.value.trim(),
        date: f.date?.value || '', time: f.time?.value || '',
        name: f.name.value.trim(), phone: f.phone.value.trim(), notes: f.notes.value.trim(),
        consent: f.consent.checked
      };
    }

    function updateProgress(d = getData()) {
      $('[data-group="service"]', form).classList.toggle('is-complete', !!d.service);
      $('[data-group="when"]', form).classList.toggle('is-complete', !!(d.date && d.time && (d.place !== 'home' || d.address.length > 3)));
      $('[data-group="data"]', form).classList.toggle('is-complete', d.name.length > 1 && phoneOk(d.phone) && d.consent);
    }

    function updateSummary() {
      const d = getData();
      updateProgress(d);
      if (!d.service && !d.date) { summary.textContent = 'Elige reforma, día y hora para ver el resumen de tu cita.'; return; }
      const before = summary.innerHTML;
      const parts = [d.service ? `<strong>${escapeHtml(d.service)}</strong>` : 'reforma sin elegir', d.place === 'home' ? 'visita en tu casa' : 'en la exposición'];
      if (d.date) parts.push(`el <strong>${longDate(dateFromKey(d.date))}</strong>`);
      if (d.time) parts.push(`a las <strong>${d.time}</strong>`);
      summary.innerHTML = `Tu cita: ${parts.join(', ')}.`;
      if (summary.innerHTML !== before && !reduceMotion) {
        summary.classList.add('is-flash');
        requestAnimationFrame(() => requestAnimationFrame(() => summary.classList.remove('is-flash')));
      }
    }

    function setError(name, on) {
      const err = $(`[data-error-for="${name}"]`, form);
      if (!err) return;
      err.classList.toggle('is-visible', on);
      err.closest('.field')?.classList.toggle('has-error', on);
    }

    prevBtn.addEventListener('click', () => { page--; renderDays(); });
    nextBtn.addEventListener('click', () => { page++; renderDays(); });
    smallScreen.addEventListener?.('change', renderDays);

    const pop = (el) => animate && el && gsap.fromTo(el, { scale: 0.92 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'date') { renderSlots(t.value); pop(t.nextElementSibling); }
      if (t.name === 'time' || t.name === 'service') pop(t.nextElementSibling);
      if (t.name === 'place') {
        addressField.hidden = t.value !== 'home';
        if (!addressField.hidden && animate) gsap.from(addressField, { opacity: 0, y: -6, duration: 0.3 });
      }
      setError(t.name, false);
      updateSummary();
    });
    form.addEventListener('input', (e) => { setError(e.target.name, false); updateProgress(); });

    // Enlaces con data-service preseleccionan el tipo de reforma
    $$('a[data-service]').forEach((link) => link.addEventListener('click', () => api.prefill({ service: link.dataset.service }, false)));

    function buildMessage(d) {
      const lines = ['Hola, quiero pedir cita con Baño y Luz.', '', `• Reforma: ${d.service}`, `• Cita: ${d.place === 'home' ? 'Visita en mi casa' : 'En la exposición'}`];
      if (d.place === 'home') lines.push(`• Dirección: ${d.address}`);
      lines.push(`• Día: ${longDate(dateFromKey(d.date))}`, `• Hora: ${d.time}`, `• Nombre: ${d.name}`, `• Teléfono: ${d.phone}`);
      if (d.notes) lines.push(`• Mi idea: ${d.notes}`);
      lines.push('', '¿Me confirmáis la cita? Gracias.');
      return lines.join('\n');
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = getData();
      const errors = {
        service: !d.service,
        address: d.place === 'home' && d.address.length < 4,
        date: !d.date,
        time: !!d.date && !d.time,
        name: d.name.length < 2,
        phone: !phoneOk(d.phone),
        consent: !d.consent
      };
      Object.entries(errors).forEach(([k, v]) => setError(k, v));
      const firstBad = Object.keys(errors).find((k) => errors[k]);
      if (firstBad) {
        const err = $(`[data-error-for="${firstBad}"]`, form);
        const target = err?.closest('.field')?.querySelector('input,textarea') || err?.closest('fieldset')?.querySelector('input');
        err?.closest('fieldset')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        setTimeout(() => target?.focus({ preventScroll: true }), 350);
        if (animate) gsap.fromTo(card, { x: 0 }, { x: 6, duration: 0.07, repeat: 5, yoyo: true, ease: 'none', clearProps: 'x' });
        return;
      }
      const msg = buildMessage(d);
      lastBooking = d;
      sendCopy({ tipo: 'cita', ...d, mensaje: msg, pagina: location.pathname });
      track('booking_submit', { service: d.service, place: d.place });
      const { url, blocked } = openWhatsApp(msg);
      showSuccess(d, url, blocked);
    });

    function showSuccess(d, url, blocked) {
      $('[data-wa-link]').href = url;
      $('[data-success-text]').innerHTML =
        `Hemos preparado tu solicitud para el <strong>${longDate(dateFromKey(d.date))} a las ${d.time}</strong>. ` +
        (blocked ? 'Pulsa «Abrir WhatsApp» para enviarla.' : 'Envía el mensaje en WhatsApp y te confirmaremos la cita personalmente.');
      form.hidden = true;
      success.hidden = false;
      success.focus({ preventScroll: true });
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      if (!animate) return;
      const circle = $('.success-icon circle');
      const check = $('.success-icon path');
      [circle, check].forEach((s) => { const l = s.getTotalLength(); gsap.set(s, { strokeDasharray: l, strokeDashoffset: l }); });
      gsap.timeline()
        .from(success, { opacity: 0, y: 16, duration: 0.45, ease: 'power3.out' })
        .to(circle, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
        .to(check, { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out' }, 0.55)
        .from('.success-actions .btn', { opacity: 0, y: 10, stagger: 0.08, duration: 0.35 }, 0.7);
    }

    $('[data-booking-reset]')?.addEventListener('click', () => {
      form.reset();
      addressField.hidden = true;
      slotsWrap.hidden = true;
      hello.hidden = true;
      page = 0;
      renderDays();
      applyPageService();
      updateSummary();
      success.hidden = true;
      form.hidden = false;
      if (animate) gsap.from(form, { opacity: 0, y: 12, duration: 0.4 });
    });

    $('[data-ics]')?.addEventListener('click', () => {
      if (!lastBooking) return;
      const d = lastBooking;
      const [y, m, day] = d.date.split('-');
      const start = toMin(d.time);
      const dur = d.place === 'home' ? 60 : 45;
      const t = (min) => `${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
      const esc = (s) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Baño y Luz//Citas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${Date.now()}@banoyluz`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
        `DTSTART;TZID=Europe/Madrid:${y}${m}${day}T${t(start)}`,
        `DTEND;TZID=Europe/Madrid:${y}${m}${day}T${t(start + dur)}`,
        `SUMMARY:${esc(`Cita Baño y Luz: ${d.service}`)}`,
        `LOCATION:${esc(d.place === 'home' ? d.address : CONFIG.address)}`,
        `DESCRIPTION:${esc(`Pendiente de confirmación. Teléfono: ${CONFIG.phoneDisplay}`)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Cita con Baño y Luz', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'
      ].join('\r\n');
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'cita-bano-y-luz.ics' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });

    function applyPageService() {
      const svc = document.body.dataset.service;
      const radio = svc && form.querySelector(`input[name="service"][value="${svc}"]`);
      if (radio) radio.checked = true;
    }

    const api = {
      /** Rellena el formulario de cita con los datos del paso 1 y lleva al calendario. */
      prefill(data, goToCalendar = true) {
        if (data.service) {
          const radio = form.querySelector(`input[name="service"][value="${data.service}"]`);
          if (radio) { radio.checked = true; setError('service', false); }
        }
        if (data.name) form.elements.name.value = data.name;
        if (data.phone) form.elements.phone.value = data.phone;
        if (data.consent) form.elements.consent.checked = true;
        ['name', 'phone'].forEach((n) => form.elements[n].dispatchEvent(new Event('input', { bubbles: true })));
        if (data.name) {
          $('[data-booking-hello-text]', form).innerHTML =
            `<strong>Gracias, ${escapeHtml(data.name.split(' ')[0])}.</strong> Ya tenemos tus datos${data.service ? ` y el tipo de reforma (${escapeHtml(data.service.toLowerCase())})` : ''}. Solo falta elegir cuándo quieres la visita.`;
          hello.hidden = false;
        }
        updateSummary();
        if (!goToCalendar) return;
        success.hidden = true;
        form.hidden = false;
        const target = $('[data-group="when"]', form);
        (hello.hidden ? target : hello).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        setTimeout(() => $('input[name="place"]:checked', form)?.focus({ preventScroll: true }), reduceMotion ? 0 : 700);
        if (animate) {
          gsap.fromTo(hello, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.5 });
          gsap.fromTo(target, { boxShadow: '0 0 0 0 rgba(201,138,43,0)' }, { boxShadow: '0 0 0 10px rgba(201,138,43,.18)', duration: 0.5, delay: 0.7, yoyo: true, repeat: 1, clearProps: 'boxShadow' });
        }
      }
    };

    applyPageService();
    renderDays();
    updateSummary();
    return api;
  }

  /* ---------------------------------------------------------
     FORMULARIO RÁPIDO DEL HERO (paso 1) enlazado con la cita
     --------------------------------------------------------- */
  function initQuickForm(bookingApi) {
    const qf = $('[data-quick-form]');
    if (!qf) return;
    const done = $('[data-quick-done]', qf);

    const setError = (name, on) => {
      const err = $(`[data-error-for="${name}"]`, qf);
      if (!err) return;
      err.classList.toggle('is-visible', on);
      err.closest('.field')?.classList.toggle('has-error', on);
    };
    const read = () => ({
      service: qf.elements['q-service'].value,
      name: qf.elements['q-name'].value.trim(),
      phone: qf.elements['q-phone'].value.trim(),
      consent: qf.elements['q-consent'].checked
    });
    const validate = (d, needService) => {
      const errors = { 'q-service': needService && !d.service, 'q-name': d.name.length < 2, 'q-phone': !phoneOk(d.phone), 'q-consent': !d.consent };
      Object.entries(errors).forEach(([k, v]) => setError(k, v));
      const bad = Object.keys(errors).find((k) => errors[k]);
      if (bad) {
        const el = qf.elements[bad];
        (el instanceof RadioNodeList ? el[0] : el)?.focus();
        if (animate) gsap.fromTo(qf, { x: 0 }, { x: 6, duration: 0.07, repeat: 5, yoyo: true, ease: 'none', clearProps: 'x' });
        return false;
      }
      return true;
    };

    const bars = $$('.qf-progress-bars span', qf);
    const stepLabel = $('.qf-progress', qf).lastChild;
    const progress = () => {
      const d = read();
      const done = [!!d.service, d.name.length > 1, phoneOk(d.phone), d.consent].filter(Boolean).length;
      bars[0]?.style.setProperty('--p', Math.max(0.12, done / 4));
    };
    qf.addEventListener('input', progress);
    qf.addEventListener('change', progress);
    progress();

    qf.addEventListener('input', (e) => setError(e.target.name, false));
    qf.addEventListener('change', (e) => {
      setError(e.target.name, false);
      if (e.target.name === 'q-service' && animate) gsap.fromTo(e.target.nextElementSibling, { scale: 0.95 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
    });

    // Paso 1 → paso 2: pasa los datos a la cita y lleva al calendario
    qf.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = read();
      if (!validate(d, true)) return;
      track('quick_form_to_booking', { service: d.service });
      sendCopy({ tipo: 'consulta-paso-1', ...d, pagina: location.pathname });
      bars[1]?.style.setProperty('--p', 1);
      if (stepLabel) stepLabel.textContent = 'Paso 2 de 2';
      if (bookingApi) bookingApi.prefill(d);
      else location.href = './#cita';
    });

    // Alternativa: que les llamen
    $('[data-quick-call]', qf)?.addEventListener('click', () => {
      const d = read();
      if (!validate(d, false)) return;
      const msg = `Hola, soy ${d.name}. Me gustaría que me llamarais para informarme sobre ${d.service ? d.service.toLowerCase() : 'una reforma'}. Mi teléfono es ${d.phone}.`;
      sendCopy({ tipo: 'llamadme', ...d, mensaje: msg, pagina: location.pathname });
      track('quick_form_call_request', { service: d.service });
      const { url } = openWhatsApp(msg);
      done.innerHTML = `Solicitud preparada en WhatsApp: envíala y te llamaremos al ${escapeHtml(d.phone)}. ¿No se ha abierto? <a href="${url}" target="_blank" rel="noopener">Abrir WhatsApp</a>`;
      done.hidden = false;
      if (bookingApi) bookingApi.prefill(d, false);
      if (animate) gsap.from(done, { opacity: 0, y: -6, duration: 0.35 });
    });
  }

  /* ---------------------------------------------------------
     Animaciones GSAP
     --------------------------------------------------------- */
  function prepareDraw(svg) {
    const shapes = $$('path, rect, circle, ellipse', svg).filter((s) => !s.classList.contains('pl-old'));
    shapes.forEach((s) => {
      const len = Math.ceil(s.getTotalLength ? s.getTotalLength() : 0) || 200;
      gsap.set(s, { strokeDasharray: len, strokeDashoffset: len });
    });
    gsap.set($$('text, .pl-old', svg), { opacity: 0 });
    return shapes;
  }
  function drawPlan(svg, { duration = 1.6, delay = 0 } = {}) {
    const shapes = $$('path, rect, circle, ellipse', svg).filter((s) => !s.classList.contains('pl-old'));
    const tl = gsap.timeline({ delay });
    tl.to(shapes.filter((s) => s.classList.contains('pl-wall') || s.classList.contains('pl-part')), { strokeDashoffset: 0, duration: duration * 0.7, ease: 'power2.inOut', stagger: 0.08 })
      .to($$('.pl-old', svg), { opacity: 0.7, duration: 0.5 }, '-=0.3')
      .to(shapes.filter((s) => !s.classList.contains('pl-wall') && !s.classList.contains('pl-part')), { strokeDashoffset: 0, duration: duration * 0.6, ease: 'power1.inOut', stagger: 0.035 }, '-=0.4')
      .to($$('text', svg), { opacity: 1, duration: 0.4, stagger: 0.05 }, '-=0.3');
    return tl;
  }

  function countUp(el) {
    const target = parseFloat(el.dataset.countTo);
    const decimals = Number(el.dataset.decimals || 0);
    const obj = { v: 0 };
    const out = () => obj.v.toFixed(decimals).replace('.', ',');
    el.textContent = out();
    gsap.to(obj, { v: target, duration: 1.4, ease: 'power3.out', onUpdate: () => { el.textContent = out(); } });
  }

  /* Divide un texto en palabras para animarlas (mantiene el texto accesible) */
  function splitWords(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.classList.add('split');
    el.innerHTML = text.split(' ').map((w) => `<span class="w" aria-hidden="true"><span>${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ');
    return $$('.w > span', el);
  }

  /* Prepara un icono de línea para dibujarse */
  function prepareIcon(svg) {
    const shapes = $$('path, rect, circle, ellipse, line, polyline', svg);
    shapes.forEach((s) => {
      const len = Math.ceil(s.getTotalLength ? s.getTotalLength() : 40) || 40;
      gsap.set(s, { strokeDasharray: len, strokeDashoffset: len });
    });
    return shapes;
  }

  function microAnimations() {
    const once = (trigger, fn, start = 'top 88%') => ScrollTrigger.create({ trigger, start, once: true, onEnter: fn });

    // Iconos de línea que se dibujan al aparecer
    $$('.why-item > .i, .partida h3 .i, .booking-perks .i, .factors .i, .other-card > .i:first-child, .sub-menu .i').forEach((svg) => {
      if (svg.closest('.sub-menu')) return;
      const shapes = prepareIcon(svg);
      once(svg, () => gsap.to(shapes, { strokeDashoffset: 0, duration: 0.8, stagger: 0.1, delay: 0.25, ease: 'power2.out' }), 'top 92%');
    });

    // Estrellas y comillas de las reseñas
    $$('.review').forEach((card) => {
      const stars = $$('.star', card);
      const mark = $('.review-quote-mark', card);
      gsap.set(stars, { scale: 0 });
      if (mark) gsap.set(mark, { scale: 0.4, rotate: -20, opacity: 0 });
      once(card, () => {
        gsap.to(stars, { scale: 1, duration: 0.4, stagger: 0.06, delay: 0.3, ease: 'back.out(3)' });
        if (mark) gsap.to(mark, { scale: 1, rotate: 0, opacity: 1, duration: 0.6, delay: 0.5, ease: 'back.out(2)' });
      });
    });
    const scoreStars = $$('.score-box .star');
    if (scoreStars.length) {
      gsap.set(scoreStars, { scale: 0, rotate: -45 });
      once('.score-box', () => gsap.to(scoreStars, { scale: 1, rotate: 0, duration: 0.5, stagger: 0.08, delay: 0.2, ease: 'back.out(2.5)' }));
    }

    // Banda de datos: separadores que crecen
    $$('.trust-item').forEach((item, i) => {
      once(item, () => gsap.fromTo(item, { borderLeftColor: 'rgba(213,218,218,0)' }, { borderLeftColor: 'rgba(213,218,218,1)', duration: 0.8, delay: i * 0.1, clearProps: 'borderLeftColor' }), 'top 95%');
    });

    // Fila de hoy en el horario: se ilumina
    const today = $('.hours tr.is-today');
    if (today) once(today, () => gsap.fromTo(today, { backgroundColor: 'rgba(244,234,217,0)' }, { backgroundColor: 'rgba(244,234,217,1)', duration: 1, delay: 0.4, clearProps: 'backgroundColor' }));

    // Chincheta del mapa: cae y rebota
    const pin = $('.map-pin');
    if (pin) {
      gsap.set(pin, { y: -36, opacity: 0 });
      once(pin, () => gsap.to(pin, { y: 0, opacity: 1, duration: 0.9, ease: 'bounce.out', delay: 0.2 }));
    }

    // Planos de las tarjetas: el precio aparece cuando acaba el dibujo
    $$('.service-card').forEach((card) => {
      const foot = $('.service-foot', card);
      gsap.set(foot, { opacity: 0, y: 8 });
      once(card, () => gsap.to(foot, { opacity: 1, y: 0, duration: 0.5, delay: 1.1, ease: 'power2.out' }));
    });

    // CTA final: palabras que suben
    const finalTitle = $('.final-cta h2');
    if (finalTitle) {
      const words = splitWords(finalTitle);
      gsap.set(words, { yPercent: 110 });
      once(finalTitle, () => gsap.to(words, { yPercent: 0, duration: 0.8, stagger: 0.07, ease: 'power4.out', delay: 0.15 }), 'top 90%');
    }
  }

  function initAnimations() {
    if (!animate) return;
    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add('js-anim');

    // El rótulo del logo "se enciende" al cargar
    const logo = $('.site-header .brand-sign');
    if (logo) {
      gsap.fromTo(logo, { opacity: 0.35 }, { opacity: 1, duration: 0.06, repeat: 5, yoyo: true, ease: 'none', delay: 0.2, onComplete: () => gsap.set(logo, { clearProps: 'opacity' }) });
    }

    /* --- Hero: el plano se dibuja y entra el contenido --- */
    const heroPlan = $('.hero-plan');
    if (heroPlan) { prepareDraw(heroPlan); drawPlan(heroPlan, { duration: 2.4, delay: 0.1 }); }
    const heroTitle = $('.hero h1');
    const heroWords = heroTitle ? splitWords(heroTitle) : [];
    heroTitle?.removeAttribute('data-hero-item');
    gsap.set(heroWords, { yPercent: 110 });
    const heroChecks = $$('.hero-checks .i');
    const heroCheckShapes = heroChecks.flatMap((svg) => prepareIcon(svg));
    gsap.set('[data-hero-item]', { opacity: 0, y: 22 });
    gsap.set('[data-hero-card]', { opacity: 0, y: 30 });
    gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.1 })
      .to('[data-hero-item]', { opacity: 1, y: 0, duration: 0.8, stagger: 0.09 })
      .to('[data-hero-card]', { opacity: 1, y: 0, duration: 0.9 }, 0.25)
      .to(heroWords, { yPercent: 0, duration: 0.85, stagger: 0.05, ease: 'power4.out' }, 0.05)
      .from('.hero-checks li', { opacity: 0, x: -10, duration: 0.4, stagger: 0.07 }, 0.5)
      .to(heroCheckShapes, { strokeDashoffset: 0, duration: 0.45, stagger: 0.12, ease: 'power2.out' }, 0.7)
      .from('.hero .stars .star', { scale: 0, duration: 0.35, stagger: 0.05, ease: 'back.out(3)' }, 0.8);

    /* --- Planos de tarjetas y paneles: se dibujan al aparecer --- */
    $$('[data-plan]').forEach((svg) => {
      if (svg.classList.contains('hero-plan')) return;
      prepareDraw(svg);
      ScrollTrigger.create({ trigger: svg, start: 'top 85%', once: true, onEnter: () => drawPlan(svg, { duration: 1.6 }) });
    });

    /* --- Apariciones --- */
    gsap.set('[data-reveal]', { opacity: 0, y: 26 });
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%', once: true,
      onEnter: (batch) => {
        batch.forEach((el) => el.classList.add('is-in'));
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.75, stagger: 0.08, ease: 'power3.out', clearProps: 'transform' });
      }
    });

    microAnimations();

    /* --- Contadores --- */
    $$('[data-count-to]').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => countUp(el) }));

    /* --- Proceso: la línea avanza paso a paso --- */
    const steps = $$('.step');
    const fill = $('[data-steps-fill]');
    if (steps.length && fill) {
      const light = (p) => steps.forEach((s, i) => {
        const on = p >= i / (steps.length - 1) - 0.02;
        if (on && !s.classList.contains('is-lit')) gsap.fromTo($('.step-num', s), { scale: 0.8 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
        s.classList.toggle('is-lit', on);
      });
      const mm = gsap.matchMedia();
      mm.add('(min-width: 761px)', () => {
        gsap.fromTo(fill, { scaleX: 0, scaleY: 1 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '[data-steps]', start: 'top 75%', end: 'bottom 55%', scrub: 0.6, onUpdate: (st) => light(st.progress) } });
      });
      mm.add('(max-width: 760px)', () => {
        gsap.fromTo(fill, { scaleY: 0, scaleX: 1 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '[data-steps]', start: 'top 70%', end: 'bottom 60%', scrub: 0.6, onUpdate: (st) => light(st.progress) } });
      });
      gsap.from(steps, { opacity: 0, y: 22, duration: 0.6, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '[data-steps]', start: 'top 82%', once: true } });
    }

    /* --- Exposición: se encienden las luces del escaparate --- */
    const showroom = $('[data-showroom]');
    if (showroom) {
      const img = $('.shop-glass img', showroom);
      const glow = $('.shop-glow', showroom);
      const sign = $('.shop-sign-text', showroom);
      gsap.set(img, { filter: 'brightness(0.2) saturate(0.2)' });
      gsap.set(glow, { opacity: 0 });
      gsap.set(sign, { opacity: 0.2 });
      ScrollTrigger.create({
        trigger: showroom, start: 'top 70%', once: true,
        onEnter: () => gsap.timeline()
          .to(sign, { opacity: 1, duration: 0.05, repeat: 5, yoyo: true, ease: 'none' })
          .to(sign, { opacity: 1, duration: 0.2 })
          .to(img, { filter: 'brightness(1) saturate(1.05)', duration: 1.4, ease: 'power2.out' }, '-=0.1')
          .to(glow, { opacity: 1, duration: 1.2 }, '<')
      });
    }
  }

  /* ---------------------------------------------------------
     CONTENIDO EDITABLE (content.json, gestionado desde admin.html)
     --------------------------------------------------------- */
  const DAY_NAMES = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes', 6: 'Sábado', 0: 'Domingo' };
  const ORDER = [1, 2, 3, 4, 5, 6, 0];
  const rangesTxt = (r) => (r && r.length ? r.map(([a, b]) => `${a}–${b}`).join(' y ') : 'Cerrado');

  async function loadContent() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1500);
      const res = await fetch('content.json', { cache: 'no-cache', signal: ctrl.signal });
      clearTimeout(timer);
      return res.ok ? await res.json() : null;
    } catch (e) { return null; }
  }

  function hoursSummary(hours) {
    const groups = [];
    ORDER.forEach((d) => {
      const key = JSON.stringify(hours[d] || []);
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.days.push(d); else groups.push({ key, days: [d], r: hours[d] || [] });
    });
    return groups.map(({ days, r }) => {
      const a = DAY_NAMES[days[0]];
      const b = DAY_NAMES[days[days.length - 1]].toLowerCase();
      const name = days.length === 1 ? a : days.length === 2 ? `${a} y ${b}` : `${a} a ${b}`;
      return `${name}: ${r.length ? rangesTxt(r) : 'cerrado'}`;
    });
  }

  function applyContent(c) {
    if (!c) return;
    const get = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), c);
    const ct = c.contacto || {};

    if (ct.telefono) {
      const digits = ct.telefono.replace(/\D/g, '');
      CONFIG.phoneDisplay = ct.telefono;
      CONFIG.phone = digits.length === 9 ? `+34${digits}` : `+${digits}`;
      $$('[data-cms="telefono"]').forEach((el) => { el.textContent = ct.telefono; });
      $$('a[href^="tel:"]').forEach((a) => { a.href = `tel:${CONFIG.phone}`; });
    }
    if (ct.whatsapp) CONFIG.whatsapp = String(ct.whatsapp).replace(/\D/g, '');
    if (typeof ct.email_formulario === 'string') CONFIG.formEndpoint = ct.email_formulario.trim();
    if (ct.direccion) $$('[data-cms="direccion"]').forEach((el) => { el.textContent = ct.direccion; });
    if (ct.cp_ciudad) $$('[data-cms="cp_ciudad"]').forEach((el) => { el.textContent = ct.cp_ciudad; });
    if (ct.direccion || ct.cp_ciudad) {
      CONFIG.address = [ct.direccion, ct.cp_ciudad].filter(Boolean).join(', ');
      $$('a[href*="google.com/maps/dir"]').forEach((a) => { a.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CONFIG.address)}`; });
    }

    if (c.horario) {
      ORDER.forEach((d) => { CONFIG.hours[d] = Array.isArray(c.horario[d]) ? c.horario[d] : []; });
      $$('[data-hours] tr').forEach((tr) => { $('td', tr).textContent = rangesTxt(CONFIG.hours[tr.dataset.day]); });
      $$('[data-cms-hours]').forEach((el) => {
        el.textContent = '';
        hoursSummary(CONFIG.hours).forEach((line, i) => { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(line)); });
      });
    }
    if (Array.isArray(c.festivos)) CONFIG.closedDates = c.festivos;

    const notice = $('[data-notice]');
    if (notice && c.aviso) {
      const on = !!(c.aviso.activo && c.aviso.texto);
      notice.hidden = !on;
      if (on) $('[data-notice-text]', notice).textContent = c.aviso.texto;
    }

    if (c.valoracion) {
      const nota = String(c.valoracion.nota || '').trim();
      if (nota) $$('[data-cms="nota"]').forEach((el) => { el.textContent = nota; if (el.dataset.countTo) el.dataset.countTo = parseFloat(nota.replace(',', '.')) || 0; });
      if (c.valoracion.resenas) $$('[data-cms="resenas"]').forEach((el) => { el.textContent = c.valoracion.resenas; if (el.dataset.countTo) el.dataset.countTo = c.valoracion.resenas; });
    }

    // Textos con ruta (portada.titulo, servicios.bano.precio, ...)
    $$('[data-cms*="."]').forEach((el) => {
      const v = get(el.dataset.cms);
      if (typeof v === 'string' && v.trim()) el.textContent = v;
    });
    $$('[data-cms-list]').forEach((ul) => {
      const items = (get(ul.dataset.cmsList) || []).filter((t) => t && t.trim());
      const tpl = $('li', ul);
      if (!items.length || !tpl) return;
      ul.innerHTML = '';
      items.forEach((t) => { const li = tpl.cloneNode(true); $('span', li).textContent = t; ul.appendChild(li); });
    });

    const grid = $('[data-cms-reviews]');
    if (grid && Array.isArray(c.resenas) && c.resenas.length) {
      const tpl = $('.review', grid);
      grid.innerHTML = '';
      c.resenas.forEach((r) => {
        const card = tpl.cloneNode(true);
        $('p', card).textContent = `“${r.texto}”`;
        $('footer strong', card).textContent = r.nombre;
        $('footer small', card).textContent = r.tipo || '';
        const parts = (r.nombre || '').replace(/\./g, '').split(/\s+/).filter(Boolean);
        $('.avatar', card).textContent = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
        grid.appendChild(card);
      });
    }
  }

  /* Mapa: se carga solo cuando el visitante lo pide (ahorra ~1 MB) */
  function initMap() {
    $$('[data-map-load]').forEach((btn) => btn.addEventListener('click', () => {
      const frame = btn.closest('[data-map]');
      const iframe = document.createElement('iframe');
      iframe.title = 'Mapa de la exposición de Baño y Luz';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.src = `https://www.google.com/maps?q=${encodeURIComponent(CONFIG.address)}&z=16&output=embed`;
      iframe.addEventListener('load', () => iframe.classList.add('is-loaded'));
      frame.appendChild(iframe);
      $('.map-facade', frame).hidden = true;
    }));
  }

  /* ---------------------------------------------------------
     Arranque
     --------------------------------------------------------- */
  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
  $$('[data-track]').forEach((el) => el.addEventListener('click', () => track(el.dataset.track.startsWith('call') ? 'phone_call_click' : 'cta_click', { location: el.dataset.track })));

  initHeader();
  initFaq();
  initMap();

  // Check verde en los campos bien rellenados
  const validators = { 'q-name': (v) => v.trim().length > 1, name: (v) => v.trim().length > 1, 'q-phone': phoneOk, phone: phoneOk, address: (v) => v.trim().length > 3 };
  Object.entries(validators).forEach(([n, ok]) => $$(`input[name="${n}"]`).forEach((input) => {
    const field = input.closest('.field');
    if (!field) return;
    field.dataset.check = '';
    const update = () => field.classList.toggle('is-valid', ok(input.value));
    input.addEventListener('input', update);
    update();
  }));
  loadContent().then((content) => {
    applyContent(content);
    initOpenStatus();
    const bookingApi = initBooking();
    initQuickForm(bookingApi);
    initAnimations();
  });
})();
