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

    // Número que RECIBE las solicitudes de cita por WhatsApp.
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
    slotMinutes: 30,        // separación entre citas
    lastSlotBeforeClose: 30, // última cita X min antes de cerrar
    minNoticeMinutes: 90,   // antelación mínima para citas de hoy
    daysAhead: 35,          // cuántos días se pueden reservar

    // Días cerrados (festivos, vacaciones). Formato AAAA-MM-DD.
    closedDates: ['2026-12-25', '2027-01-01', '2027-01-06']
  };

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const hasGSAP = typeof window.gsap !== 'undefined';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = hasGSAP && !reduceMotion;

  /* ---------------------------------------------------------
     Utilidades de fecha (siempre en hora de Alicante)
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
    const date = new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
    return { date, minutes: (get('hour') % 24) * 60 + get('minute') };
  }

  const dateKey = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
  const rangesFor = (d) => (CONFIG.closedDates.includes(dateKey(d)) ? [] : CONFIG.hours[d.getUTCDay()] || []);

  const fmt = (opts) => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...opts });
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const weekdayShort = (d) => cap(fmt({ weekday: 'short' }).format(d).replace('.', ''));
  const monthShort = (d) => fmt({ month: 'short' }).format(d).replace('.', '');
  const longDate = (d) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(d);

  /* ---------------------------------------------------------
     Estado de apertura + horario de hoy
     --------------------------------------------------------- */
  function initOpenStatus() {
    const pill = $('[data-open-status]');
    const text = $('[data-open-text]');
    const { date, minutes } = nowInSpain();

    $$('[data-hours] tr').forEach((tr) => {
      tr.classList.toggle('is-today', Number(tr.dataset.day) === date.getUTCDay());
    });
    if (!pill || !text) return;

    const today = rangesFor(date).map(([a, b]) => [toMin(a), toMin(b)]);
    const current = today.find(([a, b]) => minutes >= a && minutes < b);
    if (current) {
      pill.classList.add('is-open');
      text.textContent = `Abierto ahora, hasta las ${fmtMin(current[1])}`;
      return;
    }
    const laterToday = today.find(([a]) => minutes < a);
    if (laterToday) {
      text.textContent = `Cerrado ahora, abrimos hoy a las ${fmtMin(laterToday[0])}`;
      return;
    }
    for (let i = 1; i <= 14; i++) {
      const d = addDays(date, i);
      const r = rangesFor(d);
      if (r.length) {
        const when = i === 1 ? 'mañana' : `el ${fmt({ weekday: 'long' }).format(d)}`;
        text.textContent = `Cerrado ahora, abrimos ${when} a las ${r[0][0]}`;
        return;
      }
    }
  }

  /* ---------------------------------------------------------
     Cabecera, menú móvil, barra móvil, sección activa
     --------------------------------------------------------- */
  function initHeader() {
    const header = $('[data-header]');
    const toggle = $('[data-nav-toggle]');
    const nav = $('#main-nav');
    const bar = $('[data-mobile-bar]');
    const hero = $('.hero');
    const booking = $('#cita');
    let bookingVisible = false;

    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
      if (bar && hero) {
        const pastHero = hero.getBoundingClientRect().bottom < 80;
        bar.classList.toggle('is-visible', pastHero && !bookingVisible);
      }
    };

    if (booking && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { bookingVisible = e.isIntersecting; onScroll(); }, { threshold: 0.15 }).observe(booking);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const closeNav = () => {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };
    toggle?.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (open && animate) {
        gsap.from($$('a', nav), { y: 12, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' });
      }
    });
    $$('a', nav).forEach((a) => a.addEventListener('click', closeNav));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });

    // Enlace activo según la sección visible
    const links = $$('.main-nav a[href^="#"]:not(.btn)');
    const sections = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      sections.forEach((s) => io.observe(s));
    }
  }

  /* ---------------------------------------------------------
     Microinteracciones de puntero
     --------------------------------------------------------- */
  function initPointerFx() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion) return;

    // Botones magnéticos
    $$('[data-magnetic]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 10;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 8;
        el.style.setProperty('--mx', `${x.toFixed(1)}px`);
        el.style.setProperty('--my', `${y.toFixed(1)}px`);
      });
      el.addEventListener('mouseleave', () => {
        el.style.setProperty('--mx', '0px');
        el.style.setProperty('--my', '0px');
      });
    });

    // Luz que sigue al cursor en los azulejos de servicios
    $$('[data-tile]').forEach((tile) => {
      tile.addEventListener('mousemove', (e) => {
        const r = tile.getBoundingClientRect();
        tile.style.setProperty('--px', `${e.clientX - r.left}px`);
        tile.style.setProperty('--py', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------------------------------------------------------
     Marquesina de opiniones (duplica el contenido para el bucle)
     --------------------------------------------------------- */
  function initMarquee() {
    const track = $('[data-marquee]');
    if (!track || reduceMotion) return;
    $$('.marquee-item', track).forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });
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
          gsap.to(body, { height: 0, opacity: 0, duration: 0.35, ease: 'power2.inOut', onComplete: () => { item.open = false; gsap.set(body, { clearProps: 'all' }); } });
        } else {
          item.open = true;
          gsap.fromTo(body, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.45, ease: 'power2.out', clearProps: 'height' });
        }
      });
    });
  }

  /* ---------------------------------------------------------
     Contador de valoración
     --------------------------------------------------------- */
  function countUp(el, delay = 0) {
    const target = parseFloat(el.dataset.countTo || '5');
    const obj = { v: 0 };
    el.textContent = '0,0';
    gsap.to(obj, {
      v: target, duration: 1.4, delay, ease: 'power3.out',
      onUpdate: () => { el.textContent = obj.v.toFixed(1).replace('.', ','); }
    });
  }

  /* ---------------------------------------------------------
     Animaciones GSAP
     --------------------------------------------------------- */
  function initAnimations() {
    if (!animate) return;
    gsap.registerPlugin(ScrollTrigger);

    /* --- Hero: se encienden las luces del escaparate --- */
    const img = $('.shop-glass img');
    const glow = $('.shop-glow');
    const reflection = $('.shop-reflection');
    const signText = $('.shop-sign-text');
    const sign = $('.shop-sign');
    const heroStars = $$('.hero-rating .star');

    gsap.set(img, { filter: 'brightness(0.16) saturate(0.15)' });
    gsap.set(glow, { opacity: 0 });
    gsap.set(signText, { opacity: 0.18, textShadow: '0 0 0 rgba(255,255,255,0)' });
    gsap.set(sign, { boxShadow: 'inset 0 0 0 3px rgba(255,255,255,0.2)' });
    const title = $('[data-split]');
    if (title) {
      const words = title.textContent.trim().split(/\s+/);
      title.setAttribute('aria-label', title.textContent.trim());
      title.innerHTML = words.map((w) => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(' ');
    }
    gsap.set('.hero-title .w > span', { yPercent: 110 });
    gsap.set('[data-hero-fade]', { opacity: 0, y: 18 });
    gsap.set('[data-open-status]', { opacity: 0, y: -8 });
    gsap.set('[data-shop-window]', { opacity: 0, y: 30, rotate: 1.5 });
    gsap.set(heroStars, { scale: 0 });

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.15 });
    tl.to('[data-shop-window]', { opacity: 1, y: 0, rotate: 0, duration: 1 })
      .to('[data-open-status]', { opacity: 1, y: 0, duration: 0.5 }, 0.1)
      .to('.hero-title .w > span', { yPercent: 0, duration: 0.9, stagger: 0.045, ease: 'power4.out' }, 0.2)
      // parpadeo del rótulo, como un tubo al encenderse
      .to(signText, { opacity: 1, duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, 0.75)
      .to(signText, { opacity: 1, textShadow: '0 0 18px rgba(255,255,255,0.45)', duration: 0.3 }, '>')
      .to(sign, { boxShadow: 'inset 0 0 0 3px rgba(255,255,255,0.9)', duration: 0.3 }, '<')
      // la exposición se ilumina
      .to(img, { filter: 'brightness(1) saturate(1.05)', duration: 1.6, ease: 'power2.out' }, '-=0.15')
      .to(glow, { opacity: 1, duration: 1.4, ease: 'power2.out' }, '<')
      .fromTo(reflection, { xPercent: -60 }, { xPercent: 160, duration: 1.6, ease: 'power2.inOut' }, '<0.2')
      .to('[data-hero-fade]', { opacity: 1, y: 0, duration: 0.7, stagger: 0.1 }, 0.85)
      .to(heroStars, { scale: 1, duration: 0.45, stagger: 0.07, ease: 'back.out(3)' }, 1.3)
      .add(() => countUp($('.hero-rating [data-count-to]')), 1.2);

    // brillo que respira suavemente
    gsap.to(glow, { opacity: 0.7, duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 3.2 });

    // leve paralaje del escaparate
    gsap.to('[data-shop-window]', {
      yPercent: -8, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });

    /* --- Apariciones al hacer scroll --- */
    gsap.set('[data-reveal]', { opacity: 0, y: 28 });
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out' })
    });

    /* --- Azulejos de servicios + iconos dibujándose --- */
    const tiles = $$('[data-tile]');
    gsap.set(tiles, { opacity: 0, y: 40, scale: 0.98 });
    $$('.tile-icon > *').forEach((shape) => {
      if (shape.getAttribute('stroke-dasharray') || typeof shape.getTotalLength !== 'function') return;
      const len = Math.ceil(shape.getTotalLength());
      gsap.set(shape, { strokeDasharray: len, strokeDashoffset: len });
    });
    ScrollTrigger.batch(tiles, {
      start: 'top 85%',
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, { opacity: 1, y: 0, scale: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out', clearProps: 'transform' });
        batch.forEach((tile, i) => {
          gsap.to($$('.tile-icon > *', tile).filter((s) => !s.getAttribute('stroke-dasharray')), {
            strokeDashoffset: 0, duration: 1.1, delay: 0.25 + i * 0.12, stagger: 0.12, ease: 'power2.inOut'
          });
        });
      }
    });

    /* --- Proceso: la línea se "enciende" paso a paso --- */
    const steps = $$('.step');
    const fill = $('[data-steps-fill]');
    const mm = gsap.matchMedia();
    const lightSteps = (p) => steps.forEach((s, i) => s.classList.toggle('is-lit', p >= i / (steps.length - 1) - 0.02));
    mm.add('(min-width: 861px)', () => {
      gsap.fromTo(fill, { scaleX: 0 }, {
        scaleX: 1, ease: 'none',
        scrollTrigger: { trigger: '[data-steps]', start: 'top 75%', end: 'bottom 55%', scrub: 0.6, onUpdate: (st) => lightSteps(st.progress) }
      });
    });
    mm.add('(max-width: 860px)', () => {
      gsap.fromTo(fill, { scaleY: 0, scaleX: 1 }, {
        scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: '[data-steps]', start: 'top 70%', end: 'bottom 60%', scrub: 0.6, onUpdate: (st) => lightSteps(st.progress) }
      });
    });
    gsap.from(steps, {
      opacity: 0, y: 24, duration: 0.7, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '[data-steps]', start: 'top 82%', once: true }
    });

    /* --- Opiniones: contador y estrellas --- */
    const score = $('.reviews-score [data-count-to]');
    const bigStars = $$('.reviews-score .star');
    gsap.set(bigStars, { scale: 0, rotate: -40 });
    ScrollTrigger.create({
      trigger: '.reviews-score', start: 'top 85%', once: true,
      onEnter: () => {
        countUp(score);
        gsap.to(bigStars, { scale: 1, rotate: 0, duration: 0.6, stagger: 0.09, ease: 'back.out(2.5)', delay: 0.2 });
      }
    });

    /* --- CTA final: la bombilla se enciende --- */
    gsap.fromTo('.final-bulb', { scale: 0.4, opacity: 0 }, {
      scale: 1, opacity: 1, duration: 1.4, ease: 'power2.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 75%', once: true },
      onComplete: () => gsap.to('.final-bulb', { scale: 1.08, opacity: 0.8, duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    });
  }

  /* ---------------------------------------------------------
     SISTEMA DE CITAS
     --------------------------------------------------------- */
  function initBooking() {
    const form = $('#booking-form');
    if (!form) return;
    const daysEl = $('[data-days]', form);
    const slotsWrap = $('[data-slots-wrap]', form);
    const slotsEl = $('[data-slots]', form);
    const prevBtn = $('[data-days-prev]', form);
    const nextBtn = $('[data-days-next]', form);
    const summary = $('[data-summary]', form);
    const addressField = $('[data-address-field]', form);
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

    function availableDays() {
      const { date: today } = nowInSpain();
      const days = [];
      for (let i = 0; i <= CONFIG.daysAhead; i++) {
        const d = addDays(today, i);
        if (slotsFor(d).length) days.push({ date: d, isToday: i === 0, isTomorrow: i === 1 });
      }
      return days;
    }

    const allDays = availableDays();
    const pageSize = () => (smallScreen.matches ? 4 : 5);

    function renderDays() {
      const size = pageSize();
      const maxPage = Math.max(0, Math.ceil(allDays.length / size) - 1);
      page = Math.min(page, maxPage);
      const selected = form.elements.date?.value;
      const slice = allDays.slice(page * size, page * size + size);

      daysEl.innerHTML = slice.map(({ date, isToday, isTomorrow }) => {
        const key = dateKey(date);
        const tag = isToday ? '<span class="day-today">Hoy</span>' : isTomorrow ? '<span class="day-today">Mañana</span>' : `<span class="day-mo">${monthShort(date)}</span>`;
        return `<label class="day">
          <input type="radio" name="date" value="${key}" ${key === selected ? 'checked' : ''} aria-label="${longDate(date)}">
          <span><span class="day-wd">${weekdayShort(date)}</span><span class="day-num">${date.getUTCDate()}</span>${tag}</span>
        </label>`;
      }).join('');

      prevBtn.disabled = page === 0;
      nextBtn.disabled = page >= maxPage;
    }

    function renderSlots(key) {
      const day = allDays.find((d) => dateKey(d.date) === key);
      if (!day) { slotsWrap.hidden = true; return; }
      const slots = slotsFor(day.date);
      const morning = slots.filter((m) => m < 14 * 60);
      const afternoon = slots.filter((m) => m >= 14 * 60);
      const group = (label, list) => list.length
        ? `<span class="slot-group">${label}</span>` + list.map((m) => `<label class="slot"><input type="radio" name="time" value="${fmtMin(m)}"><span>${fmtMin(m)}</span></label>`).join('')
        : '';
      slotsEl.innerHTML = group('Mañana', morning) + group('Tarde', afternoon) || '<p class="slots-empty">No quedan horas libres este día. Prueba con otro.</p>';
      slotsWrap.hidden = false;
      if (animate) gsap.from($$('.slot', slotsEl), { opacity: 0, y: 8, duration: 0.35, stagger: 0.02, ease: 'power2.out' });
    }

    function getData() {
      const f = form.elements;
      return {
        service: f.service.value,
        place: f.place.value,
        address: f.address.value.trim(),
        date: f.date?.value || '',
        time: f.time?.value || '',
        name: f.name.value.trim(),
        phone: f.phone.value.trim(),
        notes: f.notes.value.trim(),
        consent: f.consent.checked
      };
    }

    const placeLabel = (p) => (p === 'home' ? 'visita en mi casa' : 'en la exposición');
    const dateFromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

    function updateSummary() {
      const d = getData();
      if (!d.service && !d.date) {
        summary.textContent = 'Elige reforma, día y hora para ver el resumen de tu cita.';
        return;
      }
      const parts = [];
      parts.push(d.service ? `<strong>${d.service}</strong>` : 'Reforma sin elegir');
      parts.push(placeLabel(d.place));
      if (d.date) parts.push(`el <strong>${longDate(dateFromKey(d.date))}</strong>`);
      if (d.time) parts.push(`a las <strong>${d.time}</strong>`);
      summary.innerHTML = `Tu cita: ${parts.join(', ')}.`;
    }

    // Eventos
    prevBtn.addEventListener('click', () => { page--; renderDays(); });
    nextBtn.addEventListener('click', () => { page++; renderDays(); });
    smallScreen.addEventListener?.('change', renderDays);

    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'date') {
        renderSlots(t.value);
        if (animate) gsap.fromTo(t.nextElementSibling, { scale: 0.9 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' });
      }
      if (t.name === 'time' && animate) gsap.fromTo(t.nextElementSibling, { scale: 0.88 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      if (t.name === 'service' && animate) gsap.fromTo(t.nextElementSibling, { scale: 0.9 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      if (t.name === 'place') {
        const home = t.value === 'home';
        addressField.hidden = !home;
        if (home && animate) gsap.from(addressField, { opacity: 0, y: -6, duration: 0.35 });
      }
      clearError(t.name);
      updateSummary();
    });
    form.addEventListener('input', (e) => { if (['name', 'phone', 'address'].includes(e.target.name)) clearError(e.target.name); });

    // Botones "Pedir presupuesto de..." preseleccionan el servicio
    $$('[data-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const radio = form.querySelector(`input[name="service"][value="${link.dataset.service}"]`);
        if (!radio) return;
        radio.checked = true;
        clearError('service');
        updateSummary();
        if (animate) gsap.fromTo(radio.nextElementSibling, { scale: 0.85 }, { scale: 1, duration: 0.6, delay: 0.6, ease: 'elastic.out(1, 0.5)' });
      });
    });

    // Validación
    function setError(name, on) {
      const err = $(`[data-error-for="${name}"]`, form);
      if (!err) return;
      err.classList.toggle('is-visible', on);
      err.closest('.field')?.classList.toggle('has-error', on);
    }
    function clearError(name) { setError(name, false); }

    function validate(d) {
      const errors = {
        service: !d.service,
        address: d.place === 'home' && d.address.length < 4,
        date: !d.date,
        time: !!d.date && !d.time,
        name: d.name.length < 2,
        phone: !/^(\+?34)?[6789]\d{8}$/.test(d.phone.replace(/[\s.-]/g, '')),
        consent: !d.consent
      };
      Object.entries(errors).forEach(([k, v]) => setError(k, v));
      return Object.keys(errors).filter((k) => errors[k]);
    }

    function buildMessage(d) {
      const lines = [
        'Hola, quiero pedir cita con Baño y Luz.',
        '',
        `• Reforma: ${d.service}`,
        `• Cita: ${d.place === 'home' ? 'Visita en mi casa' : 'En la exposición'}`
      ];
      if (d.place === 'home') lines.push(`• Dirección: ${d.address}`);
      lines.push(
        `• Día: ${longDate(dateFromKey(d.date))}`,
        `• Hora: ${d.time}`,
        `• Nombre: ${d.name}`,
        `• Teléfono: ${d.phone}`
      );
      if (d.notes) lines.push(`• Mi idea: ${d.notes}`);
      lines.push('', '¿Me confirmáis la cita? Gracias.');
      return lines.join('\n');
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = getData();
      const invalid = validate(d);
      if (invalid.length) {
        const first = $(`[data-error-for="${invalid[0]}"]`, form);
        const focusTarget = first?.closest('.field')?.querySelector('input,textarea') || first?.closest('fieldset')?.querySelector('input');
        first?.closest('fieldset')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        setTimeout(() => focusTarget?.focus({ preventScroll: true }), 350);
        if (animate) gsap.fromTo(card, { x: 0 }, { x: 8, duration: 0.07, repeat: 5, yoyo: true, ease: 'none', clearProps: 'x' });
        return;
      }

      const msg = buildMessage(d);
      const waUrl = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
      lastBooking = d;

      // Copia opcional por email / CRM
      if (CONFIG.formEndpoint) {
        fetch(CONFIG.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ ...d, mensaje: msg })
        }).catch(() => {});
      }

      track('booking_submit', { service: d.service, place: d.place });
      const win = window.open(waUrl, '_blank');
      if (win) win.opener = null;
      showSuccess(d, waUrl, !win);
    });

    function showSuccess(d, waUrl, blocked) {
      $('[data-wa-link]').href = waUrl;
      $('[data-success-text]').innerHTML =
        `Hemos preparado tu solicitud para el <strong>${longDate(dateFromKey(d.date))} a las ${d.time}</strong>. ` +
        (blocked ? 'Pulsa «Abrir WhatsApp» para enviarla.' : 'Envía el mensaje en WhatsApp y te confirmaremos la cita personalmente.');
      form.hidden = true;
      success.hidden = false;
      success.focus({ preventScroll: true });
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

      if (animate) {
        const circle = $('.success-icon circle');
        const check = $('.success-icon path');
        [circle, check].forEach((s) => { const l = s.getTotalLength(); gsap.set(s, { strokeDasharray: l, strokeDashoffset: l }); });
        gsap.timeline()
          .from(success, { opacity: 0, y: 16, duration: 0.5, ease: 'power3.out' })
          .to(circle, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0.1)
          .to(check, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 0.55)
          .from('.success-actions .btn', { opacity: 0, y: 10, stagger: 0.08, duration: 0.4 }, 0.7);
      }
    }

    $('[data-booking-reset]')?.addEventListener('click', () => {
      form.reset();
      addressField.hidden = true;
      slotsWrap.hidden = true;
      page = 0;
      renderDays();
      updateSummary();
      success.hidden = true;
      form.hidden = false;
      if (animate) gsap.from(form, { opacity: 0, y: 12, duration: 0.4 });
    });

    // Archivo de calendario (.ics)
    $('[data-ics]')?.addEventListener('click', () => {
      if (!lastBooking) return;
      const d = lastBooking;
      const [y, m, day] = d.date.split('-');
      const startMin = toMin(d.time);
      const dur = d.place === 'home' ? 60 : 45;
      const t = (min) => `${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
      const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      const location = d.place === 'home' ? d.address : CONFIG.address;
      const esc = (s) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Baño y Luz//Citas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${Date.now()}@banoyluz`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Madrid:${y}${m}${day}T${t(startMin)}`,
        `DTEND;TZID=Europe/Madrid:${y}${m}${day}T${t(startMin + dur)}`,
        `SUMMARY:${esc(`Cita Baño y Luz: ${d.service}`)}`,
        `LOCATION:${esc(location)}`,
        `DESCRIPTION:${esc(`Pendiente de confirmación. Teléfono: ${CONFIG.phoneDisplay}`)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Cita con Baño y Luz', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'
      ].join('\r\n');
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'cita-bano-y-luz.ics' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });

    renderDays();
    updateSummary();
  }

  /* ---------------------------------------------------------
     Medición de conversiones (si hay Google Tag Manager / GA4)
     --------------------------------------------------------- */
  function track(event, params = {}) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...params });
  }
  function initTracking() {
    $$('[data-track]').forEach((el) => el.addEventListener('click', () => track(el.dataset.track.startsWith('call') ? 'phone_call_click' : 'cta_click', { location: el.dataset.track })));
  }

  /* ---------------------------------------------------------
     Arranque
     --------------------------------------------------------- */
  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  initOpenStatus();
  initHeader();
  initMarquee();
  initPointerFx();
  initFaq();
  initBooking();
  initTracking();
  initAnimations();
})();
