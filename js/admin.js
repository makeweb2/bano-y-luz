/* =========================================================
   Baño y Luz · Panel de administración
   Edita content.json y lo publica en GitHub (GitHub Pages).
   ========================================================= */
(() => {
  'use strict';

  const REPO_DEFAULT = 'makeweb2/bano-y-luz';
  const FILE = 'content.json';
  const BRANCH = 'main';
  const STORE = 'byl-admin';
  const MAX_REVIEWS = 9;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICON = {
    contacto: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>',
    horario: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    aviso: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    portada: '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5"/>',
    servicios: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    resenas: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    bano: '<path d="M5 21V8a4 4 0 0 1 8 0v1"/><path d="M10 9h7l-1 2.5h-5z"/><path d="M12 14v1M14.5 14v1M17 14v1M13 18v1M16 18v1"/>',
    cocina: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18"/><circle cx="8" cy="14.5" r="2.5"/><circle cx="16" cy="14.5" r="2.5"/>',
    integral: '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
    plato: '<rect x="3" y="15" width="18" height="4.5" rx="1"/><circle cx="12" cy="17.25" r=".9"/><path d="M8 4v2M8 9v2M12 4v2M12 9v2M16 4v2M16 9v2"/>'
  };
  const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  const TABS = [
    ['contacto', 'Contacto'], ['horario', 'Horario'], ['aviso', 'Aviso'],
    ['portada', 'Portada'], ['servicios', 'Servicios'], ['resenas', 'Reseñas']
  ];
  const TAB_OF = { contacto: 'contacto', horario: 'horario', festivos: 'horario', aviso: 'aviso', portada: 'portada', valoracion: 'portada', servicios: 'servicios', resenas: 'resenas' };
  const SERVICES = [
    { key: 'bano', name: 'Reforma de baño', file: 'reformas-banos-alicante.html' },
    { key: 'cocina', name: 'Reforma de cocina', file: 'reformas-cocinas-alicante.html' },
    { key: 'integral', name: 'Reforma integral', file: 'reformas-integrales-alicante.html' },
    { key: 'plato', name: 'Cambio de bañera por plato de ducha', file: 'cambio-banera-plato-ducha-alicante.html' }
  ];
  const DAYS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']];

  const state = { content: null, original: '', sha: null, token: '', repo: REPO_DEFAULT, mode: 'github', tab: 'contacto' };

  /* ---------- utilidades ---------- */
  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    keys.slice(0, -1).forEach((k, i) => {
      if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      o = o[k];
    });
    o[keys[keys.length - 1]] = value;
  }
  const b64enc = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const b64dec = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(STORE) || sessionStorage.getItem(STORE) || 'null'); } catch (e) { return null; } },
    set(v, remember) { try { (remember ? localStorage : sessionStorage).setItem(STORE, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
    clear() { try { localStorage.removeItem(STORE); sessionStorage.removeItem(STORE); } catch (e) { /* nada */ } }
  };

  let toastTimer;
  function toast(html, type = 'ok', ms = 6000) {
    const t = $('[data-toast]');
    t.innerHTML = html;
    t.classList.toggle('is-error', type === 'error');
    t.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-shown'), ms);
  }

  /* ---------- GitHub ---------- */
  async function gh(method, body, file = FILE) {
    const url = `https://api.github.com/repos/${state.repo}/contents/${file}${method === 'GET' ? `?ref=${BRANCH}&t=${Date.now()}` : ''}`;
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${state.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) { const err = new Error(`GitHub ${res.status}`); err.status = res.status; throw err; }
    return res.json();
  }
  async function loadFromGitHub() {
    const data = await gh('GET');
    state.sha = data.sha;
    return JSON.parse(b64dec(data.content));
  }
  const ghMessage = (e) => ({
    401: 'La clave no es válida o ha caducado. Genera una nueva en GitHub.',
    403: 'La clave no tiene permiso de escritura en este repositorio (Contents: Read and write).',
    404: 'No se encuentra el repositorio, o la clave no tiene acceso a él.',
    409: 'La web se ha modificado desde otro sitio mientras editabas. Recarga el panel para ver la última versión.',
    422: 'GitHub ha rechazado el cambio. Recarga el panel y vuelve a intentarlo.'
  }[e.status] || 'No se ha podido conectar con GitHub. Revisa tu conexión a internet.');

  function normalize(c) {
    c = c || {};
    c.contacto = { telefono: '', whatsapp: '', direccion: '', cp_ciudad: '', email_formulario: '', ...(c.contacto || {}) };
    c.horario = c.horario || {};
    DAYS.forEach(([d]) => { if (!Array.isArray(c.horario[d])) c.horario[d] = []; });
    c.festivos = Array.isArray(c.festivos) ? c.festivos : [];
    c.aviso = { activo: false, texto: '', ...(c.aviso || {}) };
    c.valoracion = { nota: '5,0', resenas: 0, ...(c.valoracion || {}) };
    c.portada = { titulo: '', subtitulo: '', puntos: [], ...(c.portada || {}) };
    while (c.portada.puntos.length < 3) c.portada.puntos.push('');
    c.servicios = c.servicios || {};
    SERVICES.forEach((s) => { c.servicios[s.key] = { precio: 'Por determinar', descripcion: '', ...(c.servicios[s.key] || {}) }; });
    c.resenas = Array.isArray(c.resenas) ? c.resenas : [];
    return c;
  }

  /* ---------- acceso ---------- */
  const loginEl = $('[data-login]');
  const loginForm = $('[data-login-form]');
  const loginError = $('[data-login-error]');

  // La clave de GitHub se guarda cifrada con la contraseña en acceso.json
  const ACCESS_FILE = 'acceso.json';
  const ITER = 600000;
  let access = null;
  let setupMode = false;
  const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(pass, salt, iter) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function saveAccess(pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt, ITER), new TextEncoder().encode(state.token));
    const next = { iter: ITER, salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
    let sha;
    try { sha = (await gh('GET', null, ACCESS_FILE)).sha; } catch (e) { if (e.status !== 404) throw e; }
    await gh('PUT', { message: 'Configurar acceso al panel', content: b64enc(JSON.stringify(next)), branch: BRANCH, ...(sha ? { sha } : {}) }, ACCESS_FILE);
    access = next;
  }
  async function decryptToken(pass) {
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(access.iv) }, await deriveKey(pass, fromB64(access.salt), access.iter), fromB64(access.data));
    return new TextDecoder().decode(data);
  }
  function setMode(setup) {
    setupMode = setup;
    $$('[data-setup]').forEach((el) => { el.hidden = !setup; });
    $('[data-reconfig]').hidden = setup;
    $('[data-pass-label]').textContent = setup ? 'Contraseña que quieres usar' : 'Contraseña';
  }
  $('[data-reconfig]').addEventListener('click', () => { setMode(true); loginForm.token.focus(); });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = loginForm.password.value;
    const repo = loginForm.repo.value.trim() || REPO_DEFAULT;
    let token = loginForm.token.value.trim();
    if (setupMode && !token) { loginError.textContent = 'Pega tu clave de acceso de GitHub.'; return; }
    if (!pass) { loginError.textContent = 'Escribe la contraseña.'; return; }
    const btn = $('button[type="submit"]', loginForm);
    btn.disabled = true; btn.textContent = 'Conectando…';
    loginError.textContent = '';
    try {
      if (!setupMode) {
        try { token = await decryptToken(pass); } catch (err) { loginError.textContent = 'Contraseña incorrecta.'; return; }
      }
      Object.assign(state, { token, repo, mode: 'github' });
      const content = await loadFromGitHub();
      const first = setupMode;
      if (first) await saveAccess(pass);
      store.set({ token, repo }, loginForm.remember.checked);
      loginForm.token.value = loginForm.password.value = '';
      setMode(false);
      startApp(content);
      if (first) toast('Contraseña configurada. En 1–2 minutos podrás entrar con ella desde cualquier dispositivo.', 'ok', 10000);
    } catch (err) {
      loginError.textContent = ghMessage(err);
    } finally {
      btn.disabled = false; btn.textContent = 'Entrar al panel';
    }
  });

  $('[data-logout]').addEventListener('click', () => {
    if (isDirty() && !confirmLeave()) return;
    store.clear();
    state.original = JSON.stringify(state.content);
    location.reload();
  });
  const confirmLeave = () => window.confirm('Tienes cambios sin guardar. ¿Salir igualmente?');

  /* ---------- aplicación ---------- */
  const app = $('[data-app]');
  const tabsEl = $('[data-tabs]');
  const panelsEl = $('[data-panels]');
  const savebar = $('[data-savebar]');
  const statusEl = $('[data-status]');
  const saveBtn = $('[data-save]');

  function startApp(content) {
    state.content = normalize(content);
    state.original = JSON.stringify(state.content);
    loginEl.hidden = true;
    app.hidden = false;
    savebar.hidden = false;
    $('[data-logout]').hidden = state.mode !== 'github';
    saveBtn.hidden = state.mode !== 'github';
    renderTabs();
    renderPanels();
    selectTab(state.tab);
    updateStatus();
  }

  function renderTabs() {
    tabsEl.innerHTML = TABS.map(([k, label]) =>
      `<button type="button" role="tab" id="tab-${k}" aria-controls="panel-${k}" data-tab="${k}">${icon(k)}<span>${label}</span><span class="adm-dot" aria-hidden="true"></span></button>`).join('');
  }
  function selectTab(k) {
    state.tab = k;
    $$('[data-tab]', tabsEl).forEach((b) => { const on = b.dataset.tab === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $$('.adm-panel', panelsEl).forEach((p) => { p.hidden = p.dataset.panel !== k; });
  }
  tabsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) selectTab(b.dataset.tab); });
  tabsEl.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const keys = TABS.map(([k]) => k);
    const i = keys.indexOf(state.tab) + (['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1);
    const next = keys[(i + keys.length) % keys.length];
    selectTab(next);
    $(`[data-tab="${next}"]`, tabsEl).focus();
  });

  /* --- constructores de campos --- */
  function field(path, label, { hint = '', textarea = false, type = 'text', placeholder = '', max = '' } = {}) {
    const id = `f-${path.replace(/\./g, '-')}`;
    const attrs = `id="${id}" data-path="${path}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} ${max ? `maxlength="${max}"` : ''}`;
    return `<div class="field"><label for="${id}">${label}</label>${textarea ? `<textarea ${attrs} rows="3"></textarea>` : `<input type="${type}" ${attrs}>`}${hint ? `<span class="adm-hint">${hint}</span>` : ''}</div>`;
  }
  const panel = (k, title, lead, body) => `<section class="adm-panel" data-panel="${k}" id="panel-${k}" role="tabpanel" aria-labelledby="tab-${k}" hidden><h2>${title}</h2><p class="adm-muted">${lead}</p>${body}</section>`;

  function renderPanels() {
    const c = state.content;
    panelsEl.innerHTML = [
      panel('contacto', 'Contacto', 'Datos que aparecen en toda la web y número al que llegan las solicitudes de cita.', `
        <div class="adm-grid">
          ${field('contacto.telefono', 'Teléfono', { hint: 'Tal como quieres que se vea. Ej.: 965 21 37 31' })}
          ${field('contacto.whatsapp', 'WhatsApp que recibe las citas', { hint: 'Con prefijo 34 y sin espacios. Ej.: 34600123456', type: 'tel' })}
          ${field('contacto.direccion', 'Dirección')}
          ${field('contacto.cp_ciudad', 'Código postal y ciudad')}
        </div>
        ${field('contacto.email_formulario', 'Copia por email (opcional)', { hint: 'Dirección de un servicio como Formspree para recibir también cada solicitud por email. Déjalo vacío si no lo usas.', placeholder: 'https://formspree.io/f/…' })}`),

      panel('horario', 'Horario', 'Se muestra en la web y decide qué horas se pueden reservar para una cita.', `
        <div class="adm-days">${DAYS.map(([d, name]) => `
          <div class="adm-day" data-day="${d}">
            <span class="adm-day-name">${name}</span>
            <label class="adm-switch"><input type="checkbox" data-open><span class="adm-switch-track"></span><span data-open-label>Abierto</span></label>
            <div class="adm-range-wrap"><span class="adm-range-label">Mañana u horario continuo</span><div class="adm-range"><input type="time" step="1800" data-r="0" data-k="0" aria-label="${name}, apertura"><span>a</span><input type="time" step="1800" data-r="0" data-k="1" aria-label="${name}, cierre"></div></div>
            <div class="adm-range-wrap"><span class="adm-range-label">Tarde (opcional)</span><div class="adm-range"><input type="time" step="1800" data-r="1" data-k="0" aria-label="${name}, apertura de tarde"><span>a</span><input type="time" step="1800" data-r="1" data-k="1" aria-label="${name}, cierre de tarde"></div></div>
          </div>`).join('')}
        </div>
        <h3 class="adm-section-title">Festivos y días cerrados</h3>
        <p class="adm-muted">Estos días no se podrán pedir citas desde la web.</p>
        <div class="adm-chips" data-holidays></div>
        <div class="adm-inline">
          <div class="field"><label for="f-holiday">Añadir día</label><input type="date" id="f-holiday" data-holiday-input></div>
          <button class="btn btn-outline" type="button" data-holiday-add>Añadir día cerrado</button>
        </div>`),

      panel('aviso', 'Aviso', 'Una franja destacada en la parte superior de todas las páginas. Útil para vacaciones, cambios de horario o promociones.', `
        <label class="adm-switch"><input type="checkbox" data-path="aviso.activo"><span class="adm-switch-track"></span>Mostrar el aviso en la web</label>
        <div style="margin-top:18px">${field('aviso.texto', 'Texto del aviso', { textarea: true, max: 160, placeholder: 'Ej.: Cerrado por vacaciones del 10 al 24 de agosto. Puedes pedir cita para septiembre.' })}</div>
        <span class="adm-preview-label">Vista previa</span>
        <div class="adm-preview"><div class="notice"><div class="container"><span data-notice-preview></span></div></div></div>`),

      panel('portada', 'Portada', 'Textos principales de la página de inicio.', `
        ${field('portada.titulo', 'Titular', { max: 90 })}
        ${field('portada.subtitulo', 'Texto bajo el titular', { textarea: true, max: 220 })}
        ${field('portada.puntos.0', 'Punto destacado 1', { max: 70 })}
        ${field('portada.puntos.1', 'Punto destacado 2', { max: 70 })}
        ${field('portada.puntos.2', 'Punto destacado 3', { max: 70 })}
        <h3 class="adm-section-title">Valoración en Google</h3>
        <div class="adm-grid">
          ${field('valoracion.nota', 'Nota media', { hint: 'Ej.: 5,0', max: 4 })}
          ${field('valoracion.resenas', 'Número de reseñas', { type: 'number' })}
        </div>`),

      panel('servicios', 'Servicios', 'Precio y descripción de cada servicio. El precio aparece en la portada y en la página de cada servicio.', SERVICES.map((s) => `
        <div class="adm-service">
          <h3>${icon(s.key)}${s.name}<a href="${s.file}" target="_blank" rel="noopener">Ver página</a></h3>
          ${field(`servicios.${s.key}.precio`, 'Precio', { hint: 'Ej.: Por determinar, Desde 3.500 €…', max: 40 })}
          ${field(`servicios.${s.key}.descripcion`, 'Descripción en la portada', { textarea: true, max: 220 })}
        </div>`).join('')),

      panel('resenas', 'Reseñas', 'Opiniones que aparecen en la portada. Usa reseñas reales de clientes, por ejemplo copiadas de Google.', `
        <div class="adm-reviews" data-reviews></div>
        <button class="btn btn-outline adm-add" type="button" data-review-add>Añadir reseña</button>`)
    ].join('');

    fillValues();
    renderHours();
    renderHolidays();
    renderReviews();
    updatePreview();
  }

  function fillValues(scope = panelsEl) {
    $$('[data-path]', scope).forEach((el) => {
      const v = getPath(state.content, el.dataset.path);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
    });
  }

  /* --- horario --- */
  function renderHours() {
    $$('.adm-day', panelsEl).forEach((row) => {
      const ranges = state.content.horario[row.dataset.day] || [];
      const open = ranges.length > 0;
      $('[data-open]', row).checked = open;
      $('[data-open-label]', row).textContent = open ? 'Abierto' : 'Cerrado';
      row.classList.toggle('is-closed', !open);
      $$('input[type="time"]', row).forEach((inp) => { inp.value = (ranges[inp.dataset.r] || [])[inp.dataset.k] || ''; });
    });
  }
  function readDay(row) {
    const d = row.dataset.day;
    if (!$('[data-open]', row).checked) { state.content.horario[d] = []; return; }
    const ranges = [0, 1].map((r) => [$(`[data-r="${r}"][data-k="0"]`, row).value, $(`[data-r="${r}"][data-k="1"]`, row).value]);
    let valid = true;
    ranges.forEach(([a, b], r) => {
      const bad = (a && b && a >= b) || (!!a !== !!b);
      $$(`[data-r="${r}"]`, row).forEach((inp) => { inp.style.borderColor = bad ? 'var(--error)' : ''; });
      if (bad) valid = false;
    });
    if (valid) state.content.horario[d] = ranges.filter(([a, b]) => a && b);
  }

  /* --- festivos --- */
  const fmtDate = (iso) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  function renderHolidays() {
    const box = $('[data-holidays]', panelsEl);
    const list = [...state.content.festivos].sort();
    box.innerHTML = list.length
      ? list.map((d) => `<span class="adm-chip">${fmtDate(d)}<button type="button" data-holiday-del="${d}" aria-label="Quitar ${fmtDate(d)}">${icon('x')}</button></span>`).join('')
      : '<span class="adm-empty">No hay días cerrados añadidos.</span>';
  }

  /* --- reseñas --- */
  function renderReviews() {
    const box = $('[data-reviews]', panelsEl);
    const list = state.content.resenas;
    box.innerHTML = list.length ? list.map((r, i) => `
      <div class="adm-review" data-index="${i}">
        <div class="adm-review-head">
          <strong>Reseña ${i + 1}</strong>
          <button class="adm-icon-btn" type="button" data-review-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${icon('up')}</button>
          <button class="adm-icon-btn" type="button" data-review-move="1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Bajar">${icon('down')}</button>
          <button class="adm-icon-btn is-danger" type="button" data-review-del aria-label="Eliminar reseña">${icon('trash')}</button>
        </div>
        <div class="adm-grid">
          ${field(`resenas.${i}.nombre`, 'Nombre', { hint: 'Nombre e inicial del apellido. Ej.: Javier M.', max: 40 })}
          ${field(`resenas.${i}.tipo`, 'Tipo de trabajo', { hint: 'Ej.: Reforma de baño', max: 40 })}
        </div>
        ${field(`resenas.${i}.texto`, 'Texto de la reseña', { textarea: true, max: 400 })}
      </div>`).join('') : '<p class="adm-empty">No hay reseñas. Añade al menos tres para la portada.</p>';
    fillValues(box);
    $('[data-review-add]', panelsEl).disabled = list.length >= MAX_REVIEWS;
  }

  function updatePreview() {
    const p = $('[data-notice-preview]', panelsEl);
    if (p) p.textContent = state.content.aviso.texto || 'Escribe el texto del aviso para verlo aquí.';
  }

  /* --- eventos del editor --- */
  panelsEl.addEventListener('input', onEdit);
  panelsEl.addEventListener('change', onEdit);
  function onEdit(e) {
    const el = e.target;
    if (el.dataset.path) {
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'number') v = v === '' ? '' : Number(v);
      setPath(state.content, el.dataset.path, v);
      if (el.dataset.path.startsWith('aviso')) updatePreview();
    }
    const day = el.closest('.adm-day');
    if (day) {
      if (el.matches('[data-open]') && e.type === 'change') {
        if (el.checked && !$('[data-r="0"][data-k="0"]', day).value) {
          $('[data-r="0"][data-k="0"]', day).value = '10:00';
          $('[data-r="0"][data-k="1"]', day).value = '14:00';
        }
        $('[data-open-label]', day).textContent = el.checked ? 'Abierto' : 'Cerrado';
        day.classList.toggle('is-closed', !el.checked);
      }
      readDay(day);
    }
    updateStatus();
  }

  panelsEl.addEventListener('click', (e) => {
    const add = e.target.closest('[data-holiday-add]');
    if (add) {
      const input = $('[data-holiday-input]', panelsEl);
      if (!input.value) { input.focus(); return; }
      if (!state.content.festivos.includes(input.value)) state.content.festivos.push(input.value);
      input.value = '';
      renderHolidays(); updateStatus();
      return;
    }
    const del = e.target.closest('[data-holiday-del]');
    if (del) {
      state.content.festivos = state.content.festivos.filter((d) => d !== del.dataset.holidayDel);
      renderHolidays(); updateStatus();
      return;
    }
    if (e.target.closest('[data-review-add]')) {
      state.content.resenas.push({ nombre: '', tipo: '', texto: '' });
      renderReviews(); updateStatus();
      $(`[data-index="${state.content.resenas.length - 1}"] input`, panelsEl)?.focus();
      return;
    }
    const card = e.target.closest('.adm-review');
    if (!card) return;
    const i = Number(card.dataset.index);
    const list = state.content.resenas;
    if (e.target.closest('[data-review-del]')) {
      if (!window.confirm(`¿Eliminar la reseña de ${list[i].nombre || 'este cliente'}?`)) return;
      list.splice(i, 1);
    } else {
      const mv = e.target.closest('[data-review-move]');
      if (!mv) return;
      const j = i + Number(mv.dataset.reviewMove);
      [list[i], list[j]] = [list[j], list[i]];
    }
    renderReviews(); updateStatus();
  });

  /* ---------- estado, guardado y descarga ---------- */
  const isDirty = () => state.content && JSON.stringify(state.content) !== state.original;
  function updateStatus(msg) {
    const dirty = isDirty();
    statusEl.classList.toggle('is-dirty', dirty);
    statusEl.classList.toggle('is-ok', !dirty && !!msg);
    statusEl.textContent = msg || (dirty ? 'Tienes cambios sin guardar' : 'Sin cambios');
    saveBtn.disabled = !dirty;
    const orig = JSON.parse(state.original);
    const dirtyTabs = new Set(Object.keys(TAB_OF).filter((k) => JSON.stringify(orig[k]) !== JSON.stringify(state.content[k])).map((k) => TAB_OF[k]));
    $$('[data-tab]', tabsEl).forEach((b) => b.classList.toggle('is-dirty', dirtyTabs.has(b.dataset.tab)));
  }

  function validate() {
    const c = state.content;
    const problems = [];
    if (!c.contacto.telefono.trim()) problems.push(['contacto', 'Escribe el teléfono.']);
    if (c.contacto.whatsapp.replace(/\D/g, '').length < 11) problems.push(['contacto', 'El WhatsApp debe llevar el prefijo 34 y el número completo.']);
    if (!c.portada.titulo.trim()) problems.push(['portada', 'El titular de la portada no puede estar vacío.']);
    if (c.aviso.activo && !c.aviso.texto.trim()) problems.push(['aviso', 'Escribe el texto del aviso o desactívalo.']);
    if (c.resenas.some((r) => !r.nombre.trim() || !r.texto.trim())) problems.push(['resenas', 'Cada reseña necesita nombre y texto (o elimínala).']);
    if ($$('.adm-day input[type="time"]', panelsEl).some((i) => i.style.borderColor)) problems.push(['horario', 'Revisa el horario: alguna hora de cierre es anterior a la de apertura o falta una hora.']);
    if (problems.length) { selectTab(problems[0][0]); toast(problems[0][1], 'error'); return false; }
    return true;
  }

  saveBtn.addEventListener('click', async () => {
    if (!validate()) return;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Publicando…';
    try {
      const body = {
        message: 'Actualizar contenido de la web desde el panel',
        content: b64enc(`${JSON.stringify(state.content, null, 2)}\n`),
        sha: state.sha,
        branch: BRANCH
      };
      const res = await gh('PUT', body);
      state.sha = res.content.sha;
      state.original = JSON.stringify(state.content);
      updateStatus('Publicado. La web se actualizará en 1–2 minutos.');
      toast('Cambios publicados. La web se actualizará en 1–2 minutos. <a href="./" target="_blank" rel="noopener">Ver la web</a>');
    } catch (err) {
      toast(ghMessage(err), 'error', 9000);
      updateStatus();
    } finally {
      saveBtn.textContent = 'Guardar y publicar';
      saveBtn.disabled = !isDirty();
    }
  });

  $('[data-download]').addEventListener('click', () => {
    const blob = new Blob([`${JSON.stringify(state.content, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: FILE });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  window.addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- arranque: sesión guardada ---------- */
  (async () => {
    const saved = store.get();
    let failed = false;
    try {
      const r = await fetch(`${ACCESS_FILE}?t=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) access = await r.json();
      else if (r.status !== 404) failed = true;
    } catch (e) { failed = true; }
    if (failed) loginError.textContent = 'No se ha podido cargar el acceso. Recarga la página.';
    setMode(!access && !failed);
    if (saved?.repo) loginForm.repo.value = saved.repo;
    if (!saved?.token) return;
    // Sin contraseña configurada todavía: se rellena la clave ya guardada
    if (setupMode) { loginForm.token.value = saved.token; return; }
    Object.assign(state, { token: saved.token, repo: saved.repo || REPO_DEFAULT, mode: 'github' });
    try { startApp(await loadFromGitHub()); } catch (err) { loginError.textContent = ghMessage(err); }
  })();
})();
