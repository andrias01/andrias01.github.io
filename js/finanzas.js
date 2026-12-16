/* App de Finanzas Personales: NÚCLEO.
 *
 * Aquí viven el estado, el formato, la sesión, la navegación, los componentes que
 * comparten todas las pantallas, el guardado y el modal genérico de formularios.
 * Cada PANTALLA vive en su propio archivo (js/fin-view-*.js, js/fin-mov-modal.js) y
 * recibe el contexto `A` que se arma al final de este archivo.
 *
 * Depende de: config.js, fin-calc.js, fin-charts.js, fin-demo.js y los fin-view-*.js.
 */
(function () {
  'use strict';
  const CFG = window.APP_CONFIG;
  const C = window.FinCalc;
  const CH = window.FinCharts;
  const DEMO = new URLSearchParams(location.search).has('demo');
  const TOKEN_KEY = 'fin_id_token';
  const S1 = '#338ced', S2 = '#e76624'; // colores de series (categórica, orden fijo)

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const V = {}; // pantallas registradas por los js/fin-view-*.js (se llenan al final)

  // ================= Estado =================
  const st = {
    data: null,
    view: 'inicio',
    mov: { mes: C.today().slice(0, 7), q: '', tipo: '', centro: '', cuenta: '' },
    ind: { preset: 'mes', offset: 0, desde: C.addDays(C.today(), -29), hasta: C.today() },
    cmp: { modo: 'meses', a: C.today().slice(0, 7), b: C.addMonths(C.today().slice(0, 8) + '01', -1, 1).slice(0, 7) },
  };

  const VIEWS = [
    { id: 'inicio', label: 'Inicio', ico: '🏠' },
    { id: 'movimientos', label: 'Movimientos', ico: '📋', corto: 'Movs.' },
    { id: 'indicadores', label: 'Indicadores', ico: '📊', corto: 'Indic.' },
    { id: 'tarjetas', label: 'Tarjetas', ico: '💳' },
    { id: 'prestamos', label: 'Préstamos', ico: '🏦' },
    { id: 'ahorro', label: 'Ahorro', ico: '🐷' },
    { id: 'ajustes', label: 'Ajustes', ico: '⚙️' },
  ];

  // ================= Utilidades =================
  // Los umbrales de las recomendaciones salen de C.UMBRALES, no de aquí: así el
  // respaldo del navegador, el de la hoja y el del correo diario son el mismo.
  const cfg = () => (st.data && st.data.config) || Object.assign({ moneda: CFG.CURRENCY || 'COP', locale: CFG.LOCALE || 'es-CO', diasAviso: 3 }, C.UMBRALES);
  let _fmt = null, _fmtKey = '';
  function money(n) {
    const c = cfg();
    const key = c.locale + c.moneda;
    if (key !== _fmtKey) { _fmt = new Intl.NumberFormat(c.locale || 'es-CO', { style: 'currency', currency: c.moneda || 'COP', maximumFractionDigits: 0 }); _fmtKey = key; }
    return _fmt.format(Math.round(n || 0));
  }
  const pct = (x) => `${Math.round((x || 0) * 100)}%`;

  // ---- Montos escritos con separador de miles ----
  let _seps = null, _sepsKey = '';
  function seps() {
    const loc = cfg().locale || 'es-CO';
    if (loc !== _sepsKey) {
      const parts = new Intl.NumberFormat(loc).formatToParts(12345.6);
      const get = (t, d) => (parts.find((x) => x.type === t) || { value: d }).value;
      _seps = { grp: get('group', '.'), dec: get('decimal', ',') };
      _sepsKey = loc;
    }
    return _seps;
  }
  /** "1.234,50" -> 1234.5 (NaN si está vacío o no es un número). */
  function parseMonto(v) {
    const t = String(v ?? '').trim();
    if (!t) return NaN;
    const { grp, dec } = seps();
    const n = Number(t.split(grp).join('').split(dec).join('.').replace(/[^\d.-]/g, ''));
    return isFinite(n) ? n : NaN;
  }
  const numMonto = (v) => { const n = parseMonto(v); return isFinite(n) ? n : 0; };
  /** 1234.5 -> "1.234,5" (sin símbolo de moneda). */
  function fmtMiles(n, dec) {
    if (n === '' || n == null || !isFinite(Number(n))) return '';
    return new Intl.NumberFormat(cfg().locale || 'es-CO', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec == null ? 2 : dec }).format(Number(n));
  }
  /** Agrupa los miles mientras se escribe, conservando la posición del cursor. */
  function milesInput(el) {
    if (!el || el.dataset.milesOn) return;
    el.dataset.milesOn = '1';
    const aplicar = () => {
      const { dec } = seps();
      const raw = el.value;
      const caret = el.selectionStart == null ? raw.length : el.selectionStart;
      const digitosAntes = raw.slice(0, caret).replace(/\D/g, '').length;
      // Solo dígitos y el separador decimal del idioma: el punto que se escribe por costumbre se ignora.
      const neg = /^\s*-/.test(raw);
      const limpio = raw.replace(dec === '.' ? /[^\d.]/g : /[^\d,]/g, '');
      const i = limpio.indexOf(dec);
      const ent = (i >= 0 ? limpio.slice(0, i) : limpio).replace(/^0+(?=\d)/, '');
      const decs = i >= 0 ? limpio.slice(i + 1).split(dec).join('').slice(0, 2) : null;
      const out = (neg ? '-' : '') + (ent ? fmtMiles(Number(ent), 0) : decs !== null ? '0' : '') + (decs !== null ? dec + decs : '');
      if (out === raw) return;
      el.value = out;
      let vistos = 0, pos = digitosAntes ? out.length : neg ? 1 : 0;
      if (digitosAntes) for (let k = 0; k < out.length; k++) { if (/\d/.test(out[k])) { vistos++; if (vistos === digitosAntes) { pos = k + 1; break; } } }
      try { el.setSelectionRange(pos, pos); } catch (_) { /* algunos inputs no permiten mover el cursor */ }
    };
    el.addEventListener('input', aplicar);
    aplicar();
  }

  // ---- Cuentas en dólares ----
  const esUsdCuenta = (k) => C.esUsd(k || {});
  const tasaDe = (k) => Number((k || {}).tasaCambio) || 0;
  const moneyUsd = (n) => 'US$ ' + fmtMiles(Number(n) || 0, 2);
  /** Monto en la moneda de la cuenta (dólares si la cuenta lleva su saldo en USD). */
  const moneyCuenta = (k, n) => (esUsdCuenta(k) ? moneyUsd(n) : money(n));
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const dateLong = (s) => cap(C.parse(s).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
  const dateShort = (s) => C.parse(s).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  const monthName = (k) => cap(C.parse(k + '-01').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  const monthShort = (k) => C.parse(k + '-01').toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
  const truthy = (v) => v === true || v === 'true' || v === 'TRUE';
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  function toast(msg, ms) {
    document.querySelectorAll('.toast').forEach((x) => x.remove());
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 2800);
  }
  function setSync(txt) { $('syncStatus').textContent = txt || ''; }

  const centros = () => st.data.centros.slice().sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const centrosActivos = () => centros().filter((c) => c.activo !== false);
  const centrosById = () => Object.fromEntries(st.data.centros.map((c) => [c.id, c]));
  const cuentasById = () => Object.fromEntries(st.data.cuentas.map((c) => [c.id, c]));
  const cuentasActivas = () => st.data.cuentas.filter((c) => c.activa !== false);
  const tarjetasCredito = () => cuentasActivas().filter((c) => c.tipo === 'Crédito');
  const centroLabel = (id) => { const c = centrosById()[id]; return c ? `${c.icono || ''} ${c.nombre}` : 'Sin centro'; };

  // ================= Sesión y API =================
  function decodeJwt(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } }
  function getToken() {
    const t = sessionStorage.getItem(TOKEN_KEY);
    const p = t && decodeJwt(t);
    if (!p || p.exp * 1000 < Date.now() + 60000) { sessionStorage.removeItem(TOKEN_KEY); return null; }
    return t;
  }

  async function api(action, payload) {
    if (DEMO) return demoApi(action, payload);
    const token = getToken();
    if (!token) { logout('Tu sesión expiró. Vuelve a iniciar sesión.'); throw new Error('no_token'); }
    setSync('Guardando…');
    try {
      const res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload, token }) });
      const data = await res.json();
      if (!data.ok) {
        if (data.error === 'unauthorized') logout('Esta cuenta no tiene acceso.');
        throw new Error(data.error);
      }
      setSync('');
      return data.data;
    } catch (e) {
      setSync(e.message === 'Failed to fetch' ? '⚠️ Sin conexión' : '');
      throw e;
    }
  }

  function demoApi(action, p) {
    return new Promise((resolve) => setTimeout(() => {
      if (action === 'bootstrap') return resolve(window.FinDemo.bootstrap());
      if (action === 'save') return resolve({ id: (p.record && p.record.id) || 'n' + Date.now() + Math.random().toString(16).slice(2, 6) });
      if (action === 'scanReceipt') return resolve(window.FinDemo.scan());
      if (action === 'saveItems') return resolve({ movId: p.movId, items: (p.items || []).map((it, i) => ({ ...p.base, ...it, movId: p.movId, id: 'i' + Date.now() + i })) });
      if (action === 'fxRate') return resolve({ tasa: 4120, fecha: C.today(), fuente: 'demo' });
      if (action === 'saveConfig') return resolve(Object.assign({}, st.data.config, p.config));
      if (action === 'testAlerts') return resolve({ enviado: false, motivo: 'demo' });
      resolve({});
    }, action === 'scanReceipt' ? 900 : 120));
  }

  function logout(msg) {
    sessionStorage.removeItem(TOKEN_KEY);
    if (DEMO) { location.href = 'finanzas.html'; return; }
    if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginError').textContent = msg || '';
  }

  async function onCredential(resp) {
    sessionStorage.setItem(TOKEN_KEY, resp.credential);
    $('loginError').textContent = 'Verificando…';
    await start();
  }

  function initGoogle() {
    if (!(window.google && google.accounts && google.accounts.id)) return setTimeout(initGoogle, 120);
    google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: onCredential, auto_select: true });
    google.accounts.id.renderButton($('googleBtn'), { theme: 'filled_blue', size: 'large', text: 'signin_with', locale: 'es', shape: 'pill' });
    if (getToken()) start(); else google.accounts.id.prompt();
  }

  /** Rellena lo que un backend anterior pueda no enviar todavía. */
  function normalizarData(d) {
    if (d && !Array.isArray(d.items)) d.items = [];
    if (d && !Array.isArray(d.prestamos)) d.prestamos = [];
    return d;
  }

  async function start() {
    try {
      st.data = normalizarData(await api('bootstrap'));
      $('loginError').textContent = '';
      $('loginView').classList.add('hidden');
      $('appView').classList.remove('hidden');
      const pic = st.data.user && st.data.user.picture;
      if (pic) { $('userAvatar').src = pic; $('userAvatar').classList.remove('hidden'); }
      const hash = location.hash.replace('#', '');
      go(VIEWS.some((v) => v.id === hash) ? hash : 'inicio');
      V.ajustes.browserNotify();
    } catch (e) {
      if (e.message === 'server_not_configured') $('loginError').textContent = 'El servidor no está configurado: revisa OWNER_EMAIL y CLIENT_ID en Apps Script.';
      else if (e.message !== 'unauthorized' && e.message !== 'no_token') $('loginError').textContent = 'Error: ' + e.message;
    }
  }

  // ================= Navegación =================
  function navHtml(corto) {
    return VIEWS.map((v) => `<button class="navbtn ${st.view === v.id ? 'active' : ''}" data-go="${v.id}"><span class="ico">${v.ico}</span>${(corto && v.corto) || v.label}</button>`).join('');
  }
  function go(view) {
    st.view = view;
    if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
    $('sideNav').innerHTML = navHtml();
    $('bottomNav').innerHTML = navHtml(true);
    $('viewTitle').textContent = VIEWS.find((v) => v.id === view).label;
    render();
    window.scrollTo(0, 0);
  }
  function render() {
    CH.tooltip(null);
    V[st.view].render();
  }

  // ================= Cálculos compartidos =================
  function mesRange(k) { const [y, m] = k.split('-').map(Number); return { desde: k + '-01', hasta: `${k}-${String(C.daysInMonth(y, m - 1)).padStart(2, '0')}` }; }

  /** Para un periodo en curso, compara contra los mismos días del periodo anterior (mes o año). */
  function prevComparable(desde, hasta, prev) {
    const hoy = C.today();
    if (!(hoy >= desde && hoy < hasta)) return prev;
    const len = C.diffDays(desde, hoy);
    const fin = C.addDays(prev.desde, len);
    return { desde: prev.desde, hasta: fin < prev.hasta ? fin : prev.hasta, parcial: true };
  }

  /** Flujo libre estimado del mes actual: ingresos esperados − (gastos + ahorro) del mes. */
  function flujoLibreMes() {
    const hoy = C.today();
    const mes = mesRange(hoy.slice(0, 7));
    const byId = centrosById();
    const totMes = C.totales(C.inRange(st.data.movimientos, mes.desde, mes.hasta), byId);
    let ing = 0, n = 0;
    for (let k = 1; k <= 3; k++) {
      const r = mesRange(C.addMonths(mes.desde, -k, 1).slice(0, 7));
      const t = C.totales(C.inRange(st.data.movimientos, r.desde, r.hasta), byId);
      if (t.n) { ing += t.ingresos; n++; }
    }
    const esperado = Math.max(totMes.ingresos, n ? ing / n : 0);
    return esperado ? esperado - totMes.gastos - totMes.ahorro : undefined;
  }

  function tarjetasConEstado() {
    const flujo = flujoLibreMes();
    return tarjetasCredito().map((t) => ({ ...t, estado: C.estadoTarjeta(t, st.data.movimientos, { limiteUso: cfg().limiteUso, flujoLibre: flujo, fmtDate: dateShort }) }));
  }
  const metasEstado = () => C.estadoMetas(st.data.metas, st.data.movimientos);
  const prestamosEstado = () => C.estadoPrestamos(st.data.prestamos, st.data.movimientos, { diasAviso: cfg().diasAviso });
  /** Préstamos que todavía tienen cuotas por pagar. */
  const prestamosVivos = () => prestamosEstado().filter((p) => !p.estado.pagado100);

  function evaluar(desde, hasta, prev) {
    const byId = centrosById();
    const movs = C.inRange(st.data.movimientos, desde, hasta);
    const dias = C.diffDays(desde, hasta) + 1;
    const tot = C.totales(movs, byId);
    const out = { desde, hasta, dias, movs, tot, centros: C.porCentro(movs, centros(), dias) };
    if (prev) {
      const pm = C.inRange(st.data.movimientos, prev.desde, prev.hasta);
      out.prev = { ...prev, tot: C.totales(pm, byId), centros: C.porCentro(pm, centros(), C.diffDays(prev.desde, prev.hasta) + 1) };
    }
    return out;
  }

  function recos(ev, conTarjetas) {
    const fees = ev.movs.filter((m) => m.refId && m.tipo === 'Gasto');
    const extra = fees.length ? [{ nivel: 'info', texto: `Pagaste ${money(C.sum(fees, (m) => m.monto))} en ${fees.length} comisión(es) bancaria(s). Aprovecha tus retiros gratis o retira montos más grandes y menos veces.` }] : [];
    return extra.concat(C.recomendaciones({
      tot: ev.tot, totPrev: ev.prev && ev.prev.tot, centrosRows: ev.centros, centrosPrev: ev.prev && ev.prev.centros,
      tarjetas: conTarjetas ? tarjetasConEstado() : [], metas: conTarjetas ? metasEstado() : [], prestamos: conTarjetas ? prestamosEstado() : [], fmt: money,
      // `movs` y `flujoLibre` los usa la recomendación de abonar a capital.
      cfg: cfg(), diasAviso: cfg().diasAviso, flujoLibre: flujoLibreMes(), movs: st.data.movimientos, hoy: C.today(),
    })).sort((a, b) => ['critico', 'alerta', 'info', 'bien'].indexOf(a.nivel) - ['critico', 'alerta', 'info', 'bien'].indexOf(b.nivel));
  }

  // ================= Componentes =================
  const STATUS_ICON = { verde: '✓', bien: '✓', amarillo: '!', alerta: '!', rojo: '✕', critico: '✕', info: 'i' };
  const STATUS_TXT = { verde: 'Puedes usarla', amarillo: 'Con cuidado', rojo: 'No usar', bien: 'Bien', alerta: 'Atención', critico: 'Urgente', info: 'Dato' };
  const status = (k, txt) => `<span class="status ${k}">${STATUS_ICON[k] || ''} ${esc(txt || STATUS_TXT[k] || k)}</span>`;

  /** Descripciones ya registradas, con el último uso de cada una (para autocompletar). */
  function descripcionesUsadas() {
    const by = {};
    st.data.movimientos.forEach((mv) => {
      const d = String(mv.descripcion || '').trim();
      if (!d) return;
      const clave = C.normTxt(d);
      const b = by[clave] || (by[clave] = { clave, texto: d, n: 0, ultima: '', tipo: mv.tipo, centro: '', cuenta: '' });
      b.n++;
      if (mv.fecha >= b.ultima) { b.ultima = mv.fecha; b.texto = d; b.tipo = mv.tipo; b.centro = mv.centro || ''; b.cuenta = mv.cuenta || ''; }
    });
    return Object.keys(by).map((k) => by[k]);
  }

  /** Nombres de ítems ya registrados, para sugerirlos al escribir el desglose. */
  function nombresItems() {
    const by = {};
    (st.data.items || []).forEach((it) => { const d = String(it.descripcion || '').trim(); if (d) by[C.normTxt(d)] = d; });
    return Object.keys(by).sort().map((k) => by[k]).slice(0, 400);
  }

  /**
   * Autocompletado sobre un input de texto.
   * items() devuelve [{clave, texto, hint}]; onPick recibe la sugerencia elegida.
   * Lo que se escriba y no exista simplemente se guarda como nuevo.
   */
  function autocomplete(input, panel, items, onPick, onType) {
    let lista = [], sel = -1;
    const cerrar = () => { panel.innerHTML = ''; panel.classList.add('hidden'); sel = -1; };
    const marcar = () => {
      panel.querySelectorAll('.ac-item').forEach((b, i) => b.classList.toggle('on', i === sel));
      const on = panel.querySelector('.ac-item.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    };
    const pintar = () => {
      const q = C.normTxt(input.value);
      const pref = [], resto = [];
      items().forEach((x) => {
        if (!q) { pref.push(x); return; }
        const i = x.clave.indexOf(q);
        if (i === 0) pref.push(x); else if (i > 0) resto.push(x);
      });
      lista = pref.concat(resto).slice(0, 8);
      if (!lista.length || (lista.length === 1 && lista[0].clave === q)) return cerrar();
      panel.innerHTML = lista.map((x, i) => `<button type="button" class="ac-item ${i === sel ? 'on' : ''}" data-i="${i}"><span class="ac-t">${esc(x.texto)}</span><span class="small muted ac-h">${esc(x.hint || '')}</span></button>`).join('');
      panel.classList.remove('hidden');
    };
    const elegir = (i) => { const x = lista[i]; if (!x) return; input.value = x.texto; cerrar(); if (onPick) onPick(x); if (onType) onType(); };
    input.addEventListener('input', () => { sel = -1; pintar(); if (onType) onType(); });
    input.addEventListener('focus', pintar);
    input.addEventListener('blur', () => setTimeout(cerrar, 160));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (panel.classList.contains('hidden')) return pintar(); sel = Math.min(sel + 1, lista.length - 1); marcar(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, -1); marcar(); }
      else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); elegir(sel); }
      else if (e.key === 'Escape' && !panel.classList.contains('hidden')) { e.stopPropagation(); cerrar(); }
    });
    panel.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); elegir(Number(b.dataset.i)); });
  }

  const itemRowHtml = (it, i) => `<div class="item-row" data-i="${i}">
    <input class="it-d" type="text" maxlength="60" list="itemCat" autocomplete="off" placeholder="Producto o concepto" value="${esc(it.descripcion || '')}" aria-label="Ítem" />
    <input class="it-q num" type="text" inputmode="numeric" value="${esc(it.cantidad || 1)}" aria-label="Cantidad" title="Cantidad" />
    <input class="it-v num" type="text" inputmode="decimal" value="${esc(fmtMiles(it.valor))}" placeholder="0" aria-label="Valor del ítem" />
    <button type="button" class="btn sm ghost it-x" aria-label="Quitar ítem" title="Quitar">✕</button>
  </div>`;

  function deltaHtml(a, b, invert) {
    if (b === undefined || b === null) return '';
    if (!b && !a) return '<div class="delta">Sin cambios</div>';
    const ch = C.pctCambio(a, b);
    const up = ch > 0;
    const good = invert ? !up : up;
    const flat = Math.abs(ch) < 0.005;
    return `<div class="delta"><span style="color:${flat ? 'var(--muted)' : good ? '#6ee07f' : '#ff8a8a'}">${flat ? '→' : up ? '▲' : '▼'} ${pct(Math.abs(ch))}</span> vs. ${kpiPrevLabel}</div>`;
  }

  let kpiPrevLabel = 'periodo anterior';
  function kpis(tot, prev, parcial) {
    kpiPrevLabel = parcial ? 'mismos días del periodo anterior' : 'periodo anterior';
    const p = prev || {};
    return `<div class="kpis">
      <div class="card kpi"><div class="label"><i class="dot" style="background:${S1}"></i>Ingresos</div><div class="value num">${money(tot.ingresos)}</div>${prev ? deltaHtml(tot.ingresos, p.ingresos) : ''}</div>
      <div class="card kpi"><div class="label"><i class="dot" style="background:${S2}"></i>Gastos</div><div class="value num">${money(tot.gastos)}</div>${prev ? deltaHtml(tot.gastos, p.gastos, true) : ''}</div>
      <div class="card kpi"><div class="label">🐷 Ahorro</div><div class="value num">${money(tot.ahorro)}</div>${prev ? deltaHtml(tot.ahorro, p.ahorro) : ''}</div>
      <div class="card kpi"><div class="label">💵 Disponible</div><div class="value num" style="color:${tot.balance < 0 ? '#ff8a8a' : 'inherit'}">${money(tot.balance)}</div><div class="delta">Tasa de ahorro: <b>${pct(tot.tasaAhorro)}</b></div></div>
    </div>`;
  }

  const esRetiro = (m) => C.CANALES_RETIRO.indexOf(m.canal) >= 0 && (cuentasById()[m.cuentaDestino] || {}).tipo === 'Efectivo';
  function trasladoTitulo(m) {
    const d = cuentasById()[m.cuentaDestino] || {};
    if (esRetiro(m)) return 'Retiro de efectivo';
    if (d.tipo === 'Crédito' || m.canal === 'Pago de tarjeta') return 'Pago de tarjeta ' + (d.nombre || '');
    if (m.canal === 'Consignación') return 'Consignación';
    return 'Traslado';
  }
  function movRow(m) {
    if (m.tipo === 'Transferencia') {
      const o = cuentasById()[m.cuenta] || {}, d = cuentasById()[m.cuentaDestino] || {};
      const fee = st.data.movimientos.find((x) => x.refId === m.id);
      return `<div class="row" data-mov="${esc(m.id)}">
        <div class="ico">⇄</div>
        <div class="body"><div class="title">${esc(m.descripcion || trasladoTitulo(m))}</div>
          <div class="sub">${esc(o.nombre || '?')} → ${esc(d.nombre || '?')} · ${esc(m.canal || 'Traslado')}${fee ? ' · comisión ' + money(fee.monto) : ''}</div></div>
        <div class="num muted">${money(m.monto)}</div>
      </div>`;
    }
    const c = centrosById()[m.centro] || {};
    const k = cuentasById()[m.cuenta] || {};
    const cuotas = Number(m.cuotas) > 1 ? ` · ${m.cuotas} cuotas` : '';
    const prest = m.prestamoId ? (st.data.prestamos || []).find((x) => x.id === m.prestamoId) : null;
    const abono = prest && C.esAbonoCapital(m); // un abono a capital no es una cuota más
    const nIt = itemsDe(m.id).length;
    return `<div class="row" data-mov="${esc(m.id)}">
      <div class="ico" style="background:${esc(c.color || '#272c37')}33">${prest ? (abono ? '💪' : '🏦') : esc(c.icono || '•')}</div>
      <div class="body"><div class="title">${esc(m.descripcion || c.nombre || 'Movimiento')}</div>
        <div class="sub">${esc(c.nombre || 'Sin centro')} · ${esc(k.nombre || 'Sin cuenta')}${cuotas}${prest ? ` · 🏦 ${esc(prest.entidad || prest.nombre)}${abono ? ' · abono a capital' : ''}` : ''}${nIt ? ` · 🧾 ${nIt} ítem(s)` : ''}</div></div>
      <div class="num ${m.tipo === 'Ingreso' ? 'amt-in' : 'amt-out'}">${m.tipo === 'Ingreso' ? '+' : '−'}${money(m.monto)}${Number(m.montoDivisa) ? `<div class="small muted">${moneyUsd(m.montoDivisa)}</div>` : ''}</div>
    </div>`;
  }

  function topeRows(rows) {
    const list = rows.filter((r) => !truthy(r.esAhorro) && (r.gastos > 0 || r.tope > 0)).sort((a, b) => b.gastos - a.gastos);
    if (!list.length) return '<div class="empty">Sin gastos en este periodo.</div>';
    const maxG = Math.max(...list.map((x) => x.gastos), 1);
    return list.map((r) => {
      const u = r.tope ? r.gastos / r.tope : 0;
      const cls = r.tope ? (u >= 1 ? 'crit' : u >= 0.8 ? 'warn' : 'good') : '';
      const width = r.tope ? Math.min(100, u * 100) : (100 * r.gastos) / maxG;
      return `<div class="progress-row">
        <span class="title">${esc(r.icono || '')} ${esc(r.nombre)}</span>
        <div class="bar" title="${r.tope ? pct(u) + ' del tope' : 'Sin tope'}"><span class="${cls}" style="width:${width.toFixed(1)}%"></span></div>
        <span class="num right">${money(r.gastos)}${r.tope ? `<div class="small muted">de ${money(r.tope)}${u >= 1 ? ' ⚠️' : ''}</div>` : ''}</span>
      </div>`;
    }).join('');
  }

  function alertList(list, max) {
    return list.slice(0, max || 99).map((a) => `<div class="alert-item">${status(a.nivel)}<span>${esc(a.texto)}</span></div>`).join('');
  }

  function bindRows(root) {
    root.querySelectorAll('[data-mov]').forEach((r) => r.addEventListener('click', () => {
      const m = st.data.movimientos.find((x) => x.id === r.dataset.mov);
      if (m) V.movModal.open(m);
    }));
  }

  // ---- Compartidos entre pantallas (vivían dentro de una vista) ----
  function metaStatus(m) {
    if (m.vencida) return status('critico', 'Atrasado');
    if (m.hoyToca) return status('alerta', 'Hoy');
    if (m.diasParaAporte <= cfg().diasAviso) return status('alerta', `En ${m.diasParaAporte} d`);
    return status('bien', `En ${m.diasParaAporte} d`);
  }

  function exportCsv(list) {
    const cols = ['fecha', 'tipo', 'centro', 'cuenta', 'monto', 'cuotas', 'descripcion', 'notas', 'cuentaDestino', 'canal', 'montoDivisa', 'tasa', 'prestamo'];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const prestById = Object.fromEntries((st.data.prestamos || []).map((x) => [x.id, x]));
    const rows = list.map((m) => [m.fecha, m.tipo, (centrosById()[m.centro] || {}).nombre, (cuentasById()[m.cuenta] || {}).nombre, m.monto, m.cuotas, m.descripcion, m.notas, (cuentasById()[m.cuentaDestino] || {}).nombre, m.canal, m.montoDivisa || '', m.tasa || '', (prestById[m.prestamoId] || {}).nombre || ''].map(q).join(';'));
    descargar(`movimientos-${C.today()}.csv`, '﻿' + cols.join(';') + '\n' + rows.join('\n'));
  }

  /** Exporta el desglose (ítems) de los movimientos filtrados. */
  function exportItemsCsv(list) {
    const ids = new Set(list.map((m) => m.id));
    const rows = (st.data.items || []).filter((it) => ids.has(it.movId));
    if (!rows.length) return toast('Los movimientos filtrados no tienen desglose');
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cols = ['fecha', 'tipo', 'centro', 'cuenta', 'item', 'cantidad', 'valor'];
    const body = rows.map((it) => [it.fecha, it.tipo, (centrosById()[it.centro] || {}).nombre, (cuentasById()[it.cuenta] || {}).nombre, it.descripcion, it.cantidad, it.valor].map(q).join(';'));
    descargar(`desglose-${C.today()}.csv`, '﻿' + cols.join(';') + '\n' + body.join('\n'));
  }

  function descargar(nombre, texto) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ================= Guardado =================
  async function saveEntity(entity, record) {
    const res = await api('save', { entity, record });
    const saved = { ...record, id: res.id };
    const arr = st.data[entity];
    const i = arr.findIndex((x) => x.id === saved.id);
    if (i >= 0) arr[i] = saved; else arr.push(saved);
    return saved;
  }
  async function deleteEntity(entity, id) {
    await api('delete', { entity, id });
    st.data[entity] = st.data[entity].filter((x) => x.id !== id);
    if (entity === 'movimientos') st.data.items = (st.data.items || []).filter((x) => x.movId !== id); // el backend ya las borró en la hoja
  }

  /** Reemplaza el desglose de un movimiento (una sola llamada al backend). */
  async function guardarItems(mov, items) {
    const limpios = (items || []).filter((it) => String(it.descripcion || '').trim() && Number(it.valor));
    const previos = (st.data.items || []).filter((x) => x.movId === mov.id);
    if (!limpios.length && !previos.length) return;
    const base = { fecha: mov.fecha, tipo: mov.tipo, centro: mov.centro || '', cuenta: mov.cuenta || '' };
    const res = await api('saveItems', { movId: mov.id, base, items: limpios });
    st.data.items = (st.data.items || []).filter((x) => x.movId !== mov.id).concat(res.items || []);
  }

  const itemsDe = (movId) => (st.data.items || []).filter((x) => x.movId === movId);

  // ================= Modal genérico =================
  function openModal({ title, body, foot, onMount }) {
    const root = $('modalRoot');
    root.innerHTML = `<div class="modal-bg" id="modalBg"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="btn ghost sm" id="modalX" aria-label="Cerrar">✕</button></div>
      <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div></div>`;
    document.body.style.overflow = 'hidden';
    $('modalX').addEventListener('click', closeModal);
    $('modalBg').addEventListener('mousedown', (e) => { if (e.target.id === 'modalBg') closeModal(); });
    if (onMount) onMount(root);
  }
  function closeModal() { $('modalRoot').innerHTML = ''; document.body.style.overflow = ''; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('modalRoot').innerHTML) closeModal(); });

  /** Formulario simple a partir de un esquema de campos. */
  function entityForm({ title, entity, record, fields, canDelete, deleteMsg, onMount, beforeSave }) {
    const rec = { ...(record || {}) };
    const isNew = !rec.id;
    const fieldHtml = (f) => {
      const v = rec[f.k] ?? f.def ?? '';
      const cls = f.full ? 'full' : '';
      if (f.type === 'info') return `<div class="${cls}" data-field="${f.k}">${f.html || ''}</div>`;
      if (f.type === 'checkbox') return `<label class="check ${cls}" data-field="${f.k}"><input type="checkbox" name="${f.k}" ${truthy(v) ? 'checked' : ''}/> ${esc(f.label)}</label>`;
      if (f.type === 'select') return `<label class="f ${cls}" data-field="${f.k}">${esc(f.label)}<select name="${f.k}">${f.options.map((o) => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select></label>`;
      if (f.type === 'money') return `<label class="f ${cls}" data-field="${f.k}">${esc(f.label)}<input name="${f.k}" type="text" inputmode="decimal" class="num" data-money="1" value="${esc(fmtMiles(v === '' ? '' : Number(v)))}" ${f.attrs || ''}/>${f.after || ''}${f.help ? `<span class="small muted">${esc(f.help)}</span>` : ''}</label>`;
      return `<label class="f ${cls}" data-field="${f.k}">${esc(f.label)}<input name="${f.k}" type="${f.type || 'text'}" value="${esc(v)}" ${f.attrs || ''}/>${f.after || ''}${f.help ? `<span class="small muted">${esc(f.help)}</span>` : ''}</label>`;
    };
    openModal({
      title,
      body: `<form id="entForm" class="form-grid" autocomplete="off">${fields.map(fieldHtml).join('')}<button type="submit" class="hidden"></button></form>`,
      foot: `${!isNew && canDelete ? '<button class="btn danger" id="entDel" style="margin-right:auto">Eliminar</button>' : ''}<button class="btn" id="entCancel">Cancelar</button><button class="btn primary" id="entSave">Guardar</button>`,
      onMount: () => {
        const form = $('entForm');
        const read = () => {
          const out = { ...rec };
          fields.forEach((f) => {
            const inp = form.elements[f.k];
            if (!inp) return;
            out[f.k] = f.type === 'checkbox' ? inp.checked : f.type === 'number' ? Number(inp.value || 0) : f.type === 'money' ? numMonto(inp.value) : inp.value.trim();
          });
          return out;
        };
        const vis = () => { const cur = read(); fields.forEach((f) => { if (f.showIf) form.querySelector(`[data-field="${f.k}"]`).classList.toggle('hidden', !f.showIf(cur)); }); };
        form.addEventListener('change', vis);
        vis();
        form.querySelectorAll('[data-money]').forEach(milesInput);
        const set = (k, v) => { const inp = form.elements[k]; if (!inp) return; const f = fields.find((x) => x.k === k); inp.value = f && f.type === 'money' ? fmtMiles(v) : v; vis(); };
        if (onMount) onMount({ form, read, set, vis, rec });
        $('entCancel').addEventListener('click', closeModal);
        form.addEventListener('submit', (e) => { e.preventDefault(); $('entSave').click(); });
        $('entSave').addEventListener('click', async (e) => {
          let data = read();
          for (const f of fields) {
            if (!f.required || (f.showIf && !f.showIf(data))) continue;
            if (data[f.k] === '' || data[f.k] == null || ((f.type === 'number' || f.type === 'money') && !(data[f.k] > 0))) return toast(`Completa: ${f.label}`);
          }
          e.target.disabled = true;
          try {
            if (beforeSave) data = (await beforeSave(data)) || data;
            await saveEntity(entity, data);
            closeModal(); toast('✓ Guardado'); render();
          } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
        });
        if ($('entDel')) $('entDel').addEventListener('click', async () => {
          if (!confirm(deleteMsg || '¿Eliminar este registro?')) return;
          try { await deleteEntity(entity, rec.id); closeModal(); toast('Eliminado'); render(); } catch (er) { toast('Error: ' + er.message); }
        });
      },
    });
  }

  function openCentroForm(c) {
    const used = c ? st.data.movimientos.filter((m) => m.centro === c.id).length : 0;
    entityForm({
      title: c ? 'Editar centro de costo' : 'Nuevo centro de costo', entity: 'centros', record: c || { activo: true, orden: st.data.centros.length + 1, color: '#338ced', icono: '📁' },
      canDelete: true, deleteMsg: used ? `Este centro tiene ${used} movimiento(s). Si lo eliminas quedarán "Sin centro"; es mejor desactivarlo. ¿Eliminar de todas formas?` : '¿Eliminar este centro?',
      fields: [
        { k: 'nombre', label: 'Nombre', required: true, attrs: 'maxlength="40" placeholder="Ej. Mascotas"' },
        { k: 'icono', label: 'Icono (emoji)', attrs: 'maxlength="8" placeholder="🐶"' },
        { k: 'topeMensual', label: 'Tope de gasto mensual', type: 'money', attrs: 'inputmode="numeric"', help: '0 = sin tope' },
        { k: 'color', label: 'Color', type: 'color' },
        { k: 'orden', label: 'Orden en la lista', type: 'number', attrs: 'min="0"' },
        { k: 'esAhorro', label: 'Es un centro de ahorro (no cuenta como gasto)', type: 'checkbox', full: true },
        { k: 'activo', label: 'Activo', type: 'checkbox', full: true, def: true },
      ],
    });
  }

  function openCuentaForm(k) {
    const credit = (r) => r.tipo === 'Crédito';
    const debit = (r) => r.tipo === 'Débito';
    entityForm({
      title: k ? 'Editar cuenta o tarjeta' : 'Nueva cuenta o tarjeta', entity: 'cuentas', record: k || { tipo: 'Crédito', activa: true, color: '#338ced', diaCorte: 15, diaPago: 5, moneda: 'COP' },
      canDelete: true, deleteMsg: '¿Eliminar esta cuenta? Los movimientos que la usan quedarán sin cuenta. También puedes desactivarla.',
      onMount: ({ form, set, rec }) => {
        const info = form.querySelector('#fxInfo');
        const pintaInfo = (r) => { if (info) info.textContent = r.tasaCambio ? `${money(r.tasaCambio)}${r.tasaFecha ? ' · ' + dateShort(r.tasaFecha) : ''}${r.tasaFuente ? ' · ' + r.tasaFuente : ''}` : 'Sin consultar todavía'; };
        pintaInfo(rec);
        const btn = form.querySelector('#fxBtn');
        if (btn) btn.addEventListener('click', async () => {
          const t = btn.textContent;
          btn.disabled = true; btn.textContent = 'Consultando…';
          try {
            const r = await api('fxRate', { moneda: 'USD' });
            rec.tasaFecha = r.fecha || C.today();
            rec.tasaFuente = r.fuente || '';
            set('tasaCambio', r.tasa);
            pintaInfo({ tasaCambio: r.tasa, tasaFecha: rec.tasaFecha, tasaFuente: rec.tasaFuente });
            toast(`1 US$ = ${money(r.tasa)} · ${r.fuente || ''}`, 3500);
          } catch (e) { toast('No se pudo consultar la tasa: ' + e.message, 4500); }
          btn.disabled = false; btn.textContent = t;
        });
      },
      fields: [
        { k: 'nombre', label: 'Nombre', required: true, attrs: 'maxlength="40" placeholder="Ej. Bancolombia ahorros, Nequi, Visa 1234"' },
        { k: 'tipo', label: 'Tipo', type: 'select', options: ['Crédito', 'Débito', 'Efectivo'] },
        { k: 'moneda', label: 'Moneda de la cuenta', type: 'select', options: [['COP', 'Pesos (COP)'], ['USD', 'Dólares (USD)']], showIf: (r) => !credit(r), help: 'Una cuenta en dólares lleva su saldo en US$ y muestra el equivalente en pesos.' },
        { k: 'tasaCambio', label: 'Cuánto vale 1 US$ en pesos', type: 'money', showIf: (r) => !credit(r) && String(r.moneda || '').toUpperCase() === 'USD', full: true,
          after: '<div class="fx-row"><button type="button" class="btn sm" id="fxBtn">🤖 Actualizar con IA</button><span class="small muted" id="fxInfo"></span></div>' },
        { k: 'cupo', label: 'Cupo total', type: 'money', attrs: 'inputmode="numeric"', showIf: credit, required: true },
        { k: 'tasaEA', label: 'Tasa de interés (% E.A.)', type: 'number', attrs: 'min="0" step="0.01" inputmode="decimal"', showIf: credit, help: 'Ej. 28.5. Se convierte a tasa mensual.' },
        { k: 'diaCorte', label: 'Día de corte', type: 'number', attrs: 'min="1" max="31"', showIf: credit, required: true },
        { k: 'diaPago', label: 'Día límite de pago', type: 'number', attrs: 'min="1" max="31"', showIf: credit, required: true },
        { k: 'cuotaManejo', label: 'Cuota de manejo mensual', type: 'money', attrs: 'inputmode="numeric"', showIf: credit },
        { k: 'saldoInicial', label: 'Saldo inicial (lo que tienes hoy antes de registrar movimientos)', type: 'money', full: true, showIf: (r) => !credit(r), help: 'En la moneda de la cuenta: dólares si la elegiste en USD.' },
        { k: 'retirosGratisMes', label: 'Retiros gratis al mes', type: 'number', attrs: 'min="0" max="60"', showIf: debit, help: 'Según tu plan o cuenta.' },
        { k: 'comCajero', label: 'Comisión por retiro en cajero', type: 'money', attrs: 'inputmode="numeric"', showIf: debit },
        { k: 'comCorresponsal', label: 'Comisión por retiro en corresponsal', type: 'money', attrs: 'inputmode="numeric"', showIf: debit },
        { k: 'comTransferencia', label: 'Comisión por transferir a otra cuenta', type: 'money', attrs: 'inputmode="numeric"', showIf: debit },
        { k: 'comConsignacion', label: 'Comisión por consignar o recibir', type: 'money', attrs: 'inputmode="numeric"', showIf: debit, help: 'Se cobra a esta cuenta cuando le consignas.' },
        { k: 'color', label: 'Color', type: 'color' },
        { k: 'activa', label: 'Activa', type: 'checkbox', full: true, def: true },
      ],
    });
  }

  function openMetaForm(m) {
    const ahorro = centros().filter((c) => truthy(c.esAhorro));
    entityForm({
      title: m ? 'Editar meta de ahorro' : 'Nueva meta de ahorro', entity: 'metas',
      record: m || { frecuenciaDias: 15, proximaFecha: C.today(), activa: true, centro: (ahorro[0] || {}).id || '', cuenta: (cuentasActivas().find((c) => c.tipo !== 'Crédito') || {}).id || '' },
      canDelete: true, deleteMsg: '¿Eliminar esta meta? Los aportes ya registrados se conservan como movimientos.',
      fields: [
        { k: 'nombre', label: 'Nombre de la meta', required: true, full: true, attrs: 'maxlength="60" placeholder="Ej. Fondo de emergencia"' },
        { k: 'monto', label: 'Valor de cada aporte', type: 'money', required: true, attrs: 'inputmode="numeric"' },
        { k: 'frecuenciaDias', label: 'Frecuencia', type: 'select', options: [[7, 'Semanal'], [15, 'Quincenal'], [30, 'Mensual'], [60, 'Cada 2 meses'], [90, 'Trimestral']] },
        { k: 'proximaFecha', label: 'Próximo aporte (recordatorio)', type: 'date', required: true },
        { k: 'objetivo', label: 'Meta total (opcional)', type: 'money', attrs: 'inputmode="numeric"' },
        { k: 'centro', label: 'Centro de costo', type: 'select', options: centros().map((c) => [c.id, `${c.icono} ${c.nombre}`]) },
        { k: 'cuenta', label: 'Sale de', type: 'select', options: [['', '—'], ...cuentasActivas().map((c) => [c.id, c.nombre])] },
        { k: 'activa', label: 'Activa (recordarme)', type: 'checkbox', full: true, def: true },
      ],
    });
  }

  /** Consulta la tasa del dólar (TRM, mercado o IA) y la guarda en la cuenta. */
  async function actualizarTasa(cuenta, btn) {
    if (!cuenta) return;
    const txt = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Consultando…'; }
    try {
      const r = await api('fxRate', { moneda: cuenta.moneda || 'USD' });
      await saveEntity('cuentas', { ...cuenta, tasaCambio: r.tasa, tasaFecha: r.fecha || C.today(), tasaFuente: r.fuente || '' });
      toast(`1 US$ = ${money(r.tasa)} · ${r.fuente || 'actualizado'}`, 3500);
      render();
    } catch (e) {
      toast('No se pudo actualizar la tasa: ' + e.message, 4500);
      if (btn) { btn.disabled = false; btn.textContent = txt; }
    }
  }

  /** Centro "Préstamos" (lo crea si no existe), para que las cuotas no se mezclen con "Otros". */
  async function centroPrestamos() {
    const c = st.data.centros.find((x) => norm(x.nombre) === 'prestamos');
    if (c) return c.id;
    const saved = await saveEntity('centros', { nombre: 'Préstamos', icono: '🏦', color: '#eb6263', topeMensual: 0, esAhorro: false, activo: true, orden: 98 });
    return saved.id;
  }

  /** Centro "Comisiones bancarias" (lo crea si no existe). */
  async function centroComisiones() {
    const c = st.data.centros.find((x) => norm(x.nombre) === 'comisiones bancarias');
    if (c) return c.id;
    const saved = await saveEntity('centros', { nombre: 'Comisiones bancarias', icono: '🏦', color: '#9c9c9c', topeMensual: 0, esAhorro: false, activo: true, orden: 99 });
    return saved.id;
  }

  // ================= Contrato con las pantallas =================
  /**
   * Todo lo que una pantalla puede pedirle al núcleo. Cada js/fin-view-*.js recibe
   * este objeto y lo desestructura; `V` le da acceso a las otras pantallas.
   * Si agregas algo aquí, documéntalo: es la API interna de la app.
   */
  const APP = {
    CFG, C, CH, DEMO, S1, S2, esc, VIEWS, V, st, cfg, money, pct, parseMonto, numMonto, fmtMiles,
    milesInput, esUsdCuenta, tasaDe, moneyUsd, moneyCuenta, cap, dateLong, dateShort, monthName,
    monthShort, truthy, norm, toast, setSync, centros, centrosActivos, centrosById, cuentasById,
    cuentasActivas, tarjetasCredito, centroLabel, api, logout, start, normalizarData, go, render,
    mesRange, prevComparable, flujoLibreMes, tarjetasConEstado, metasEstado, prestamosEstado,
    prestamosVivos, evaluar, recos, status, descripcionesUsadas, nombresItems, autocomplete,
    itemRowHtml, deltaHtml, kpis, trasladoTitulo, movRow, topeRows, alertList, bindRows,
    metaStatus, exportCsv, exportItemsCsv, descargar, saveEntity, deleteEntity, guardarItems,
    itemsDe, openModal, closeModal, entityForm, openCentroForm, openCuentaForm, openMetaForm,
    actualizarTasa, centroPrestamos, centroComisiones,
    $: $,
  };

  const PANTALLAS = ['inicio', 'movimientos', 'indicadores', 'tarjetas', 'prestamos', 'ahorro', 'ajustes', 'movModal'];
  PANTALLAS.forEach((k) => {
    const crear = window.FinViews && window.FinViews[k];
    if (typeof crear !== 'function') throw new Error('Falta la pantalla "' + k + '": revisa los <script> de finanzas.html');
    V[k] = crear(APP);
  });


  // ================= Eventos globales =================
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });
  $('fab').addEventListener('click', () => V.movModal.open());
  $('logoutSide').addEventListener('click', () => logout());
  $('logoutTop').addEventListener('click', () => { if (confirm('¿Cerrar sesión?')) logout(); });
  window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (st.data && h !== st.view && VIEWS.some((v) => v.id === h)) go(h); });

  // Solo para pruebas del modo demo
  if (DEMO) window.__fin = { st, go, V, openCuentaForm, openMovModal: V.movModal.open, procesarFactura: V.movModal.procesarFactura, openAporte: V.ahorro.openAporte };

  if (DEMO) { $('demoBanner').classList.remove('hidden'); start(); } else initGoogle();
})();
