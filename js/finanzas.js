/* App de Finanzas Personales: interfaz. Depende de config.js, fin-calc.js, fin-charts.js, fin-demo.js */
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
    { id: 'movimientos', label: 'Movimientos', ico: '📋' },
    { id: 'indicadores', label: 'Indicadores', ico: '📊' },
    { id: 'tarjetas', label: 'Tarjetas', ico: '💳' },
    { id: 'ahorro', label: 'Ahorro', ico: '🐷' },
    { id: 'ajustes', label: 'Ajustes', ico: '⚙️' },
  ];

  // ================= Utilidades =================
  const cfg = () => (st.data && st.data.config) || { moneda: CFG.CURRENCY || 'COP', locale: CFG.LOCALE || 'es-CO', limiteUso: 30, diasAviso: 3 };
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
      browserNotify();
    } catch (e) {
      if (e.message === 'server_not_configured') $('loginError').textContent = 'El servidor no está configurado: revisa OWNER_EMAIL y CLIENT_ID en Apps Script.';
      else if (e.message !== 'unauthorized' && e.message !== 'no_token') $('loginError').textContent = 'Error: ' + e.message;
    }
  }

  // ================= Navegación =================
  function navHtml() {
    return VIEWS.map((v) => `<button class="navbtn ${st.view === v.id ? 'active' : ''}" data-go="${v.id}"><span class="ico">${v.ico}</span>${v.label}</button>`).join('');
  }
  function go(view) {
    st.view = view;
    if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
    $('sideNav').innerHTML = navHtml();
    $('bottomNav').innerHTML = navHtml();
    $('viewTitle').textContent = VIEWS.find((v) => v.id === view).label;
    render();
    window.scrollTo(0, 0);
  }
  function render() {
    CH.tooltip(null);
    ({ inicio: renderInicio, movimientos: renderMovimientos, indicadores: renderIndicadores, tarjetas: renderTarjetas, ahorro: renderAhorro, ajustes: renderAjustes })[st.view]();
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
      tarjetas: conTarjetas ? tarjetasConEstado() : [], metas: conTarjetas ? metasEstado() : [], fmt: money,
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
    const nIt = itemsDe(m.id).length;
    return `<div class="row" data-mov="${esc(m.id)}">
      <div class="ico" style="background:${esc(c.color || '#272c37')}33">${esc(c.icono || '•')}</div>
      <div class="body"><div class="title">${esc(m.descripcion || c.nombre || 'Movimiento')}</div>
        <div class="sub">${esc(c.nombre || 'Sin centro')} · ${esc(k.nombre || 'Sin cuenta')}${cuotas}${nIt ? ` · 🧾 ${nIt} ítem(s)` : ''}</div></div>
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
      if (m) openMovModal(m);
    }));
  }

  // ================= Vista: Inicio =================
  function renderInicio() {
    const hoy = C.today();
    const mesK = hoy.slice(0, 7);
    const r = mesRange(mesK);
    const prevK = C.addMonths(r.desde, -1, 1).slice(0, 7);
    const ev = evaluar(r.desde, r.hasta, prevComparable(r.desde, r.hasta, mesRange(prevK)));
    const tarjetas = tarjetasConEstado();
    const metas = metasEstado().sort((a, b) => a.proximaFecha.localeCompare(b.proximaFecha));
    const ultimos = st.data.movimientos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
    const nombre = ((st.data.user && st.data.user.name) || '').split(' ')[0];

    $('view').innerHTML = `
      <p class="muted" style="margin:0 0 14px">Hola${nombre ? ' ' + esc(nombre) : ''} 👋 · Resumen de <b>${monthName(mesK)}</b></p>
      ${kpis(ev.tot, ev.prev.tot, ev.prev.parcial)}
      ${saldosHtml()}
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><div class="card-head"><h2>Alertas y recomendaciones</h2><button class="btn sm ghost" data-go="indicadores">Ver más →</button></div>${alertList(recos(ev, true), 6)}</div>
        <div class="card"><div class="card-head"><h2>Centros de costo del mes</h2><button class="btn sm ghost" data-go="ajustes">Topes</button></div>${topeRows(ev.centros)}</div>
      </div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><div class="card-head"><h2>Tarjetas de crédito</h2><button class="btn sm ghost" data-go="tarjetas">Detalle →</button></div>
          ${tarjetas.length ? tarjetas.map((t) => `
            <div class="alert-item" style="align-items:center">
              <div style="flex:1;min-width:0"><b>${esc(t.nombre)}</b><div class="small muted">Disponible ${money(t.estado.disponible)} · gasto sugerido hasta ${money(t.estado.recomendado)}</div></div>
              ${status(t.estado.semaforo)}
            </div>`).join('') : '<div class="empty">Aún no tienes tarjetas de crédito. Agrégalas en Ajustes.</div>'}
        </div>
        <div class="card"><div class="card-head"><h2>Próximos ahorros</h2><button class="btn sm ghost" data-go="ahorro">Metas →</button></div>
          ${metas.length ? metas.slice(0, 4).map((m) => `
            <div class="alert-item" style="align-items:center">
              <div style="flex:1;min-width:0"><b>${esc(m.nombre)}</b><div class="small muted">${money(m.monto)} · ${m.vencida ? 'atrasado desde el ' + dateShort(m.proximaFecha) : m.hoyToca ? 'hoy' : 'el ' + dateShort(m.proximaFecha)}</div></div>
              ${metaStatus(m)}
            </div>`).join('') : '<div class="empty">Crea una meta de ahorro para recibir recordatorios.</div>'}
        </div>
      </div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h2>Ingresos vs. gastos (últimos 6 meses)</h2><div id="chart6m"></div></div>
        <div class="card"><div class="card-head"><h2>Últimos movimientos</h2><button class="btn sm ghost" data-go="movimientos">Todos →</button></div>
          <div class="list">${ultimos.length ? ultimos.map(movRow).join('') : '<div class="empty">Toca ＋ para registrar tu primer movimiento.</div>'}</div></div>
      </div>`;
    const desde6 = C.addMonths(r.desde, -5, 1);
    const s = C.serie(C.inRange(st.data.movimientos, desde6, r.hasta), desde6, r.hasta, centrosById(), 'mes');
    CH.bars($('chart6m'), {
      labels: s.puntos.map((p) => monthShort(p.clave)), fullLabels: s.puntos.map((p) => monthName(p.clave)),
      series: [{ name: 'Ingresos', color: S1, values: s.puntos.map((p) => p.ingresos) }, { name: 'Gastos', color: S2, values: s.puntos.map((p) => p.gastos) }],
      fmt: money, height: 230, title: 'Ingresos y gastos por mes',
    });
    bindRows($('view'));
    if ($('homeTraslado')) $('homeTraslado').addEventListener('click', () => openMovModal(null, { tipo: 'Transferencia' }));
  }

  function saldosHtml() {
    const ctas = cuentasActivas().filter((c) => c.tipo !== 'Crédito');
    if (!ctas.length) return '';
    return `<div class="card" style="margin-top:14px"><div class="card-head"><h2>Saldos en tus cuentas</h2><button class="btn sm ghost" id="homeTraslado">⇄ Traslado o retiro</button></div>
      <div class="chips">${ctas.map((c) => {
        const v = C.saldoCuenta(c, st.data.movimientos);
        const usd = esUsdCuenta(c);
        return `<span class="chip" style="cursor:default">${usd ? '🇺🇸' : c.tipo === 'Efectivo' ? '💵' : '🏦'} ${esc(c.nombre)}: <b class="num" style="color:${v < 0 ? '#ff8a8a' : 'inherit'}">${moneyCuenta(c, v)}</b>${usd ? ` <span class="muted">≈ ${money(C.aCop(c, v))}</span>` : ''}</span>`;
      }).join('')}
      <span class="chip" style="cursor:default;border-color:var(--accent)">Total: <b class="num">${money(C.sum(ctas, (c) => C.aCop(c, C.saldoCuenta(c, st.data.movimientos))))}</b></span></div></div>`;
  }

  function metaStatus(m) {
    if (m.vencida) return status('critico', 'Atrasado');
    if (m.hoyToca) return status('alerta', 'Hoy');
    if (m.diasParaAporte <= cfg().diasAviso) return status('alerta', `En ${m.diasParaAporte} d`);
    return status('bien', `En ${m.diasParaAporte} d`);
  }

  // ================= Vista: Movimientos =================
  function filtrarMovs() {
    const f = st.mov;
    const q = f.q.trim().toLowerCase();
    const ctas = cuentasById();
    return st.data.movimientos.filter((m) =>
      (!f.mes || m.fecha.slice(0, 7) === f.mes) &&
      (!f.tipo || m.tipo === f.tipo) && (!f.centro || m.centro === f.centro) && (!f.cuenta || m.cuenta === f.cuenta || m.cuentaDestino === f.cuenta) &&
      (!q || [m.descripcion, m.notas, centroLabel(m.centro), (ctas[m.cuenta] || {}).nombre, m.monto].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  function renderMovimientos() {
    const f = st.mov;
    $('view').innerHTML = `
      <div class="toolbar">
        <input type="search" id="fQ" placeholder="🔎 Buscar…" value="${esc(f.q)}" />
        <input type="month" id="fMes" value="${esc(f.mes)}" aria-label="Mes" />
        <button class="btn sm ${f.mes ? '' : 'primary'}" id="fTodo">Todo</button>
        <select id="fTipo" aria-label="Tipo"><option value="">Todos los tipos</option><option value="Ingreso" ${f.tipo === 'Ingreso' ? 'selected' : ''}>Ingresos</option><option value="Gasto" ${f.tipo === 'Gasto' ? 'selected' : ''}>Egresos</option><option value="Transferencia" ${f.tipo === 'Transferencia' ? 'selected' : ''}>Traslados</option></select>
        <select id="fCentro" aria-label="Centro"><option value="">Todos los centros</option>${centros().map((c) => `<option value="${esc(c.id)}" ${f.centro === c.id ? 'selected' : ''}>${esc(c.icono)} ${esc(c.nombre)}</option>`).join('')}</select>
        <select id="fCuenta" aria-label="Cuenta"><option value="">Todas las cuentas</option>${st.data.cuentas.map((c) => `<option value="${esc(c.id)}" ${f.cuenta === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
        <button class="btn sm" id="fCsv">⬇ CSV</button>
        <button class="btn sm" id="fCsvIt">⬇ CSV desglose</button>
      </div>
      <div id="movSummary" class="muted small" style="margin-bottom:8px"></div>
      <div class="card"><div class="list" id="movList"></div></div>`;
    const draw = () => {
      const list = filtrarMovs();
      const tot = C.totales(list, centrosById());
      $('movSummary').innerHTML = `${list.length} movimiento(s) · Ingresos <b class="num">${money(tot.ingresos)}</b> · Gastos <b class="num">${money(tot.gastos)}</b> · Ahorro <b class="num">${money(tot.ahorro)}</b>`;
      if (!list.length) { $('movList').innerHTML = '<div class="empty">No hay movimientos con estos filtros.</div>'; return; }
      let html = '', day = '';
      list.forEach((m) => {
        if (m.fecha !== day) {
          day = m.fecha;
          const neto = C.sum(list.filter((x) => x.fecha === day), (x) => (x.tipo === 'Ingreso' ? 1 : x.tipo === 'Gasto' ? -1 : 0) * x.monto);
          html += `<div class="day-head"><span>${dateLong(day)}</span><span class="num">${neto >= 0 ? '+' : '−'}${money(Math.abs(neto))}</span></div>`;
        }
        html += movRow(m);
      });
      $('movList').innerHTML = html;
      bindRows($('movList'));
    };
    draw();
    $('fQ').addEventListener('input', (e) => { f.q = e.target.value; draw(); });
    $('fMes').addEventListener('change', (e) => { f.mes = e.target.value; renderMovimientos(); });
    $('fTodo').addEventListener('click', () => { f.mes = ''; renderMovimientos(); });
    $('fTipo').addEventListener('change', (e) => { f.tipo = e.target.value; draw(); });
    $('fCentro').addEventListener('change', (e) => { f.centro = e.target.value; draw(); });
    $('fCuenta').addEventListener('change', (e) => { f.cuenta = e.target.value; draw(); });
    $('fCsv').addEventListener('click', () => exportCsv(filtrarMovs()));
    $('fCsvIt').addEventListener('click', () => exportItemsCsv(filtrarMovs()));
  }

  function exportCsv(list) {
    const cols = ['fecha', 'tipo', 'centro', 'cuenta', 'monto', 'cuotas', 'descripcion', 'notas', 'cuentaDestino', 'canal', 'montoDivisa', 'tasa'];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = list.map((m) => [m.fecha, m.tipo, (centrosById()[m.centro] || {}).nombre, (cuentasById()[m.cuenta] || {}).nombre, m.monto, m.cuotas, m.descripcion, m.notas, (cuentasById()[m.cuentaDestino] || {}).nombre, m.canal, m.montoDivisa || '', m.tasa || ''].map(q).join(';'));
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

  // ================= Vista: Indicadores =================
  const PRESETS = [['hoy', 'Día'], ['7d', '7 días'], ['15d', '15 días'], ['30d', '30 días'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año'], ['rango', 'Personalizado']];

  function rangoIndicadores() {
    const { preset, offset } = st.ind;
    const hoy = C.today();
    if (preset === 'hoy') { const d = C.addDays(hoy, offset); return { desde: d, hasta: d, prev: { desde: C.addDays(d, -1), hasta: C.addDays(d, -1) }, label: dateLong(d) }; }
    if (/^\d+d$/.test(preset)) {
      const n = parseInt(preset, 10);
      const hasta = C.addDays(hoy, offset * n), desde = C.addDays(hasta, -(n - 1));
      return { desde, hasta, prev: C.rangoAnterior(desde, hasta), label: `${dateShort(desde)} – ${dateShort(hasta)}` };
    }
    if (preset === 'semana') {
      const desde = C.addDays(C.startOfWeek(hoy), offset * 7), hasta = C.addDays(desde, 6);
      return { desde, hasta, prev: C.rangoAnterior(desde, hasta), label: `Semana del ${dateShort(desde)} al ${dateShort(hasta)}` };
    }
    if (preset === 'mes') {
      const k = C.addMonths(hoy.slice(0, 8) + '01', offset, 1).slice(0, 7);
      const r = mesRange(k);
      return { ...r, prev: mesRange(C.addMonths(r.desde, -1, 1).slice(0, 7)), label: monthName(k) };
    }
    if (preset === 'anio') {
      const y = Number(hoy.slice(0, 4)) + offset;
      return { desde: `${y}-01-01`, hasta: `${y}-12-31`, prev: { desde: `${y - 1}-01-01`, hasta: `${y - 1}-12-31` }, label: String(y) };
    }
    const desde = st.ind.desde <= st.ind.hasta ? st.ind.desde : st.ind.hasta;
    const hasta = st.ind.desde <= st.ind.hasta ? st.ind.hasta : st.ind.desde;
    return { desde, hasta, prev: C.rangoAnterior(desde, hasta), label: `${dateShort(desde)} – ${dateShort(hasta)}` };
  }

  function bucketLabel(clave, gran) {
    if (gran === 'mes') return monthShort(clave.slice(0, 7));
    if (gran === 'semana') return dateShort(clave);
    return String(Number(clave.slice(8, 10)));
  }

  function renderIndicadores() {
    const r = rangoIndicadores();
    const ev = evaluar(r.desde, r.hasta, (st.ind.preset === 'mes' || st.ind.preset === 'anio') ? prevComparable(r.desde, r.hasta, r.prev) : r.prev);
    const byId = centrosById();
    const gastosMov = ev.movs.filter((m) => m.tipo === 'Gasto' && !truthy((byId[m.centro] || {}).esAhorro));
    const mayor = gastosMov.slice().sort((a, b) => b.monto - a.monto)[0];
    const hoy = C.today();
    const diasTrans = r.hasta < hoy ? ev.dias : Math.max(1, Math.min(ev.dias, C.diffDays(r.desde, hoy) + 1));
    const promDiario = ev.tot.gastos / diasTrans;
    const canNav = st.ind.preset !== 'rango';
    const totGA = ev.tot.gastos + ev.tot.ahorro;
    // Desglose de facturas: el detalle línea por línea de lo que se compró.
    const itemsRango = C.inRange(st.data.items || [], r.desde, r.hasta);
    const itGasto = C.porItem(itemsRango.filter((x) => x.tipo === 'Gasto'), { soloPositivos: true });
    const itIngreso = C.porItem(itemsRango.filter((x) => x.tipo === 'Ingreso'), { soloPositivos: true });
    const totIt = C.sum(itGasto, (x) => x.total);
    const nDocs = Object.keys(itemsRango.reduce((a, x) => { a[x.movId] = 1; return a; }, {})).length;

    $('view').innerHTML = `
      <div class="chips" id="presetChips" style="margin-bottom:12px">${PRESETS.map(([k, l]) => `<button class="chip ${st.ind.preset === k ? 'on' : ''}" data-preset="${k}">${l}</button>`).join('')}</div>
      <div class="toolbar">
        ${canNav ? '<button class="btn sm" id="indPrev" aria-label="Periodo anterior">◀</button>' : ''}
        <b style="flex:1 1 auto">${esc(r.label)}</b>
        ${canNav ? `<button class="btn sm" id="indNext" aria-label="Periodo siguiente" ${st.ind.offset >= 0 ? 'disabled' : ''}>▶</button>` : ''}
        ${st.ind.preset === 'rango' ? `<input type="date" id="indDesde" value="${r.desde}" aria-label="Desde" /><span class="muted">a</span><input type="date" id="indHasta" value="${r.hasta}" aria-label="Hasta" />` : ''}
      </div>
      ${kpis(ev.tot, ev.prev.tot, ev.prev.parcial)}
      <div class="kpis" style="margin-top:12px">
        <div class="card kpi"><div class="label">📅 Gasto promedio diario</div><div class="value num">${money(promDiario)}</div></div>
        <div class="card kpi"><div class="label">🧾 Movimientos</div><div class="value num">${ev.tot.n}</div></div>
        <div class="card kpi"><div class="label">🔝 Mayor gasto</div><div class="value num">${mayor ? money(mayor.monto) : '—'}</div><div class="delta">${mayor ? esc(mayor.descripcion || centroLabel(mayor.centro)) : ''}</div></div>
        <div class="card kpi"><div class="label">⚖️ Gastos / ingresos</div><div class="value num">${ev.tot.ingresos ? pct(ev.tot.gastos / ev.tot.ingresos) : '—'}</div></div>
      </div>

      <div class="card" style="margin-top:14px"><h2>Evolución ${st.ind.preset === 'hoy' ? '(últimos 14 días)' : ''}</h2><div id="chartTrend"></div></div>

      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h2>Recomendaciones</h2>${alertList(recos(ev, r.hasta >= hoy))}</div>
        <div class="card"><h2>Gastos vs. topes por centro</h2>${topeRows(ev.centros)}<p class="small muted">El tope mensual se ajusta a la duración del periodo (${ev.dias} día${ev.dias > 1 ? 's' : ''}).</p></div>
      </div>

      <div class="card" style="margin-top:14px"><h2>Ingresos y egresos por centro de costo</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Centro</th><th class="num">Ingresos</th><th class="num">Egresos</th><th class="num">Neto</th><th class="num">% del egreso</th><th class="num">Egreso periodo anterior</th></tr></thead>
          <tbody>${ev.centros.length ? ev.centros.slice().sort((a, b) => b.gastos - a.gastos).map((c) => {
            const p = (ev.prev.centros.find((x) => x.id === c.id) || { gastos: 0 }).gastos;
            return `<tr><td>${esc(c.icono)} ${esc(c.nombre)}</td><td class="num">${money(c.ingresos)}</td><td class="num">${money(c.gastos)}</td>
              <td class="num" style="color:${c.neto < 0 ? '#ff8a8a' : '#7fb8f5'}">${money(c.neto)}</td><td class="num">${totGA ? pct(c.gastos / totGA) : '—'}</td>
              <td class="num">${money(p)} ${p || c.gastos ? `<span class="small" style="color:${c.gastos > p ? '#ff8a8a' : c.gastos < p ? '#6ee07f' : 'var(--muted)'}">${c.gastos > p ? '▲' : c.gastos < p ? '▼' : '→'}</span>` : ''}</td></tr>`;
          }).join('') : '<tr><td colspan="6" class="empty">Sin movimientos</td></tr>'}</tbody>
        </table></div>
      </div>

      <div class="card" style="margin-top:14px">
        <div class="card-head"><h2>🧾 En qué exactamente se va el dinero</h2><span class="small muted">${itemsRango.length} ítem(s) de ${nDocs} documento(s)</span></div>
        ${itGasto.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Concepto</th><th>Centro</th><th class="num">Veces</th><th class="num">Cant.</th><th class="num">Total</th><th class="num">% del desglose</th></tr></thead>
            <tbody>${itGasto.slice(0, 25).map((x) => `<tr><td>${esc(x.nombre)}</td><td class="small muted">${esc(centroLabel(x.centro))}</td><td class="num">${x.veces}</td><td class="num">${fmtMiles(x.cantidad)}</td><td class="num">${money(x.total)}</td><td class="num">${totIt ? pct(x.total / totIt) : '—'}</td></tr>`).join('')}</tbody>
          </table></div>
          <h3 style="margin:16px 0 8px;font-size:.95rem">Lo que más te cuesta</h3><div id="chartItems"></div>`
        : '<div class="empty">Todavía no hay desglose en este periodo. Escanea una factura con 📷 o escribe los ítems al registrar un movimiento: así sabrás en qué exactamente se te va el dinero.</div>'}
        ${itIngreso.length ? `<h3 style="margin:18px 0 8px;font-size:.95rem">De dónde viene el dinero</h3>
          <div class="table-wrap"><table><thead><tr><th>Concepto</th><th class="num">Veces</th><th class="num">Total</th></tr></thead>
          <tbody>${itIngreso.slice(0, 15).map((x) => `<tr><td>${esc(x.nombre)}</td><td class="num">${x.veces}</td><td class="num">${money(x.total)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>

      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h2>Egresos por centro</h2><div id="chartCentros"></div></div>
        <div class="card"><h2>Egresos por medio de pago</h2><div id="chartCuentas"></div></div>
      </div>

      <h2 class="section-title">Comparar periodos</h2>
      <div class="card" id="cmpCard"></div>`;

    let sd = r.desde;
    if (st.ind.preset === 'hoy') sd = C.addDays(r.hasta, -13);
    const s = C.serie(C.inRange(st.data.movimientos, sd, r.hasta), sd, r.hasta, byId);
    CH.bars($('chartTrend'), {
      labels: s.puntos.map((p) => bucketLabel(p.clave, s.gran)),
      fullLabels: s.puntos.map((p) => (s.gran === 'mes' ? monthName(p.clave.slice(0, 7)) : s.gran === 'semana' ? 'Semana del ' + dateShort(p.clave) : dateLong(p.clave))),
      series: [{ name: 'Ingresos', color: S1, values: s.puntos.map((p) => p.ingresos) }, { name: 'Gastos', color: S2, values: s.puntos.map((p) => p.gastos) }],
      fmt: money, title: 'Ingresos y gastos',
    });
    CH.hbars($('chartCentros'), ev.centros.filter((c) => c.gastos > 0).sort((a, b) => b.gastos - a.gastos)
      .map((c) => ({ label: `${c.icono || ''} ${c.nombre}`, value: c.gastos, color: S1, extra: totGA ? pct(c.gastos / totGA) : '' })), { fmt: money });
    CH.hbars($('chartCuentas'), C.porCuenta(ev.movs, st.data.cuentas).filter((c) => c.gastos > 0).sort((a, b) => b.gastos - a.gastos)
      .map((c) => ({ label: c.nombre, value: c.gastos, color: S1, extra: c.tipo })), { fmt: money });
    if ($('chartItems')) CH.hbars($('chartItems'), itGasto.slice(0, 12).map((x) => ({ label: x.nombre, value: x.total, color: S2, extra: `${x.veces}×` })), { fmt: money });

    renderComparar();

    $('presetChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      st.ind.preset = b.dataset.preset; st.ind.offset = 0; renderIndicadores();
    });
    if (canNav) {
      $('indPrev').addEventListener('click', () => { st.ind.offset--; renderIndicadores(); });
      $('indNext').addEventListener('click', () => { if (st.ind.offset < 0) { st.ind.offset++; renderIndicadores(); } });
    } else {
      $('indDesde').addEventListener('change', (e) => { if (e.target.value) { st.ind.desde = e.target.value; renderIndicadores(); } });
      $('indHasta').addEventListener('change', (e) => { if (e.target.value) { st.ind.hasta = e.target.value; renderIndicadores(); } });
    }
  }

  function cmpRange(modo, v) {
    if (modo === 'dias') return { desde: v, hasta: v, label: dateShort(v) };
    if (modo === 'meses') return { ...mesRange(v), label: monthName(v) };
    return { desde: `${v}-01-01`, hasta: `${v}-12-31`, label: String(v) };
  }

  function renderComparar() {
    const c = st.cmp;
    const hoy = C.today();
    const inputType = c.modo === 'dias' ? 'date' : c.modo === 'meses' ? 'month' : 'number';
    const A = cmpRange(c.modo, c.a), B = cmpRange(c.modo, c.b);
    const ea = evaluar(A.desde, A.hasta), eb = evaluar(B.desde, B.hasta);
    const rows = [['Ingresos', 'ingresos'], ['Gastos', 'gastos', true], ['Ahorro', 'ahorro'], ['Disponible', 'balance']];
    const ids = Array.from(new Set([...ea.centros, ...eb.centros].filter((x) => x.gastos > 0).map((x) => x.id)));
    const byId = centrosById();
    const g = (ev, id) => (ev.centros.find((x) => x.id === id) || { gastos: 0 }).gastos;
    const diffCell = (a, b, invert) => {
      const d = a - b;
      const good = invert ? d <= 0 : d >= 0;
      return `<td class="num" style="color:${d === 0 ? 'var(--muted)' : good ? '#6ee07f' : '#ff8a8a'}">${d >= 0 ? '+' : '−'}${money(Math.abs(d))}</td><td class="num muted">${b ? (d >= 0 ? '+' : '−') + pct(Math.abs(d / b)) : '—'}</td>`;
    };
    const yrAttr = inputType === 'number' ? 'min="2000" max="2100" style="width:100px"' : '';

    $('cmpCard').innerHTML = `
      <div class="toolbar">
        <div class="seg" id="cmpModo">${[['dias', 'Días'], ['meses', 'Meses'], ['anios', 'Años']].map(([k, l]) => `<button class="${c.modo === k ? 'on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>
        <label class="f" style="flex-direction:row;align-items:center"><i class="dot" style="background:${S1}"></i>A <input type="${inputType}" id="cmpA" value="${esc(c.a)}" ${yrAttr}/></label>
        <label class="f" style="flex-direction:row;align-items:center"><i class="dot" style="background:${S2}"></i>B <input type="${inputType}" id="cmpB" value="${esc(c.b)}" ${yrAttr}/></label>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th></th><th class="num">A · ${esc(A.label)}</th><th class="num">B · ${esc(B.label)}</th><th class="num">Diferencia</th><th class="num">%</th></tr></thead>
        <tbody>
          ${rows.map(([l, k, inv]) => `<tr><td><b>${l}</b></td><td class="num">${money(ea.tot[k])}</td><td class="num">${money(eb.tot[k])}</td>${diffCell(ea.tot[k], eb.tot[k], inv)}</tr>`).join('')}
          ${ids.map((id) => `<tr><td>${esc((byId[id] || {}).icono || '')} ${esc((byId[id] || {}).nombre || '')}</td><td class="num">${money(g(ea, id))}</td><td class="num">${money(g(eb, id))}</td>${diffCell(g(ea, id), g(eb, id), true)}</tr>`).join('')}
        </tbody>
      </table></div>
      <h3 style="margin-top:18px">Egresos por centro: A vs. B</h3><div id="cmpChart"></div>
      ${c.modo === 'anios' ? '<h3 style="margin-top:18px">Gastos mes a mes: A vs. B</h3><div id="cmpYear"></div>' : ''}`;

    CH.bars($('cmpChart'), {
      labels: ids.map((id) => (byId[id] || {}).icono || '•'), fullLabels: ids.map((id) => (byId[id] || {}).nombre || ''),
      series: [{ name: 'A · ' + A.label, color: S1, values: ids.map((id) => g(ea, id)) }, { name: 'B · ' + B.label, color: S2, values: ids.map((id) => g(eb, id)) }],
      fmt: money, height: 220, title: 'Comparación por centro',
    });
    if (c.modo === 'anios') {
      const sa = C.serie(ea.movs, A.desde, A.hasta, byId, 'mes'), sb = C.serie(eb.movs, B.desde, B.hasta, byId, 'mes');
      CH.bars($('cmpYear'), {
        labels: sa.puntos.map((p) => monthShort(p.clave.slice(0, 7))),
        series: [{ name: 'A · ' + A.label, color: S1, values: sa.puntos.map((p) => p.gastos) }, { name: 'B · ' + B.label, color: S2, values: sb.puntos.map((p) => p.gastos) }],
        fmt: money, height: 220, title: 'Comparación mensual',
      });
    }
    $('cmpModo').addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      c.modo = b.dataset.m;
      if (c.modo === 'dias') { c.a = hoy; c.b = C.addDays(hoy, -7); }
      else if (c.modo === 'meses') { c.a = hoy.slice(0, 7); c.b = C.addMonths(hoy.slice(0, 8) + '01', -1, 1).slice(0, 7); }
      else { c.a = hoy.slice(0, 4); c.b = String(Number(hoy.slice(0, 4)) - 1); }
      renderComparar();
    });
    $('cmpA').addEventListener('change', (e) => { if (e.target.value) { c.a = e.target.value; renderComparar(); } });
    $('cmpB').addEventListener('change', (e) => { if (e.target.value) { c.b = e.target.value; renderComparar(); } });
  }

  // ================= Vista: Tarjetas =================
  function renderTarjetas() {
    const tarjetas = tarjetasConEstado();
    const otras = cuentasActivas().filter((c) => c.tipo !== 'Crédito');
    const mes = mesRange(C.today().slice(0, 7));
    const movMes = C.inRange(st.data.movimientos, mes.desde, mes.hasta);
    const flujo = flujoLibreMes();

    $('view').innerHTML = `
      <div class="toolbar"><p class="muted small" style="margin:0;flex:1 1 260px">El semáforo combina tu cupo disponible, un uso sano del ${cfg().limiteUso}% del cupo${flujo !== undefined ? ` y tu flujo libre del mes (${money(flujo)})` : ''}. Se asume que pagas cada cuota en su fecha.</p>
        <button class="btn primary sm" id="addCard">＋ Agregar tarjeta o cuenta</button></div>
      ${tarjetas.length ? '' : '<div class="card empty">No tienes tarjetas de crédito registradas. Agrega una con su cupo, fecha de corte y de pago.</div>'}
      <div class="grid g2">${tarjetas.map((t) => {
        const e = t.estado;
        const usoCls = e.uso >= 0.7 ? 'crit' : e.uso >= cfg().limiteUso / 100 ? 'warn' : 'good';
        return `<div class="card">
          <div class="cc" style="--cc:${esc(t.color || '#338ced')}">
            <div class="card-head" style="margin:0;align-items:flex-start"><div><div class="cc-name">${esc(t.nombre)}</div><div class="cc-type">Crédito · corte día ${t.diaCorte} · pago día ${t.diaPago}</div></div>${status(e.semaforo)}</div>
            <div class="cc-big num">${money(e.disponible)}</div><div class="cc-type">disponible de ${money(e.cupo)}</div>
          </div>
          <p style="margin:12px 0 8px">${esc(e.mensaje)}</p>
          <div class="bar" title="Uso del cupo"><span class="${usoCls}" style="width:${Math.min(100, e.uso * 100).toFixed(1)}%"></span></div>
          <div class="small muted" style="margin-top:4px">Usas el ${pct(e.uso)} del cupo · deuda ${money(e.deuda)}</div>
          <div class="facts">
            <div><div class="k">Puedes gastar hasta</div><b class="num">${money(e.recomendado)}</b></div>
            <div><div class="k">Próximo pago</div><b class="num">${money(e.valorProximoPago)}</b><div class="small muted">${dateShort(e.proximoPago)} · en ${e.diasAlPago} d</div></div>
            <div><div class="k">Próximo corte</div><b>${dateShort(e.proximoCorte)}</b><div class="small muted">en ${e.diasAlCorte} día(s)</div></div>
            <div><div class="k">Mejor día para comprar</div><b>${dateShort(e.mejorDia)}</b><div class="small muted">~${e.diasFinanciacionMejor} días para pagar</div></div>
            <div><div class="k">Intereses por pagar</div><b class="num">${money(e.interesesPendientes)}</b><div class="small muted">${t.tasaEA || 0}% E.A. = ${(C.tasaMensual(t.tasaEA) * 100).toFixed(2)}% mensual</div></div>
            <div><div class="k">Cuota de manejo</div><b class="num">${money(t.cuotaManejo)}</b><div class="small muted">mensual</div></div>
          </div>
          <details><summary>Cuotas pendientes (${e.cuotasPendientes.length}) y compromisos por mes</summary>
            <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Mes</th><th class="num">A pagar en cuotas</th></tr></thead>
              <tbody>${e.comprometidoPorMes.slice(0, 12).map((x) => `<tr><td>${monthName(x.mes)}</td><td class="num">${money(x.total)}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">Sin cuotas pendientes</td></tr>'}</tbody></table></div>
            <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Fecha</th><th>Compra</th><th class="num">Cuota</th><th class="num">Interés</th></tr></thead>
              <tbody>${e.cuotasPendientes.slice(0, 40).map((q) => `<tr><td>${dateShort(q.fecha)}</td><td>${esc(q.descripcion || '')} <span class="muted small">(${q.numero})</span></td><td class="num">${money(q.cuota)}</td><td class="num">${money(q.interes)}</td></tr>`).join('')}</tbody></table></div>
          </details>
          <div class="btn-row" style="margin-top:12px"><button class="btn sm" data-edit-cuenta="${esc(t.id)}">Editar tarjeta</button></div>
        </div>`;
      }).join('')}</div>
      <div class="toolbar" style="margin-top:26px"><h2 style="margin:0;flex:1;font-size:1.05rem">Débito y efectivo</h2><button class="btn sm" id="addTraslado">⇄ Nuevo traslado o retiro</button></div>
      <div class="grid g3">${otras.map((k) => {
        const ms = movMes.filter((m) => m.cuenta === k.id || m.cuentaDestino === k.id);
        const comMes = C.sum(movMes.filter((m) => m.refId && m.cuenta === k.id), (m) => m.monto);
        const retiros = movMes.filter((m) => m.tipo === 'Transferencia' && m.cuenta === k.id && C.CANALES_RETIRO.indexOf(m.canal) >= 0).length;
        const saldo = C.saldoCuenta(k, st.data.movimientos);
        const enK = (arr) => moneyCuenta(k, C.sum(arr, (x) => C.montoEnCuenta(x, k)));
        return `<div class="card"><div class="card-head"><div><b>${esc(k.nombre)}</b><div class="small muted">${esc(k.tipo)}${esUsdCuenta(k) ? ' · dólares' : ''}</div></div><button class="btn sm ghost" data-edit-cuenta="${esc(k.id)}">Editar</button></div>
          <div class="k small muted">Saldo actual</div><div class="num" style="font-size:1.4rem;font-weight:700;color:${saldo < 0 ? '#ff8a8a' : 'inherit'}">${moneyCuenta(k, saldo)}</div>
          ${esUsdCuenta(k) ? `<div class="fx-row"><span>≈ <b class="num">${tasaDe(k) ? money(C.aCop(k, saldo)) : '—'}</b></span>
            <button class="btn sm" data-fx="${esc(k.id)}">🤖 Actualizar equivalente</button>
            <span class="small muted">${tasaDe(k) ? `1 US$ = ${money(tasaDe(k))}${k.tasaFecha ? ' · ' + dateShort(k.tasaFecha) : ''}${k.tasaFuente ? ' · ' + esc(k.tasaFuente) : ''}` : 'Sin tasa de cambio todavía'}</span></div>` : ''}
          <div class="facts"><div><div class="k">Ingresos del mes</div><b class="num">${enK(ms.filter((m) => m.tipo === 'Ingreso' && m.cuenta === k.id))}</b></div>
          <div><div class="k">Egresos del mes</div><b class="num">${enK(ms.filter((m) => m.tipo === 'Gasto' && m.cuenta === k.id))}</b></div>
          <div><div class="k">Traslados recibidos</div><b class="num">${enK(ms.filter((m) => m.tipo === 'Transferencia' && m.cuentaDestino === k.id))}</b></div>
          <div><div class="k">Traslados enviados</div><b class="num">${enK(ms.filter((m) => m.tipo === 'Transferencia' && m.cuenta === k.id))}</b></div>
          ${k.tipo === 'Débito' ? `<div><div class="k">Retiros del mes</div><b>${retiros}${Number(k.retirosGratisMes) ? ` de ${k.retirosGratisMes} gratis` : ''}</b></div>
          <div><div class="k">Comisiones del mes</div><b class="num">${money(comMes)}</b></div>` : ''}</div>
          ${Number(k.saldoInicial) || ms.length ? '' : '<p class="small muted" style="margin:10px 0 0">Tip: pon el saldo inicial en Editar para ver tu saldo real.</p>'}</div>`;
      }).join('') || '<div class="card empty">Sin cuentas de débito o efectivo.</div>'}</div>`;

    $('addCard').addEventListener('click', () => openCuentaForm());
    $('addTraslado').addEventListener('click', () => openMovModal(null, { tipo: 'Transferencia' }));
    $('view').querySelectorAll('[data-edit-cuenta]').forEach((b) => b.addEventListener('click', () => openCuentaForm(st.data.cuentas.find((c) => c.id === b.dataset.editCuenta))));
    $('view').querySelectorAll('[data-fx]').forEach((b) => b.addEventListener('click', () => actualizarTasa(st.data.cuentas.find((c) => c.id === b.dataset.fx), b)));
  }

  // ================= Vista: Ahorro =================
  function renderAhorro() {
    const byId = centrosById();
    const ahorroMovs = st.data.movimientos.filter((m) => m.tipo === 'Gasto' && truthy((byId[m.centro] || {}).esAhorro));
    const total = C.sum(ahorroMovs, (m) => m.monto);
    const mes = C.today().slice(0, 7);
    const delMes = C.sum(ahorroMovs.filter((m) => m.fecha.slice(0, 7) === mes), (m) => m.monto);
    const metas = metasEstado();
    const frecTxt = (d) => ({ 7: 'cada semana', 15: 'cada quincena', 30: 'cada mes', 60: 'cada 2 meses', 90: 'cada trimestre' }[d] || `cada ${d} días`);

    $('view').innerHTML = `
      <div class="kpis">
        <div class="card kpi"><div class="label">🐷 Total ahorrado</div><div class="value num">${money(total)}</div></div>
        <div class="card kpi"><div class="label">Ahorro de este mes</div><div class="value num">${money(delMes)}</div></div>
        <div class="card kpi"><div class="label">Metas activas</div><div class="value num">${metas.length}</div></div>
      </div>
      <div class="toolbar" style="margin-top:16px"><p class="muted small" style="margin:0;flex:1 1 260px">Te recordamos cada aporte por correo y aquí mismo. Al registrarlo se guarda como movimiento en el centro de ahorro.</p>
        <button class="btn primary sm" id="addMeta">＋ Nueva meta de ahorro</button></div>
      <div class="grid g2">${metas.map((m) => `
        <div class="card">
          <div class="card-head"><div><b>${esc(m.nombre)}</b><div class="small muted">${money(m.monto)} ${frecTxt(m.frecuenciaDias)}</div></div>${metaStatus(m)}</div>
          ${m.objetivo ? `<div class="bar"><span class="good" style="width:${Math.min(100, m.progreso * 100).toFixed(1)}%"></span></div>
            <div class="small muted" style="margin-top:4px">${money(m.acumulado)} de ${money(m.objetivo)} (${pct(m.progreso)})${m.progreso < 1 && m.monto ? ` · faltan ~${Math.ceil((m.objetivo - m.acumulado) / m.monto)} aportes` : ' 🎉'}</div>`
            : `<div class="small muted">Acumulado: ${money(m.acumulado)} en ${m.nAportes} aporte(s)</div>`}
          <p class="small" style="margin:10px 0">Próximo aporte: <b>${dateLong(m.proximaFecha)}</b></p>
          <div class="btn-row"><button class="btn primary sm" data-aporte="${esc(m.id)}">✓ Registrar aporte</button><button class="btn sm" data-edit-meta="${esc(m.id)}">Editar</button></div>
        </div>`).join('') || '<div class="card empty">Aún no tienes metas. Crea una, por ejemplo: "Fondo de emergencia, $200.000 cada quincena".</div>'}</div>`;

    $('addMeta').addEventListener('click', () => openMetaForm());
    $('view').querySelectorAll('[data-edit-meta]').forEach((b) => b.addEventListener('click', () => openMetaForm(st.data.metas.find((x) => x.id === b.dataset.editMeta))));
    $('view').querySelectorAll('[data-aporte]').forEach((b) => b.addEventListener('click', () => openAporte(st.data.metas.find((x) => x.id === b.dataset.aporte))));
  }

  function openAporte(meta) {
    const ahorroCentro = meta.centro || (st.data.centros.find((c) => truthy(c.esAhorro)) || {}).id || '';
    openModal({
      title: 'Registrar aporte',
      body: `<p style="margin:0">Meta: <b>${esc(meta.nombre)}</b></p>
        <input class="amount-input num" id="apMonto" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmtMiles(meta.monto || ''))}" aria-label="Valor" />
        <div class="form-grid"><label class="f">Fecha<input type="date" id="apFecha" value="${C.today()}" /></label>
        <label class="f">Sale de<select id="apCuenta"><option value="">—</option>${cuentasActivas().map((c) => `<option value="${esc(c.id)}" ${c.id === meta.cuenta ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label></div>
        <p class="small muted" style="margin:0">El próximo recordatorio pasará al ${dateLong(C.siguienteFechaMeta(meta))}.</p>`,
      foot: '<button class="btn" id="apCancel">Cancelar</button><button class="btn primary" id="apSave">Guardar aporte</button>',
      onMount: () => {
        milesInput($('apMonto'));
        $('apCancel').addEventListener('click', closeModal);
        $('apSave').addEventListener('click', async (e) => {
          const monto = numMonto($('apMonto').value);
          if (!(monto > 0)) return toast('Escribe un valor mayor a 0');
          e.target.disabled = true;
          try {
            await saveEntity('movimientos', { fecha: $('apFecha').value || C.today(), tipo: 'Gasto', centro: ahorroCentro, cuenta: $('apCuenta').value, monto, cuotas: 1, descripcion: 'Ahorro: ' + meta.nombre, notas: '', metaId: meta.id });
            await saveEntity('metas', { ...meta, proximaFecha: C.siguienteFechaMeta(meta) });
            closeModal(); toast('🐷 Aporte registrado. ¡Bien hecho!'); render();
          } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
        });
      },
    });
  }

  // ================= Vista: Ajustes =================
  function renderAjustes() {
    const c = cfg();
    const ia = st.data.ia || {};
    $('view').innerHTML = `
      <div class="grid g2">
        <div class="card"><div class="card-head"><h2>Centros de costo</h2><button class="btn sm primary" id="addCentro">＋ Nuevo</button></div>
          <div class="list">${centros().map((x) => `<div class="row" data-centro="${esc(x.id)}"><div class="ico" style="background:${esc(x.color || '#272c37')}33">${esc(x.icono || '•')}</div>
            <div class="body"><div class="title">${esc(x.nombre)} ${x.activo === false ? '<span class="small muted">(inactivo)</span>' : ''}</div>
            <div class="sub">${x.topeMensual ? 'Tope mensual ' + money(x.topeMensual) : 'Sin tope'}${truthy(x.esAhorro) ? ' · cuenta como ahorro' : ''}</div></div><span class="muted">›</span></div>`).join('')}</div></div>
        <div class="card"><div class="card-head"><h2>Cuentas y tarjetas</h2><button class="btn sm primary" id="addCuenta">＋ Nueva</button></div>
          <div class="list">${st.data.cuentas.map((x) => `<div class="row" data-cuenta="${esc(x.id)}"><div class="ico">${x.tipo === 'Crédito' ? '💳' : x.tipo === 'Débito' ? '🏦' : '💵'}</div>
            <div class="body"><div class="title">${esc(x.nombre)} ${x.activa === false ? '<span class="small muted">(inactiva)</span>' : ''}</div>
            <div class="sub">${esc(x.tipo)}${x.tipo === 'Crédito' ? ` · cupo ${money(x.cupo)} · corte ${x.diaCorte} · pago ${x.diaPago}` : ''}</div></div><span class="muted">›</span></div>`).join('')}</div></div>
      </div>
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><h2>Preferencias y recordatorios</h2>
          <div class="form-grid">
            <label class="f">Moneda<select id="pMoneda">${['COP', 'USD', 'EUR', 'MXN', 'PEN', 'CLP', 'ARS'].map((m) => `<option ${c.moneda === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
            <label class="f">Uso sano del cupo (%)<input type="number" id="pUso" min="5" max="100" value="${esc(c.limiteUso)}" /></label>
            <label class="f">Avisar con (días de anticipación)<input type="number" id="pAviso" min="0" max="15" value="${esc(c.diasAviso)}" /></label>
            <label class="check full"><input type="checkbox" id="pEmail" ${truthy(c.emailAlertas) ? 'checked' : ''}/> Enviarme recordatorios por correo cada día a las 7 a.m. (solo si hay algo pendiente)</label>
          </div>
          <div class="btn-row" style="margin-top:14px"><button class="btn primary" id="pSave">Guardar</button><button class="btn" id="pTest">📧 Correo de prueba</button><button class="btn" id="pNotif">🔔 Notificaciones del navegador</button></div>
        </div>
        <div class="card"><h2>Lector de facturas con IA</h2>
          <p>${ia.configurada ? status('bien', 'Activo') + ` <span class="muted small">Proveedor: ${esc(ia.proveedor)}</span>` : status('alerta', 'Sin configurar')}</p>
          <p class="small muted">Toma una foto de una factura, recibo o desprendible de nómina desde el botón ＋ → "Escanear". La IA llena el formulario y tú validas antes de guardar.
          ${ia.configurada ? '' : 'Para activarlo agrega <code>AI_PROVIDER</code> = <code>openai</code> y tu clave <code>OPENAI_API_KEY</code> en las Propiedades del script de Apps Script. Mira el README.'}</p>
          <h2 style="margin-top:18px">Datos</h2>
          <div class="btn-row"><button class="btn" id="dCsv">⬇ Exportar movimientos (CSV)</button><button class="btn" id="dReload">↻ Recargar</button><button class="btn danger" id="dLogout">↩ Cerrar sesión</button></div>
        </div>
      </div>`;

    $('addCentro').addEventListener('click', () => openCentroForm());
    $('addCuenta').addEventListener('click', () => openCuentaForm());
    $('view').querySelectorAll('[data-centro]').forEach((r) => r.addEventListener('click', () => openCentroForm(st.data.centros.find((x) => x.id === r.dataset.centro))));
    $('view').querySelectorAll('[data-cuenta]').forEach((r) => r.addEventListener('click', () => openCuentaForm(st.data.cuentas.find((x) => x.id === r.dataset.cuenta))));
    $('pSave').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        st.data.config = await api('saveConfig', { config: { moneda: $('pMoneda').value, limiteUso: Number($('pUso').value) || 30, diasAviso: Number($('pAviso').value) || 0, emailAlertas: $('pEmail').checked } });
        toast('✓ Preferencias guardadas');
        renderAjustes();
      } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
    });
    $('pTest').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { const r = await api('testAlerts'); toast(r.enviado ? `📧 Correo enviado (${r.alertas} recordatorio(s))` : 'Modo demo: no se envían correos'); }
      catch (er) { toast('Error: ' + er.message); }
      e.target.disabled = false;
    });
    $('pNotif').addEventListener('click', async () => {
      if (!('Notification' in window)) return toast('Tu navegador no soporta notificaciones');
      const p = await Notification.requestPermission();
      toast(p === 'granted' ? '🔔 Activadas: te avisaré al abrir la app' : 'Permiso no concedido');
      if (p === 'granted') { localStorage.removeItem('fin_notif_day'); browserNotify(); }
    });
    $('dCsv').addEventListener('click', () => exportCsv(st.data.movimientos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha))));
    $('dReload').addEventListener('click', async () => { try { st.data = normalizarData(await api('bootstrap')); toast('Datos actualizados'); renderAjustes(); } catch (er) { toast('Error: ' + er.message); } });
    $('dLogout').addEventListener('click', () => logout());
  }

  /** Notificación del navegador (una vez al día) cuando la app está abierta. */
  function browserNotify() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (localStorage.getItem('fin_notif_day') === C.today()) return;
    const items = [];
    metasEstado().forEach((m) => { if (m.vencida || m.diasParaAporte <= cfg().diasAviso) items.push(`🐷 ${m.nombre}: ${money(m.monto)} ${m.vencida ? '(atrasado)' : m.hoyToca ? 'hoy' : 'el ' + dateShort(m.proximaFecha)}`); });
    tarjetasConEstado().forEach((t) => {
      if (t.estado.diasAlPago <= cfg().diasAviso && t.estado.valorProximoPago > 0) items.push(`💳 Pagar ${t.nombre}: ${money(t.estado.valorProximoPago)} el ${dateShort(t.estado.proximoPago)}`);
      if (t.estado.diasAlCorte <= cfg().diasAviso) items.push(`💳 Corte de ${t.nombre} en ${t.estado.diasAlCorte} día(s)`);
    });
    if (!items.length) return;
    try { new Notification('Recordatorios de finanzas', { body: items.slice(0, 4).join('\n') }); localStorage.setItem('fin_notif_day', C.today()); } catch (e) { /* algunos móviles solo permiten notificaciones desde un service worker */ }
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
  function entityForm({ title, entity, record, fields, canDelete, deleteMsg, onMount }) {
    const rec = { ...(record || {}) };
    const isNew = !rec.id;
    const fieldHtml = (f) => {
      const v = rec[f.k] ?? f.def ?? '';
      const cls = f.full ? 'full' : '';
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
          const data = read();
          for (const f of fields) {
            if (!f.required || (f.showIf && !f.showIf(data))) continue;
            if (data[f.k] === '' || data[f.k] == null || ((f.type === 'number' || f.type === 'money') && !(data[f.k] > 0))) return toast(`Completa: ${f.label}`);
          }
          e.target.disabled = true;
          try { await saveEntity(entity, data); closeModal(); toast('✓ Guardado'); render(); }
          catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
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

  /** Centro "Comisiones bancarias" (lo crea si no existe). */
  async function centroComisiones() {
    const c = st.data.centros.find((x) => norm(x.nombre) === 'comisiones bancarias');
    if (c) return c.id;
    const saved = await saveEntity('centros', { nombre: 'Comisiones bancarias', icono: '🏦', color: '#9c9c9c', topeMensual: 0, esAhorro: false, activo: true, orden: 99 });
    return saved.id;
  }

  // ================= Modal de movimiento (con escáner) =================
  function openMovModal(mov, prefill, scan) {
    const isNew = !mov;
    const ultimaCuenta = localStorage.getItem('fin_ultima_cuenta');
    const m = { tipo: 'Gasto', fecha: C.today(), centro: '', cuenta: (cuentasActivas().find((c) => c.id === ultimaCuenta) || cuentasActivas()[0] || {}).id || '', monto: '', cuotas: 1, descripcion: '', notas: '', metaId: '', cuentaDestino: '', canal: '', ...(mov || {}), ...(prefill || {}) };
    const feeMov = mov && mov.tipo === 'Transferencia' ? st.data.movimientos.find((x) => x.refId === mov.id) : null;
    const origenes = cuentasActivas().filter((c) => c.tipo !== 'Crédito');
    if (m.tipo === 'Transferencia' && !mov) {
      if (!origenes.some((c) => c.id === m.cuenta)) m.cuenta = (origenes.find((c) => c.tipo === 'Débito') || origenes[0] || {}).id || '';
    }
    const ia = st.data.ia || {};
    const scanItems = scan && Array.isArray(scan.items) ? scan.items : null;
    const conf = scan ? (scan.confianza === 'alta' ? 'bien' : scan.confianza === 'baja' ? 'critico' : 'alerta') : '';
    const cuentasOpts = cuentasActivas().concat(st.data.cuentas.filter((c) => c.id === m.cuenta && c.activa === false));
    // El monto se escribe en la moneda de la cuenta; el libro siempre guarda pesos en "monto".
    const montoBase = Number(m.montoDivisa) > 0 ? Number(m.montoDivisa) : m.monto;
    const montoVista = montoBase === '' || montoBase == null ? '' : fmtMiles(Number(montoBase), Number(m.montoDivisa) > 0 ? 2 : 0);

    const body = `
      ${isNew && !scan ? `<button class="btn" id="scanBtn" type="button" ${m.tipo === 'Transferencia' ? 'style="display:none"' : ''}>📷 Escanear factura o recibo de nómina</button>` : ''}
      ${scan ? `<div class="preview-box"><div class="card-head" style="margin-bottom:6px"><b>Datos leídos de la imagen</b>${status(conf, 'Confianza ' + (scan.confianza || 'media'))}</div>
        <div class="small muted">Revisa y corrige antes de guardar.${scan.notas ? ' ' + esc(scan.notas) : ''}</div>
        <div class="btn-row" style="margin-top:8px"><button type="button" class="btn sm" id="useTotal">Usar total (${money(scan.total)})</button><button type="button" class="btn sm" id="useItems">Usar suma del desglose</button></div>
      </div>` : ''}
      <div class="seg" id="tipoSeg"><button type="button" data-t="Gasto" class="gasto ${m.tipo === 'Gasto' ? 'on' : ''}">− Egreso</button><button type="button" data-t="Ingreso" class="ingreso ${m.tipo === 'Ingreso' ? 'on' : ''}">＋ Ingreso</button><button type="button" data-t="Transferencia" class="traslado ${m.tipo === 'Transferencia' ? 'on' : ''}">⇄ Traslado</button></div>
      <input class="amount-input num" id="mMonto" type="text" inputmode="decimal" autocomplete="off" placeholder="$ 0" value="${esc(montoVista)}" aria-label="Monto" />
      <div class="small muted" id="mMontoFmt" style="text-align:center;margin-top:-8px"></div>
      <div id="secCentro"><div class="small muted" style="margin-bottom:6px">Centro de costo</div><div class="centro-grid" id="centroGrid">${centrosActivos().map((c) => `<button type="button" class="centro-opt ${m.centro === c.id ? 'on' : ''}" data-c="${esc(c.id)}"><span class="ico">${esc(c.icono || '•')}</span>${esc(c.nombre)}</button>`).join('')}</div></div>
      <div class="form-grid">
        <label class="f">Fecha<input type="date" id="mFecha" value="${esc(m.fecha)}" /></label>
        <label class="f tr-only">Desde<select id="tOrigen">${origenes.map((c) => `<option value="${esc(c.id)}" ${m.cuenta === c.id ? 'selected' : ''}>${c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="f tr-only">Hacia<select id="tDestino"></select></label>
        <label class="f tr-only">Canal<select id="tCanal">${['Cajero', 'Corresponsal', 'Transferencia', 'Consignación', 'Pago de tarjeta', 'Otro'].map((x) => `<option ${m.canal === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="f tr-only">Comisión del banco<input type="number" id="tComision" min="0" step="100" inputmode="numeric" value="${feeMov ? esc(feeMov.monto) : ''}" ${feeMov ? 'data-manual="1"' : ''} /></label>
        <div class="small muted full tr-only" id="tMotivo"></div>
        <label class="f nr-only">Medio de pago<select id="mCuenta"><option value="">—</option>${cuentasOpts.map((c) => `<option value="${esc(c.id)}" ${m.cuenta === c.id ? 'selected' : ''}>${c.tipo === 'Crédito' ? '💳' : c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="f nr-only" id="cuotasWrap">Número de cuotas<input type="number" id="mCuotas" min="1" max="72" value="${esc(m.cuotas || 1)}" inputmode="numeric" /></label>
        <div class="f full ac-wrap">
          <label for="mDesc">Descripción</label>
          <input type="text" id="mDesc" maxlength="120" autocomplete="off" value="${esc(m.descripcion)}" placeholder="Ej. Mercado del mes" />
          <div class="ac-list hidden" id="mDescAc"></div>
          <div class="small muted" id="mDescHint"></div>
        </div>
        <label class="f full">Notas<input type="text" id="mNotas" maxlength="200" value="${esc(m.notas)}" placeholder="Opcional" /></label>
      </div>
      <div class="preview-box nr-only" id="secItems">
        <div class="card-head" style="margin:0 0 8px"><b id="secItemsT">Desglose del ${m.tipo === 'Ingreso' ? 'ingreso' : 'gasto'}</b>
          <span class="btn-row"><button type="button" class="btn sm" id="itemAdd">＋ Ítem</button><button type="button" class="btn sm" id="itemSum">Usar suma</button></span></div>
        <div class="item-rows" id="itemRows"></div>
        <div class="small muted" id="itemResumen" style="margin-top:8px"></div>
        <datalist id="itemCat">${nombresItems().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      </div>
      <div class="preview-box hidden" id="cuotaPreview"></div>`;

    openModal({
      title: isNew ? (scan ? 'Validar datos de la factura' : m.tipo === 'Transferencia' ? 'Traslado o retiro' : 'Nuevo movimiento') : m.tipo === 'Transferencia' ? 'Editar traslado' : 'Editar movimiento',
      body,
      foot: `${!isNew ? '<button class="btn danger" id="mDel" style="margin-right:auto">Eliminar</button><button class="btn" id="mCancel">Cancelar</button>' : '<button class="btn" id="mSaveOther">Guardar y otro</button>'}<button class="btn primary" id="mSave">Guardar</button>`,
      onMount: () => {
        const fillDestino = () => {
          const o = $('tOrigen').value;
          const prev = $('tDestino').value || m.cuentaDestino;
          const opts = cuentasActivas().filter((c) => c.id !== o);
          $('tDestino').innerHTML = opts.map((c) => `<option value="${esc(c.id)}" ${c.id === prev ? 'selected' : ''}>${c.tipo === 'Crédito' ? '💳' : c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('');
          if (!opts.some((c) => c.id === prev)) {
            const ot = (cuentasById()[o] || {}).tipo;
            const pref = opts.find((c) => (ot === 'Débito' ? c.tipo === 'Efectivo' : c.tipo === 'Débito')) || opts[0];
            if (pref) $('tDestino').value = pref.id;
          }
        };
        const guessCanal = () => {
          const ot = (cuentasById()[$('tOrigen').value] || {}).tipo, dt = (cuentasById()[$('tDestino').value] || {}).tipo;
          $('tCanal').value = dt === 'Crédito' ? 'Pago de tarjeta' : ot === 'Débito' && dt === 'Efectivo' ? 'Cajero' : ot === 'Efectivo' && dt === 'Débito' ? 'Consignación' : 'Transferencia';
        };
        const marcarCentro = () => $('centroGrid').querySelectorAll('.centro-opt').forEach((x) => x.classList.toggle('on', x.dataset.c === m.centro));
        /** Cuenta que define la moneda del monto escrito (dólares o pesos). */
        const cuentaMoneda = () => {
          if (m.tipo !== 'Transferencia') return cuentasById()[$('mCuenta').value];
          const o = cuentasById()[$('tOrigen').value], d = cuentasById()[$('tDestino').value];
          return esUsdCuenta(o) ? o : esUsdCuenta(d) ? d : o;
        };
        /** El libro se guarda en pesos; de una cuenta en dólares se guarda además el valor original. */
        const montos = () => {
          const k = cuentaMoneda() || {};
          const v = numMonto($('mMonto').value);
          if (!esUsdCuenta(k)) return { monto: Math.round(v * 100) / 100, montoDivisa: '', tasa: '', usd: false, cuenta: k };
          const t = tasaDe(k);
          return { monto: Math.round(v * t), montoDivisa: v, tasa: t, usd: true, cuenta: k };
        };
        let feeInfo = { valor: 0, pagaCuenta: '' };
        const updTraslado = () => {
          const t = { id: m.id, fecha: $('mFecha').value, cuenta: $('tOrigen').value, cuentaDestino: $('tDestino').value, canal: $('tCanal').value };
          feeInfo = C.comisionTraslado(t, cuentasById(), st.data.movimientos);
          if (!$('tComision').dataset.manual) $('tComision').value = feeInfo.valor ? fmtMiles(feeInfo.valor) : '';
          const o = cuentasById()[t.cuenta];
          const saldo = o ? C.saldoCuenta(o, st.data.movimientos.filter((x) => x.id !== m.id && !(feeMov && x.id === feeMov.id))) : 0;
          const monto = numMonto($('mMonto').value); // en la moneda de la cuenta de origen
          const fee = numMonto($('tComision').value); // la comisión del banco siempre va en pesos
          const pagaOrigen = !feeInfo.pagaCuenta || feeInfo.pagaCuenta === t.cuenta;
          $('tMotivo').innerHTML = `${esc(feeInfo.motivo || 'Sin comisión.')}<br>Saldo disponible en ${esc(o ? o.nombre : '')}: <b class="num">${moneyCuenta(o, saldo)}</b>` +
            (monto && saldo < monto + (pagaOrigen && !esUsdCuenta(o) ? fee : 0) ? ` ${status('alerta', 'Saldo insuficiente')}` : '');
        };
        const cur = () => {
          const x = montos();
          return { ...m, fecha: $('mFecha').value, cuenta: $('mCuenta').value, monto: x.monto, montoDivisa: x.montoDivisa, tasa: x.tasa,
            cuotas: Math.max(1, parseInt($('mCuotas').value, 10) || 1), descripcion: $('mDesc').value.trim(), notas: $('mNotas').value.trim() };
        };
        const updPreview = () => {
          const k = cuentasById()[$('mCuenta').value];
          const tr = m.tipo === 'Transferencia';
          $('modalRoot').querySelectorAll('.tr-only').forEach((x) => x.classList.toggle('hidden', !tr));
          $('modalRoot').querySelectorAll('.nr-only').forEach((x) => x.classList.toggle('hidden', tr));
          $('secCentro').classList.toggle('hidden', tr);
          $('secItemsT').textContent = `Desglose del ${m.tipo === 'Ingreso' ? 'ingreso' : 'gasto'}`;
          const isCredit = !!(k && k.tipo === 'Crédito' && m.tipo === 'Gasto');
          $('cuotasWrap').classList.toggle('hidden', !isCredit);
          const box = $('cuotaPreview');
          const c = cur();
          const x = montos();
          if (x.usd) {
            $('mMontoFmt').innerHTML = x.montoDivisa > 0
              ? `${moneyUsd(x.montoDivisa)} ${x.tasa ? `≈ <b class="num">${money(x.monto)}</b> <span class="muted">(1 US$ = ${money(x.tasa)})</span>` : '<b style="color:#ffd166">· falta la tasa de cambio de esta cuenta</b>'}`
              : `<span class="muted">Escribe el valor en dólares de ${esc(x.cuenta.nombre || '')}</span>`;
          } else $('mMontoFmt').textContent = c.monto > 0 ? money(c.monto) : '';
          if (tr) { box.classList.add('hidden'); updTraslado(); return; }
          if (!isCredit || !(c.monto > 0) || !c.fecha) { box.classList.add('hidden'); return; }
          const plan = C.planCuotas({ ...c, id: 'x' }, k);
          const est = C.estadoTarjeta(k, st.data.movimientos.filter((x) => x.id !== m.id), { limiteUso: cfg().limiteUso, flujoLibre: flujoLibreMes(), fmtDate: dateShort });
          const intereses = C.sum(plan, (q) => q.interes);
          box.innerHTML = `<b>${esc(k.nombre)}</b>: ${plan.length} cuota(s) de <b class="num">${money(plan[0].cuota)}</b> · primer pago ${dateShort(plan[0].fecha)}<br>
            Intereses: <b class="num">${money(intereses)}</b> · Total a pagar: <b class="num">${money(c.monto + intereses)}</b><br>
            <span class="small muted">Cupo disponible ${money(est.disponible)} · gasto sugerido ${money(est.recomendado)}</span>
            ${c.monto > est.disponible ? `<div style="margin-top:6px">${status('critico', 'Supera el cupo disponible')}</div>` : c.monto > est.recomendado ? `<div style="margin-top:6px">${status('alerta', 'Supera el gasto sugerido')}</div>` : `<div style="margin-top:6px">${status('bien', 'Dentro de lo sugerido')}</div>`}`;
          box.classList.remove('hidden');
        };
        $('tipoSeg').addEventListener('click', (e) => {
          const b = e.target.closest('[data-t]'); if (!b) return;
          m.tipo = b.dataset.t;
          $('tipoSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          if ($('scanBtn')) $('scanBtn').style.display = m.tipo === 'Transferencia' ? 'none' : '';
          if (m.tipo === 'Transferencia' && !origenes.some((c) => c.id === $('tOrigen').value) && origenes[0]) { $('tOrigen').value = origenes[0].id; fillDestino(); guessCanal(); }
          updPreview();
        });
        $('centroGrid').addEventListener('click', (e) => {
          const b = e.target.closest('[data-c]'); if (!b) return;
          m.centro = b.dataset.c;
          marcarCentro();
        });
        milesInput($('mMonto'));
        milesInput($('tComision'));
        ['mMonto', 'mFecha', 'mCuenta', 'mCuotas'].forEach((id) => $(id).addEventListener('input', updPreview));
        fillDestino();
        if (!m.canal) guessCanal();
        $('tOrigen').addEventListener('change', () => { fillDestino(); guessCanal(); delete $('tComision').dataset.manual; updPreview(); });
        $('tDestino').addEventListener('change', () => { guessCanal(); delete $('tComision').dataset.manual; updPreview(); });
        $('tCanal').addEventListener('change', () => { delete $('tComision').dataset.manual; updPreview(); });
        $('tComision').addEventListener('input', () => { $('tComision').dataset.manual = '1'; updTraslado(); });
        updPreview();
        if (isNew && !scan && window.matchMedia('(pointer:fine)').matches) setTimeout(() => $('mMonto').focus(), 50);

        // ---- Desglose: de dónde salen los indicadores de "en qué exactamente" ----
        const leerItems = () => Array.from($('itemRows').querySelectorAll('.item-row')).map((r) => ({
          descripcion: r.querySelector('.it-d').value.trim(),
          cantidad: Math.max(1, parseInt(r.querySelector('.it-q').value, 10) || 1),
          valor: numMonto(r.querySelector('.it-v').value),
        }));
        const sumaItems = () => C.sum(leerItems(), (it) => it.valor);
        const updItems = () => {
          const list = leerItems().filter((it) => it.descripcion || it.valor);
          $('itemResumen').innerHTML = list.length
            ? `${list.length} ítem(s) · suma <b class="num">${money(sumaItems())}</b>`
            : 'Sin desglose. Escanea la factura o agrega los ítems a mano para saber en qué exactamente se te va el dinero.';
        };
        const pintarItems = (list, foco) => {
          $('itemRows').innerHTML = list.map(itemRowHtml).join('');
          $('itemRows').querySelectorAll('.it-v').forEach(milesInput);
          updItems();
          if (foco && $('itemRows').lastElementChild) $('itemRows').lastElementChild.querySelector('.it-d').focus();
        };
        const normIt = (it) => ({ descripcion: it.descripcion, cantidad: Number(it.cantidad) || 1, valor: Number(it.valor) || 0 });
        pintarItems((scanItems && scanItems.length ? scanItems : itemsDe(m.id)).map(normIt));
        $('itemAdd').addEventListener('click', () => pintarItems(leerItems().concat([{ descripcion: '', cantidad: 1, valor: '' }]), true));
        $('itemRows').addEventListener('click', (e) => {
          const b = e.target.closest('.it-x'); if (!b) return;
          const i = Number(b.closest('.item-row').dataset.i);
          pintarItems(leerItems().filter((_, k) => k !== i));
        });
        $('itemRows').addEventListener('input', updItems);
        $('itemSum').addEventListener('click', () => {
          const t = sumaItems();
          if (!t) return toast('Agrega ítems con valor en el desglose');
          $('mMonto').value = fmtMiles(Math.round(t * 100) / 100);
          updPreview();
        });

        // ---- Autocompletado de la descripción ----
        const sugerencias = () => {
          const cen = centrosById();
          return descripcionesUsadas()
            .sort((a, b) => (a.tipo === m.tipo ? 0 : 1) - (b.tipo === m.tipo ? 0 : 1) || b.n - a.n || b.ultima.localeCompare(a.ultima))
            .map((x) => ({ ...x, hint: `${x.n}×${cen[x.centro] ? ' · ' + (cen[x.centro].icono || '') + ' ' + cen[x.centro].nombre : ''}` }));
        };
        const hintDesc = () => {
          const t = $('mDesc').value.trim();
          const y = t && descripcionesUsadas().find((x) => x.clave === C.normTxt(t));
          $('mDescHint').textContent = !t ? '' : y ? `Ya la usaste ${y.n} vez(ces); la última el ${dateShort(y.ultima)}.` : 'Nueva: se guardará y quedará disponible para la próxima vez.';
        };
        autocomplete($('mDesc'), $('mDescAc'), sugerencias, (x) => {
          if (m.tipo !== 'Transferencia') {
            if (!m.centro && x.centro && centrosById()[x.centro]) { m.centro = x.centro; marcarCentro(); }
            if (!$('mCuenta').value && x.cuenta && cuentasActivas().some((c) => c.id === x.cuenta)) $('mCuenta').value = x.cuenta;
          }
          updPreview();
        }, hintDesc);
        hintDesc();

        if ($('scanBtn')) $('scanBtn').addEventListener('click', () => {
          if (!ia.configurada) return toast('Configura AI_PROVIDER y la clave en Apps Script (ver README).', 4500);
          $('scanInput').value = '';
          $('scanInput').click();
        });
        if ($('useTotal')) $('useTotal').addEventListener('click', () => { $('mMonto').value = fmtMiles(scan.total); updPreview(); });
        if ($('useItems')) $('useItems').addEventListener('click', () => $('itemSum').click());

        const saveTraslado = async (again) => {
          const x = montos();
          const monto = x.monto;
          if (!(numMonto($('mMonto').value) > 0)) return toast('Escribe un monto mayor a 0');
          const o = cuentasById()[$('tOrigen').value], d = cuentasById()[$('tDestino').value];
          if (!o || !d) return toast('Elige la cuenta de origen y la de destino');
          if (x.usd && !(x.tasa > 0)) return toast(`Define la tasa de cambio de ${x.cuenta.nombre} en Tarjetas → Editar.`, 4500);
          const canal = $('tCanal').value;
          const fecha = $('mFecha').value || C.today();
          const t = { ...m, tipo: 'Transferencia', fecha, monto, montoDivisa: x.montoDivisa, tasa: x.tasa, cuenta: o.id, cuentaDestino: d.id, canal, centro: '', cuotas: 1, metaId: '',
            descripcion: $('mDesc').value.trim() || trasladoTitulo({ canal, cuentaDestino: d.id }), notas: $('mNotas').value.trim() };
          const fee = Math.max(0, numMonto($('tComision').value));
          const btns = $('modalRoot').querySelectorAll('.modal-foot .btn');
          btns.forEach((b) => (b.disabled = true));
          try {
            const saved = await saveEntity('movimientos', t);
            const prevFee = st.data.movimientos.find((x) => x.refId === saved.id);
            if (fee > 0) {
              const centroCom = await centroComisiones();
              await saveEntity('movimientos', { ...(prevFee || {}), tipo: 'Gasto', fecha, centro: centroCom, cuenta: feeInfo.pagaCuenta || o.id, monto: fee, montoDivisa: '', tasa: '', cuotas: 1,
                descripcion: `Comisión ${canal.toLowerCase()} · ${o.nombre} → ${d.nombre}`, notas: '', metaId: '', refId: saved.id });
            } else if (prevFee) await deleteEntity('movimientos', prevFee.id);
            toast(fee > 0 ? `✓ Traslado guardado (+ comisión ${money(fee)})` : '✓ Traslado guardado');
            closeModal(); render();
            if (again) openMovModal(null, { tipo: 'Transferencia', fecha, cuenta: o.id });
          } catch (er) { toast('Error: ' + er.message); btns.forEach((b) => (b.disabled = false)); }
        };
        const save = async (again) => {
          if (m.tipo === 'Transferencia') return saveTraslado(again);
          const c = cur();
          const x = montos();
          if (x.usd && !(x.tasa > 0)) return toast(`Define la tasa de cambio de ${x.cuenta.nombre} en Tarjetas → Editar.`, 4500);
          if (!(c.monto > 0)) return toast('Escribe un monto mayor a 0');
          if (!c.centro) return toast('Elige un centro de costo');
          if (!c.fecha) return toast('Elige una fecha');
          const items = leerItems().filter((it) => it.descripcion && it.valor);
          const sumIt = C.sum(items, (it) => it.valor);
          if (items.length && Math.abs(sumIt - (x.usd ? x.montoDivisa : c.monto)) > Math.max(1, c.monto * 0.02) &&
            !confirm(`El desglose suma ${money(sumIt)} y el movimiento es de ${money(x.usd ? x.montoDivisa : c.monto)}. ¿Guardar así?`)) return;
          const k = cuentasById()[c.cuenta];
          if (!(k && k.tipo === 'Crédito' && c.tipo === 'Gasto')) c.cuotas = 1;
          const btns = $('modalRoot').querySelectorAll('.modal-foot .btn');
          btns.forEach((b) => (b.disabled = true));
          try {
            const saved = await saveEntity('movimientos', c);
            await guardarItems(saved, items);
            if (c.cuenta) localStorage.setItem('fin_ultima_cuenta', c.cuenta);
            toast(c.tipo === 'Ingreso' ? '✓ Ingreso guardado' : '✓ Egreso guardado');
            closeModal(); render();
            if (again) openMovModal(null, { tipo: c.tipo, fecha: c.fecha, cuenta: c.cuenta });
          } catch (er) { toast('Error: ' + er.message); btns.forEach((b) => (b.disabled = false)); }
        };
        $('mSave').addEventListener('click', () => save(false));
        if ($('mSaveOther')) $('mSaveOther').addEventListener('click', () => save(true));
        if ($('mCancel')) $('mCancel').addEventListener('click', closeModal);
        if ($('mDel')) $('mDel').addEventListener('click', async () => {
          if (!confirm(feeMov ? '¿Eliminar este traslado y su comisión?' : '¿Eliminar este movimiento?')) return;
          try {
            await deleteEntity('movimientos', m.id);
            if (feeMov) await deleteEntity('movimientos', feeMov.id);
            closeModal(); toast('Eliminado'); render();
          } catch (er) { toast('Error: ' + er.message); }
        });
      },
    });
  }

  // Redimensiona la foto para que el envío sea rápido (máx. 1600 px, JPEG).
  function fileToJpegBase64(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
      img.src = url;
    });
  }


  async function procesarFactura(file) {
    openModal({ title: 'Leyendo la imagen…', body: '<div class="empty"><span class="spinner"></span><p>Analizando tu factura con IA. Esto toma unos segundos.</p></div>' });
    try {
      const b64 = file ? await fileToJpegBase64(file) : '';
      const r = await api('scanReceipt', { image: b64, mime: 'image/jpeg' });
      const tipo = r.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
      const centro = (centrosActivos().find((c) => norm(c.nombre) === norm(r.centroSugerido)) || {}).id || '';
      const cuentas = cuentasActivas();
      let cuenta = '';
      if (r.ultimos4) cuenta = (cuentas.find((c) => String(c.nombre).includes(r.ultimos4)) || {}).id || '';
      if (!cuenta && /cr[eé]dito/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Crédito') || {}).id || '';
      if (!cuenta && /d[eé]bito/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Débito') || {}).id || '';
      if (!cuenta && /efectivo/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Efectivo') || {}).id || '';
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(r.fecha || '') ? r.fecha : C.today();
      const descripcion = [r.comercio, r.descripcion].filter(Boolean).join(' · ').slice(0, 120);
      const prefill = { tipo, fecha, centro, monto: Number(r.total) || '', cuotas: Number(r.cuotas) || 1, descripcion, notas: r.impuestos ? `Impuestos: ${money(r.impuestos)}` : '' };
      if (cuenta) prefill.cuenta = cuenta;
      closeModal();
      openMovModal(null, prefill, r);
    } catch (er) {
      closeModal();
      toast('No se pudo leer la factura: ' + er.message, 5000);
      openMovModal();
    }
  }

  $('scanInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) procesarFactura(file);
  });

  // ================= Eventos globales =================
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });
  $('fab').addEventListener('click', () => openMovModal());
  $('logoutSide').addEventListener('click', () => logout());
  $('logoutTop').addEventListener('click', () => { if (confirm('¿Cerrar sesión?')) logout(); });
  window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (st.data && h !== st.view && VIEWS.some((v) => v.id === h)) go(h); });

  // Solo para pruebas del modo demo
  if (DEMO) window.__fin = { st, go, openMovModal, procesarFactura, openCuentaForm, openAporte };

  if (DEMO) { $('demoBanner').classList.remove('hidden'); start(); } else initGoogle();
})();
