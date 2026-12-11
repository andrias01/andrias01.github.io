/* Recetario de la semana: interfaz. Depende de config.js, menu-calc.js y recetario.js */
(function () {
  'use strict';
  const CFG = window.APP_CONFIG;
  const M = window.MenuCalc;
  const TOKEN_KEY = 'coc_id_token';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ================= Estado =================
  const st = {
    data: null,
    view: 'semana',
    lunes: M.startOfWeek(M.today()),
    rec: { q: '', tipo: '', prot: '' },
    mkt: { modo: 'mes', mes: M.monthKey(M.today()) },
    lista: null,     // última lista de mercado calculada
    pendiente: null, // timer de guardado de la lista
  };

  const VIEWS = [
    { id: 'semana', label: 'Semana', ico: '📅' },
    { id: 'recetas', label: 'Recetas', ico: '📖' },
    { id: 'mercado', label: 'Mercado', ico: '🛒' },
    { id: 'despensa', label: 'Despensa', ico: '🏠' },
    { id: 'ajustes', label: 'Ajustes', ico: '⚙️' },
  ];

  // ================= Utilidades =================
  const cfg = () => (st.data && st.data.config) || { personas: 4, cenaIgualAlmuerzo: true, moneda: 'COP' };
  const locale = () => (CFG && CFG.LOCALE) || 'es-CO';
  let _fmt = null, _fmtKey = '';
  function money(n) {
    const key = locale() + cfg().moneda;
    if (key !== _fmtKey) { _fmt = new Intl.NumberFormat(locale(), { style: 'currency', currency: cfg().moneda || 'COP', maximumFractionDigits: 0 }); _fmtKey = key; }
    return _fmt.format(Math.round(n || 0));
  }
  const fmtMiles = (n) => (n === '' || n == null || !isFinite(Number(n)) ? '' : new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(Number(n)));
  const numero = (v) => { const n = Number(String(v ?? '').replace(/[^\d,.-]/g, '').split('.').join('').split(',').join('.')); return isFinite(n) ? n : 0; };
  const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
  const diaNombre = (f) => M.DIAS[(M.parse(f).getDay() + 6) % 7];
  const fechaCorta = (f) => M.parse(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
  const fechaLarga = (f) => cap(M.parse(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
  const mesNombre = (k) => cap(M.parse(k + '-01').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  const cant = (q, u) => M.fmtCant(q, u, locale());

  function toast(msg, ms) {
    document.querySelectorAll('.toast').forEach((x) => x.remove());
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 2800);
  }
  const setSync = (txt) => { $('syncStatus').textContent = txt || ''; };

  const recetas = () => st.data.recetas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const recetasActivas = () => recetas().filter((r) => r.activa !== false);
  const recetaById = (id) => st.data.recetas.find((r) => r.id === id);
  const ingsDe = (recetaId) => st.data.recetaIng.filter((x) => x.recetaId === recetaId).sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
  const esOwner = () => !!(st.data && st.data.user && st.data.user.owner);

  // ================= Sesión y API =================
  function decodeJwt(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } }
  function getToken() {
    const t = sessionStorage.getItem(TOKEN_KEY);
    const p = t && decodeJwt(t);
    if (!p || p.exp * 1000 < Date.now() + 60000) { sessionStorage.removeItem(TOKEN_KEY); return null; }
    return t;
  }

  async function api(action, payload) {
    const token = getToken();
    if (!token) { logout('Tu sesión expiró. Vuelve a iniciar sesión.'); throw new Error('no_token'); }
    setSync('Guardando…');
    try {
      const res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload, token }) });
      const data = await res.json();
      if (!data.ok) {
        if (data.error === 'unauthorized') logout('Esta cuenta no tiene acceso al recetario.');
        throw new Error(data.error);
      }
      setSync('');
      return data.data;
    } catch (e) {
      setSync(e.message === 'Failed to fetch' ? '⚠️ Sin conexión' : '');
      throw e;
    }
  }

  function logout(msg) {
    sessionStorage.removeItem(TOKEN_KEY);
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

  async function start() {
    try {
      st.data = await api('cocinaBootstrap');
      ['recetas', 'recetaIng', 'menu', 'despensa', 'mercado'].forEach((k) => { if (!Array.isArray(st.data[k])) st.data[k] = []; });
      $('loginError').textContent = '';
      $('loginView').classList.add('hidden');
      $('appView').classList.remove('hidden');
      const pic = st.data.user && st.data.user.picture;
      if (pic) { $('userAvatar').src = pic; $('userAvatar').classList.remove('hidden'); }
      const hash = location.hash.replace('#', '');
      go(VIEWS.some((v) => v.id === hash) ? hash : 'semana');
      if (!st.data.recetas.length) setTimeout(ofrecerRecetario, 400);
    } catch (e) {
      if (e.message === 'server_not_configured') $('loginError').textContent = 'El servidor no está configurado: revisa OWNER_EMAIL y CLIENT_ID en Apps Script.';
      else if (e.message === 'unknown_action') $('loginError').textContent = 'El backend todavía no tiene el recetario: agrega Cocina.gs al Apps Script y vuelve a implementar.';
      else if (e.message !== 'unauthorized' && e.message !== 'no_token') $('loginError').textContent = 'Error: ' + e.message;
    }
  }

  // ================= Navegación =================
  const navHtml = () => VIEWS.map((v) => `<button class="navbtn ${st.view === v.id ? 'active' : ''}" data-go="${v.id}"><span class="ico">${v.ico}</span>${v.label}</button>`).join('');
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
    ({ semana: renderSemana, recetas: renderRecetas, mercado: renderMercado, despensa: renderDespensa, ajustes: renderAjustes })[st.view]();
  }

  // ================= Guardado =================
  async function guardar(entity, record) {
    const res = await api('cocinaSave', { entity, record });
    const saved = { ...record, id: res.id };
    const arr = st.data[entity];
    const i = arr.findIndex((x) => x.id === saved.id);
    if (i >= 0) arr[i] = saved; else arr.push(saved);
    return saved;
  }

  async function borrar(entity, id) {
    await api('cocinaDelete', { entity, id });
    st.data[entity] = st.data[entity].filter((x) => x.id !== id);
    if (entity === 'recetas') {
      st.data.recetaIng = st.data.recetaIng.filter((x) => x.recetaId !== id);
      st.data.menu = st.data.menu.filter((x) => x.recetaId !== id);
    }
  }

  /** Guarda el menú de uno o varios días (cada día se reemplaza completo). */
  async function guardarDias(dias) {
    const res = await api('cocinaPlan', { dias });
    const fechas = {};
    dias.forEach((d) => { fechas[d.fecha] = 1; });
    st.data.menu = st.data.menu.filter((m) => !fechas[m.fecha]).concat(res.filas || []);
  }

  const asignacionesDe = (fecha) => st.data.menu.filter((m) => m.fecha === fecha)
    .map((m) => ({ comida: m.comida, recetaId: m.recetaId, porciones: Number(m.porciones) || cfg().personas, notas: m.notas || '' }));

  /** Pone una receta en un día y comida. Si es almuerzo, puede repetirla en la cena. */
  async function ponerEnMenu(fecha, comida, recetaId, porciones, tambienCena) {
    const resto = asignacionesDe(fecha).filter((a) => a.comida !== comida && !(tambienCena && a.comida === 'Cena'));
    resto.push({ comida, recetaId, porciones, notas: '' });
    if (tambienCena && comida === 'Almuerzo') resto.push({ comida: 'Cena', recetaId, porciones, notas: 'Lo mismo del almuerzo' });
    await guardarDias([{ fecha, asignaciones: resto }]);
  }

  async function quitarDelMenu(fecha, comida) {
    await guardarDias([{ fecha, asignaciones: asignacionesDe(fecha).filter((a) => a.comida !== comida) }]);
  }

  // ================= Vista: Semana =================
  function renderSemana() {
    const dias = M.semana(st.lunes);
    const hoy = M.today();
    const esta = st.lunes === M.startOfWeek(hoy);
    const res = M.resumenMenu({ menu: st.data.menu, recetas: st.data.recetas, desde: dias[0], hasta: dias[6] });
    const sinRecetas = !st.data.recetas.length;

    $('view').innerHTML = `
      <div class="toolbar">
        <button class="btn sm" id="wPrev" aria-label="Semana anterior">◀</button>
        <b style="flex:1 1 auto">${esc(cap(diaNombre(dias[0])))} ${esc(fechaCorta(dias[0]))} — ${esc(fechaCorta(dias[6]))}${esta ? ' <span class="small" style="color:var(--coc)">· esta semana</span>' : ''}</b>
        <button class="btn sm" id="wNext" aria-label="Semana siguiente">▶</button>
        ${esta ? '' : '<button class="btn sm" id="wHoy">Hoy</button>'}
      </div>
      ${sinRecetas ? `<div class="card"><h2>Todavía no hay recetas 👩‍🍳</h2>
        <p class="muted">Para planear la semana primero necesitas recetas. Puedes cargar el recetario base (33 platos caseros con su paso a paso y sus ingredientes) y después ajustarlo a tu gusto.</p>
        <div class="btn-row"><button class="btn primary" id="wSeed">📖 Cargar recetario base</button><button class="btn" data-go="recetas">＋ Crear la mía</button></div></div>` : ''}

      ${esta && !sinRecetas ? `<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>Hoy, ${esc(fechaLarga(hoy))}</h2><span class="small muted">${esc(String(cfg().personas))} personas</span></div>
        <div class="hoy-grid">${M.COMIDAS.map((c) => hoyCardHtml(hoy, c)).join('')}</div></div>` : ''}

      <div class="toolbar">
        <button class="btn sm primary" id="wGen" ${sinRecetas ? 'disabled' : ''}>🎲 Armar la semana</button>
        <button class="btn sm" id="wCopy" ${sinRecetas ? 'disabled' : ''}>📋 Copiar semana anterior</button>
        <button class="btn sm" id="wMkt">🛒 Lista de esta semana</button>
        <button class="btn sm danger" id="wClear">🧹 Vaciar</button>
      </div>

      <div class="week">${dias.map((f) => dayHtml(f, hoy)).join('')}</div>

      <div class="kpis" style="margin-top:14px">
        <div class="card kpi"><div class="label">🍽️ Comidas planeadas</div><div class="value num">${res.comidas} <span class="small muted">de ${res.posibles}</span></div><div class="delta">${Math.round(res.cobertura * 100)}% de la semana</div></div>
        <div class="card kpi"><div class="label">📖 Platos distintos</div><div class="value num">${res.distintas}</div><div class="delta">entre más, más variedad</div></div>
        <div class="card kpi"><div class="label">⏱️ Tiempo en la cocina</div><div class="value num">${Math.round(res.tiempoCocina / 60)} h</div><div class="delta">suma de los tiempos de la semana</div></div>
        <div class="card kpi"><div class="label">🥩 Proteínas</div><div class="value" style="font-size:1rem;line-height:1.5">${res.proteinas.length ? res.proteinas.map((p) => `${esc(p.id)} ${p.n}`).join(' · ') : '—'}</div></div>
      </div>`;

    $('wPrev').addEventListener('click', () => { st.lunes = M.addDays(st.lunes, -7); renderSemana(); });
    $('wNext').addEventListener('click', () => { st.lunes = M.addDays(st.lunes, 7); renderSemana(); });
    if ($('wHoy')) $('wHoy').addEventListener('click', () => { st.lunes = M.startOfWeek(M.today()); renderSemana(); });
    if ($('wSeed')) $('wSeed').addEventListener('click', ofrecerRecetario);
    $('wGen').addEventListener('click', () => armarSemana(dias));
    $('wCopy').addEventListener('click', () => copiarSemanaAnterior(dias));
    $('wMkt').addEventListener('click', () => { st.mkt = { modo: 'semana', mes: M.monthKey(dias[0]), desde: dias[0], hasta: dias[6] }; go('mercado'); });
    $('wClear').addEventListener('click', async () => {
      if (!confirm('¿Vaciar el menú de toda esta semana?')) return;
      try { await guardarDias(dias.map((f) => ({ fecha: f, asignaciones: [] }))); toast('Semana vacía'); renderSemana(); }
      catch (e) { toast('Error: ' + e.message); }
    });
    $('view').querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
      const [fecha, comida] = b.dataset.slot.split('|');
      const fila = st.data.menu.find((m) => m.fecha === fecha && m.comida === comida);
      if (fila && recetaById(fila.recetaId)) verReceta(recetaById(fila.recetaId), { fecha, comida, porciones: fila.porciones });
      else elegirReceta(fecha, comida);
    }));
  }

  function hoyCardHtml(fecha, comida) {
    const fila = st.data.menu.find((m) => m.fecha === fecha && m.comida === comida);
    const r = fila && recetaById(fila.recetaId);
    return `<div class="hoy-card" data-slot="${esc(fecha)}|${esc(comida)}">
      <span class="em">${esc(r ? r.icono || '🍽️' : '➕')}</span>
      <div style="min-width:0">
        <div class="k">${esc(comida)}</div>
        <div class="n">${esc(r ? r.nombre : 'Sin definir')}</div>
        <div class="m">${r ? `${r.tiempoMin ? r.tiempoMin + ' min · ' : ''}${esc(r.proteina || '')}${fila.notas ? ' · ' + esc(fila.notas) : ''}` : 'Toca para elegir'}</div>
      </div>
    </div>`;
  }

  function dayHtml(fecha, hoy) {
    const del = M.diaDeMenu(fecha, st.data.menu);
    return `<div class="day ${fecha === hoy ? 'hoy' : ''}">
      <div class="day-h"><b>${esc(diaNombre(fecha))}</b><span class="d">${esc(fechaCorta(fecha))}${fecha === hoy ? ' · hoy' : ''}</span></div>
      ${M.COMIDAS.map((c) => {
        const fila = del[c];
        const r = fila && recetaById(fila.recetaId);
        const igual = c === 'Cena' && del.Almuerzo && fila && del.Almuerzo.recetaId === fila.recetaId;
        return `<button class="slot ${r ? '' : 'vacio'} ${igual ? 'igual' : ''}" data-slot="${esc(fecha)}|${esc(c)}">
          <span class="k">${esc(c)}</span>
          <span class="v">${r ? esc((r.icono || '') + ' ' + r.nombre) : '＋ elegir'}</span>
        </button>`;
      }).join('')}
    </div>`;
  }

  /** Arma la semana automáticamente, respetando lo que ya esté puesto si así se pide. */
  function armarSemana(dias) {
    const libres = dias.filter((f) => !st.data.menu.some((m) => m.fecha === f));
    openModal({
      title: '🎲 Armar la semana',
      body: `<p class="muted">Elijo los platos por ti: no repito el mismo plato ni la misma proteína en días seguidos, limito las sopas y prefiero lo que hace más tiempo no cocinas.</p>
        <div class="form-grid">
          <label class="f">Porciones por comida<input type="number" id="gPorc" min="1" max="20" value="${esc(String(cfg().personas))}" /></label>
          <label class="f">Qué días<select id="gDias">
            <option value="libres" ${libres.length ? 'selected' : ''}>Solo los días vacíos (${libres.length})</option>
            <option value="todos" ${libres.length ? '' : 'selected'}>Toda la semana (reemplaza lo que haya)</option>
          </select></label>
          <label class="check full"><input type="checkbox" id="gCena" ${cfg().cenaIgualAlmuerzo ? 'checked' : ''}/> La cena es lo mismo del almuerzo (se cocina una sola vez)</label>
        </div>`,
      foot: '<button class="btn" id="gCancel">Cancelar</button><button class="btn primary" id="gOk">Armar</button>',
      onMount: () => {
        $('gCancel').addEventListener('click', closeModal);
        $('gOk').addEventListener('click', async (e) => {
          const objetivo = $('gDias').value === 'todos' ? dias : libres;
          if (!objetivo.length) { closeModal(); return toast('No hay días por llenar'); }
          e.target.disabled = true;
          try {
            const plan = M.generarMenu({
              dias: objetivo, recetas: st.data.recetas, menu: st.data.menu,
              porciones: Number($('gPorc').value) || cfg().personas, cenaIgualAlmuerzo: $('gCena').checked,
            });
            await guardarDias(plan);
            closeModal();
            toast(`✓ ${objetivo.length} día(s) planeados`);
            renderSemana();
          } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
        });
      },
    });
  }

  async function copiarSemanaAnterior(dias) {
    const origen = M.addDays(dias[0], -7);
    const previos = M.semana(origen).map((f) => st.data.menu.filter((m) => m.fecha === f));
    if (!previos.some((x) => x.length)) return toast('La semana anterior está vacía');
    if (!confirm('¿Copiar el menú de la semana anterior sobre esta semana?')) return;
    try {
      await guardarDias(dias.map((f, i) => ({
        fecha: f,
        asignaciones: previos[i].map((m) => ({ comida: m.comida, recetaId: m.recetaId, porciones: m.porciones, notas: m.notas })),
      })));
      toast('✓ Semana copiada');
      renderSemana();
    } catch (e) { toast('Error: ' + e.message); }
  }

  // ================= Vista: Recetas =================
  function renderRecetas() {
    const f = st.rec;
    $('view').innerHTML = `
      <div class="toolbar">
        <input type="search" id="rQ" placeholder="🔎 Buscar receta o ingrediente del paso a paso…" value="${esc(f.q)}" />
        <select id="rTipo" aria-label="Tipo"><option value="">Todos los tipos</option>${M.TIPOS.map((t) => `<option ${f.tipo === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <select id="rProt" aria-label="Proteína"><option value="">Todas las proteínas</option>${M.PROTEINAS.map((t) => `<option ${f.prot === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button class="btn sm primary" id="rNew">＋ Nueva receta</button>
      </div>
      <p class="muted small" id="rCount"></p>
      <div id="rLista"></div>`;

    const draw = () => {
      const q = M.normTxt(f.q);
      const lista = recetas().filter((r) =>
        (!f.tipo || r.tipo === f.tipo) && (!f.prot || r.proteina === f.prot) &&
        (!q || M.normTxt(`${r.nombre} ${r.tags} ${r.proteina} ${r.pasos}`).includes(q)));
      const veces = M.vecesUsada(st.data.menu);
      const ult = M.ultimoUso(st.data.menu);
      const hoy = M.today();
      $('rCount').textContent = `${lista.length} receta(s)${st.data.recetas.length ? ` de ${st.data.recetas.length}` : ''}`;
      $('rLista').innerHTML = lista.length ? `<div class="rec-grid">${lista.map((r) => {
        const n = veces[r.id] || 0;
        const u = ult[r.id];
        return `<div class="rec" data-rec="${esc(r.id)}">
          <span class="em">${esc(r.icono || '🍽️')}</span>
          <div class="n">${esc(r.nombre)}${r.activa === false ? ' <span class="small muted">(oculta)</span>' : ''}</div>
          <div class="m">${esc(r.tipo)}${r.tiempoMin ? ' · ' + r.tiempoMin + ' min' : ''} · ${esc(r.dificultad || 'Fácil')} · ${r.porciones || 4} porc.</div>
          <div class="tagline">${r.proteina ? `<span class="tag prot">${esc(r.proteina)}</span>` : ''}${M.tagsDe(r).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <div class="m">${n ? `Cocinada ${n} vez(ces)${u ? ' · última: ' + (u === hoy ? 'hoy' : fechaCorta(u)) : ''}` : 'Nunca la has planeado'}</div>
        </div>`;
      }).join('')}</div>` : `<div class="card"><div class="empty">No hay recetas con ese filtro.${st.data.recetas.length ? '' : ' Carga el recetario base desde Ajustes o crea la primera.'}</div></div>`;
      $('rLista').querySelectorAll('[data-rec]').forEach((c) => c.addEventListener('click', () => verReceta(recetaById(c.dataset.rec))));
    };
    draw();

    $('rQ').addEventListener('input', (e) => { f.q = e.target.value; draw(); });
    $('rTipo').addEventListener('change', (e) => { f.tipo = e.target.value; draw(); });
    $('rProt').addEventListener('change', (e) => { f.prot = e.target.value; draw(); });
    $('rNew').addEventListener('click', () => recetaForm());
  }

  // ================= Vista: Mercado =================
  function rangoMercado() {
    if (st.mkt.modo === 'semana') return { desde: st.mkt.desde, hasta: st.mkt.hasta, label: `semana del ${fechaCorta(st.mkt.desde)} al ${fechaCorta(st.mkt.hasta)}`, periodo: st.mkt.mes, guardable: false };
    const r = M.mesRange(st.mkt.mes);
    return { desde: r.desde, hasta: r.hasta, label: mesNombre(st.mkt.mes), periodo: st.mkt.mes, guardable: true };
  }

  function calcularLista() {
    const r = rangoMercado();
    const previos = st.data.mercado.filter((x) => x.periodo === r.periodo);
    st.lista = M.listaMercado({
      menu: st.data.menu, recetas: st.data.recetas, ingredientes: st.data.recetaIng,
      despensa: st.data.despensa, desde: r.desde, hasta: r.hasta, previos: previos,
    });
    st.lista.rango = r;
    return st.lista;
  }

  function renderMercado() {
    const r = rangoMercado();
    const L = calcularLista();
    const comprados = L.items.filter((x) => x.comprado).length;
    const faltan = L.items.length - comprados;

    $('view').innerHTML = `
      <div class="toolbar">
        <select id="mModo" aria-label="Periodo">
          <option value="mes" ${st.mkt.modo === 'mes' ? 'selected' : ''}>Por mes (el mercado)</option>
          <option value="semana" ${st.mkt.modo === 'semana' ? 'selected' : ''}>Solo una semana</option>
        </select>
        ${st.mkt.modo === 'mes' ? `<input type="month" id="mMes" value="${esc(st.mkt.mes)}" aria-label="Mes" />
          <button class="btn sm" id="mEste">Este mes</button><button class="btn sm" id="mProx">Próximo mes</button>` : `<b>${esc(r.label)}</b>`}
      </div>

      <div class="kpis">
        <div class="card kpi"><div class="label">🍽️ Comidas planeadas</div><div class="value num">${L.comidas}</div><div class="delta">${esc(r.label)}</div></div>
        <div class="card kpi"><div class="label">🛒 Cosas por comprar</div><div class="value num">${faltan}</div><div class="delta">${comprados ? comprados + ' ya marcadas' : L.items.length + ' en total'}</div></div>
        <div class="card kpi"><div class="label">💵 Estimado</div><div class="value num">${L.total ? money(L.total) : '—'}</div><div class="delta">${L.conPrecio} con precio · ${L.sinPrecio} sin precio</div></div>
        <div class="card kpi"><div class="label">🏠 Ya en la despensa</div><div class="value num">${L.cubiertos.length}</div><div class="delta">no hay que comprarlas</div></div>
      </div>

      ${!L.comidas ? `<div class="card" style="margin-top:14px"><div class="empty">No hay nada planeado en ${esc(r.label)}.<br />Ve a <b>Semana</b> y arma el menú: la lista de mercado se calcula sola con los ingredientes de cada receta.</div></div>` : `
      <div class="toolbar" style="margin-top:14px">
        ${r.guardable ? '<button class="btn sm primary" id="mSave">💾 Guardar la lista</button>' : '<span class="small muted">Para marcar y guardar precios, cambia a "por mes".</span>'}
        <button class="btn sm" id="mCopy">📋 Copiar texto</button>
        <button class="btn sm" id="mCsv">⬇ CSV</button>
        <button class="btn sm" id="mMail">📧 A mi correo</button>
        ${comprados && r.guardable ? '<button class="btn sm" id="mReset">↻ Desmarcar todo</button>' : ''}
      </div>
      <p class="small muted">Las cantidades ya están sumadas: si un plato va al almuerzo y a la cena, cuenta doble. Escribe el precio de lo que compres y la próxima lista se estima sola.</p>

      ${L.grupos.map((g) => `<div class="mkt-group">
        <h3>${g.icono} ${esc(g.nombre)} <span class="n">${g.items.length}</span></h3>
        <div class="card" style="padding:8px 14px"><div class="mkt">${g.items.map((it) => mktItemHtml(it, r.guardable)).join('')}</div></div>
      </div>`).join('')}

      ${L.sobras.length ? `<div class="mkt-group"><h3>♻️ De las sobras del día anterior <span class="n">no se compra</span></h3>
        <div class="card"><div class="nota"><span>ℹ️</span><span>Estos platos usan lo que quedó del día anterior: ${esc(L.sobras.map((x) => `${x.nombre} (${cant(x.cantidad, x.unidad)})`).join(', '))}. Si no te queda, tendrás que cocinarlo aparte.</span></div></div></div>` : ''}

      ${L.cubiertos.length ? `<div class="mkt-group"><h3>🏠 Ya está en la despensa <span class="n">${L.cubiertos.length}</span></h3>
        <div class="card"><div class="nota"><span>✓</span><span>${esc(L.cubiertos.map((x) => x.nombre).join(', '))}</span></div></div></div>` : ''}
      `}`;

    $('mModo').addEventListener('change', (e) => {
      if (e.target.value === 'semana') {
        const d = M.semana(st.lunes);
        st.mkt = { modo: 'semana', mes: M.monthKey(d[0]), desde: d[0], hasta: d[6] };
      } else st.mkt = { modo: 'mes', mes: M.monthKey(M.today()) };
      renderMercado();
    });
    if ($('mMes')) {
      $('mMes').addEventListener('change', (e) => { if (e.target.value) { st.mkt.mes = e.target.value; renderMercado(); } });
      $('mEste').addEventListener('click', () => { st.mkt.mes = M.monthKey(M.today()); renderMercado(); });
      $('mProx').addEventListener('click', () => { st.mkt.mes = M.monthKey(M.addMonths(M.today().slice(0, 8) + '01', 1)); renderMercado(); });
    }
    if (!L.comidas) return;
    if ($('mSave')) $('mSave').addEventListener('click', () => guardarLista(true));
    $('mCopy').addEventListener('click', copiarLista);
    $('mCsv').addEventListener('click', listaCsv);
    $('mMail').addEventListener('click', enviarLista);
    if ($('mReset')) $('mReset').addEventListener('click', async () => {
      L.items.forEach((x) => { x.comprado = false; });
      await guardarLista(true);
      renderMercado();
    });
    $('view').querySelectorAll('[data-chk]').forEach((c) => c.addEventListener('change', () => {
      const it = L.items.find((x) => x.clave === c.dataset.chk);
      if (!it) return;
      it.comprado = c.checked;
      c.closest('.mkt-item').classList.toggle('ok', c.checked);
      guardarListaPronto();
    }));
    $('view').querySelectorAll('[data-precio]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const it = L.items.find((x) => x.clave === inp.dataset.precio);
        if (!it) return;
        it.precio = numero(inp.value);
        inp.value = it.precio ? fmtMiles(it.precio) : '';
        guardarListaPronto();
      });
    });
  }

  function mktItemHtml(it, guardable) {
    const receta = it.recetas.length ? `para ${it.recetas.slice(0, 2).join(', ')}${it.recetas.length > 2 ? ` y ${it.recetas.length - 2} más` : ''}` : '';
    return `<div class="mkt-item ${it.comprado ? 'ok' : ''}">
      <input type="checkbox" data-chk="${esc(it.clave)}" ${it.comprado ? 'checked' : ''} ${guardable ? '' : 'disabled'} aria-label="Comprado: ${esc(it.nombre)}" />
      <div class="nm">${esc(it.nombre)}<small>${esc(receta)}${it.enCasa ? ` · tienes ${cant(it.enCasa, it.unidad)} en casa` : ''}</small></div>
      <div class="q">${esc(cant(it.comprar, it.unidad))}</div>
      <div class="p"><input type="text" inputmode="numeric" data-precio="${esc(it.clave)}" value="${it.precio ? esc(fmtMiles(it.precio)) : ''}" placeholder="$ precio" ${guardable ? '' : 'disabled'} aria-label="Precio de ${esc(it.nombre)}" /></div>
    </div>`;
  }

  function guardarListaPronto() {
    if (st.pendiente) clearTimeout(st.pendiente);
    setSync('Guardando…');
    st.pendiente = setTimeout(() => guardarLista(false), 1500);
  }

  async function guardarLista(avisar) {
    if (st.pendiente) { clearTimeout(st.pendiente); st.pendiente = null; }
    const L = st.lista;
    if (!L || !L.rango.guardable) return;
    const periodo = L.rango.periodo;
    const items = L.items.map((x) => ({
      nombre: x.nombre, cantidad: x.comprar, unidad: x.unidad, categoria: x.categoria,
      precio: x.precio || 0, comprado: !!x.comprado, nota: x.recetas.slice(0, 3).join(', '),
    }));
    try {
      const res = await api('cocinaLista', { periodo, items });
      st.data.mercado = st.data.mercado.filter((x) => x.periodo !== periodo).concat(res.items || []);
      if (avisar) toast('✓ Lista guardada');
    } catch (e) { toast('No se pudo guardar la lista: ' + e.message, 4000); }
  }

  function listaTexto() {
    const L = st.lista;
    const lineas = [`🛒 Mercado — ${L.rango.label}`, `${L.comidas} comidas planeadas · ${L.items.length} cosas`, ''];
    L.grupos.forEach((g) => {
      lineas.push(`${g.icono} ${g.nombre.toUpperCase()}`);
      g.items.forEach((it) => lineas.push(`${it.comprado ? '[x]' : '[ ]'} ${it.nombre} — ${cant(it.comprar, it.unidad)}${it.precio ? ` (${money(it.precio)})` : ''}`));
      lineas.push('');
    });
    if (L.total) lineas.push(`Estimado: ${money(L.total)}`);
    return lineas.join('\n');
  }

  async function copiarLista() {
    const txt = listaTexto();
    try { await navigator.clipboard.writeText(txt); toast('📋 Lista copiada: pégala en WhatsApp'); }
    catch (e) {
      openModal({ title: 'Lista de mercado', body: `<textarea rows="16" readonly style="font-size:.85rem">${esc(txt)}</textarea><p class="small muted">Selecciona el texto y cópialo.</p>`, foot: '<button class="btn" id="txClose">Cerrar</button>', onMount: () => $('txClose').addEventListener('click', closeModal) });
    }
  }

  function listaCsv() {
    const L = st.lista;
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cols = ['categoria', 'producto', 'cantidad', 'unidad', 'precio', 'comprado', 'recetas'];
    const body = L.items.map((it) => [M.categoria(it.categoria).nombre, it.nombre, Math.round(it.comprar * 100) / 100, it.unidad, it.precio || '', it.comprado ? 'sí' : '', it.recetas.join(' / ')].map(q).join(';'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + cols.join(';') + '\n' + body.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `mercado-${L.rango.periodo}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function enviarLista(e) {
    const btn = e && e.target;
    if (btn) btn.disabled = true;
    try {
      await api('cocinaEmail', { asunto: `🛒 Mercado — ${st.lista.rango.label}`, texto: listaTexto() });
      toast('📧 Te lo envié a tu correo');
    } catch (er) { toast('No se pudo enviar: ' + er.message, 4000); }
    if (btn) btn.disabled = false;
  }

  // ================= Vista: Despensa =================
  function renderDespensa() {
    const lista = st.data.despensa.slice().sort((a, b) => (M.categoria(a.categoria).orden - M.categoria(b.categoria).orden) || a.nombre.localeCompare(b.nombre, 'es'));
    $('view').innerHTML = `
      <div class="card">
        <div class="card-head"><h2>Lo que ya hay en casa</h2><button class="btn sm primary" id="dNew">＋ Agregar</button></div>
        <p class="small muted">Lo que apuntes aquí se resta de la lista de mercado. Sirve para no volver a comprar el arroz o el aceite que todavía tienes.</p>
        <div class="list">${lista.length ? lista.map((d) => `<div class="row" data-desp="${esc(d.id)}">
          <div class="ico">${M.categoria(d.categoria).icono}</div>
          <div class="body"><div class="title">${esc(d.nombre)}</div><div class="sub">${esc(M.categoria(d.categoria).nombre)}${d.actualizado ? ' · ' + fechaCorta(d.actualizado) : ''}</div></div>
          <div class="num muted">${esc(cant(M.aBase(d.cantidad, d.unidad).q, M.aBase(d.cantidad, d.unidad).u))}</div>
        </div>`).join('') : '<div class="empty">Todavía no has registrado nada. No es obligatorio: la lista funciona igual.</div>'}</div>
      </div>`;
    $('dNew').addEventListener('click', () => despensaForm());
    $('view').querySelectorAll('[data-desp]').forEach((r) => r.addEventListener('click', () => despensaForm(st.data.despensa.find((x) => x.id === r.dataset.desp))));
  }

  // ================= Vista: Ajustes =================
  function renderAjustes() {
    const c = cfg();
    const u = st.data.user || {};
    $('view').innerHTML = `
      <div class="grid g2">
        <div class="card"><h2>Preferencias</h2>
          <div class="form-grid">
            <label class="f">Personas en casa<input type="number" id="pPers" min="1" max="20" value="${esc(String(c.personas))}" /><span class="small muted">Porciones que se proponen por comida.</span></label>
            <label class="check full"><input type="checkbox" id="pCena" ${c.cenaIgualAlmuerzo ? 'checked' : ''}/> La cena es lo mismo del almuerzo (se cocina una sola vez para las dos)</label>
          </div>
          <div class="btn-row" style="margin-top:14px"><button class="btn primary" id="pSave">Guardar</button></div>
        </div>
        <div class="card"><h2>Recetario base</h2>
          <p class="small muted">33 platos caseros (10 desayunos y 23 principales) con su paso a paso, sus ingredientes y las cantidades para 4 personas: lentejas, frijoles, sancocho, chicharrón, costillas, pescado, sopas, asados y más. No duplica las que ya tengas.</p>
          <div class="btn-row"><button class="btn primary" id="aSeed">📖 Cargar recetario base</button></div>
          <h2 style="margin-top:18px">Datos</h2>
          <div class="btn-row"><button class="btn" id="aCsv">⬇ Exportar recetas (CSV)</button><button class="btn" id="aReload">↻ Recargar</button><button class="btn danger" id="aOut">↩ Cerrar sesión</button></div>
        </div>
      </div>
      <div class="card" style="margin-top:14px"><h2>Tu cuenta</h2>
        <p>${esc(u.name || '')} <span class="muted">${esc(u.email || '')}</span></p>
        <p class="small muted">${esOwner() ? 'Eres el dueño: también tienes acceso a <a href="finanzas.html">tus finanzas</a>.' : 'Tienes acceso al recetario de esta casa. Las finanzas son privadas del dueño.'}</p>
        <p class="small muted">Para dar acceso a otra persona, agrega su correo a la propiedad <code>COCINA_EMAILS</code> del Apps Script (separados por coma) y agrégala como usuario de prueba en la pantalla de consentimiento de Google.</p>
      </div>`;

    $('pSave').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        st.data.config = await api('cocinaConfig', { config: { personas: Number($('pPers').value) || 4, cenaIgualAlmuerzo: $('pCena').checked } });
        toast('✓ Guardado');
        renderAjustes();
      } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
    });
    $('aSeed').addEventListener('click', ofrecerRecetario);
    $('aCsv').addEventListener('click', recetasCsv);
    $('aReload').addEventListener('click', async () => { try { st.data = await api('cocinaBootstrap'); toast('Datos actualizados'); render(); } catch (e) { toast('Error: ' + e.message); } });
    $('aOut').addEventListener('click', () => logout());
  }

  function recetasCsv() {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cols = ['receta', 'tipo', 'proteina', 'porciones', 'minutos', 'ingrediente', 'cantidad', 'unidad', 'categoria'];
    const rows = [];
    recetas().forEach((r) => ingsDe(r.id).forEach((i) => rows.push([r.nombre, r.tipo, r.proteina, r.porciones, r.tiempoMin, i.nombre, i.cantidad, i.unidad, M.categoria(i.categoria).nombre].map(q).join(';'))));
    if (!rows.length) return toast('No hay recetas para exportar');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + cols.join(';') + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `recetas-${M.today()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ================= Recetario base =================
  function ofrecerRecetario() {
    const libro = window.RECETARIO || [];
    const existentes = {};
    st.data.recetas.forEach((r) => { existentes[M.normTxt(r.nombre)] = 1; });
    const nuevas = libro.filter((x) => !existentes[M.normTxt(x.receta.nombre)]);
    openModal({
      title: '📖 Recetario base',
      body: `<p>El recetario trae <b>${libro.length}</b> platos caseros con su paso a paso y sus ingredientes para 4 personas.</p>
        <p class="muted">${nuevas.length ? `Se van a agregar <b>${nuevas.length}</b>. Las ${libro.length - nuevas.length} que ya tienes no se tocan.` : 'Ya tienes todas las recetas del recetario base.'}</p>
        ${nuevas.length ? `<div class="preview-box"><b>Se agregarán:</b><div class="small muted" style="margin-top:6px">${esc(nuevas.slice(0, 12).map((x) => x.receta.nombre).join(' · '))}${nuevas.length > 12 ? ` … y ${nuevas.length - 12} más` : ''}</div></div>` : ''}
        <div id="seedProg" class="small muted"></div>`,
      foot: `<button class="btn" id="sCancel">Cerrar</button>${nuevas.length ? '<button class="btn primary" id="sOk">Cargar</button>' : ''}`,
      onMount: () => {
        $('sCancel').addEventListener('click', closeModal);
        if (!$('sOk')) return;
        $('sOk').addEventListener('click', async (e) => {
          e.target.disabled = true;
          let creadas = 0;
          try {
            for (let i = 0; i < nuevas.length; i += 6) {
              const lote = nuevas.slice(i, i + 6);
              $('seedProg').textContent = `Cargando ${Math.min(i + lote.length, nuevas.length)} de ${nuevas.length}…`;
              const res = await api('cocinaSeed', { recetas: lote });
              creadas += res.creadas || 0;
            }
            st.data = await api('cocinaBootstrap');
            closeModal();
            toast(`✓ ${creadas} recetas cargadas`);
            render();
          } catch (er) {
            $('seedProg').textContent = 'Error: ' + er.message;
            e.target.disabled = false;
          }
        });
      },
    });
  }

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

  // ================= Ver una receta =================
  /** ctx: { fecha, comida, porciones } cuando se abre desde el menú de un día. */
  function verReceta(r, ctx) {
    if (!r) return;
    const c = ctx || {};
    let porciones = Number(c.porciones) || Number(r.porciones) || cfg().personas;
    const pasos = M.pasosDe(r);
    const base = ingsDe(r.id);

    const ingsHtml = () => {
      const escaladas = M.escalar(base, r, porciones);
      if (!escaladas.length) return '<div class="empty">Esta receta todavía no tiene ingredientes. Edítala para agregarlos (así entra en la lista de mercado).</div>';
      return `<div class="ings">${escaladas.map((x) => {
        const b = M.aBase(x.cantidad, x.unidad);
        return `<div class="ing"><span class="q">${esc(cant(b.q, b.u))}</span><span class="n">${esc(x.nombre)}${x.nota ? ` <span class="o">(${esc(x.nota)})</span>` : ''}</span></div>`;
      }).join('')}</div>`;
    };

    openModal({
      title: `${r.icono || '🍽️'} ${r.nombre}`,
      body: `
        <div class="rec-meta">
          <span class="tag">${esc(r.tipo)}</span>
          ${r.proteina ? `<span class="tag prot">${esc(r.proteina)}</span>` : ''}
          ${r.tiempoMin ? `<span class="tag">⏱️ ${r.tiempoMin} min</span>` : ''}
          <span class="tag">${esc(r.dificultad || 'Fácil')}</span>
          ${M.tagsDe(r).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
        </div>
        ${c.fecha ? `<p class="small muted">${esc(cap(c.comida))} de ${esc(fechaLarga(c.fecha))}</p>` : ''}
        <div class="porc">
          <span class="small muted" style="flex:1">Cocinar para</span>
          <button class="btn sm" id="pMenos" aria-label="Menos porciones">−</button>
          <b id="pNum">${porciones}</b>
          <span class="small muted">porciones</span>
          <button class="btn sm" id="pMas" aria-label="Más porciones">＋</button>
        </div>
        <div><h3 style="margin:0 0 8px;font-size:.95rem">🧺 Ingredientes</h3><div id="recIngs">${ingsHtml()}</div></div>
        <div><h3 style="margin:0 0 8px;font-size:.95rem">👩‍🍳 Paso a paso <span class="small muted">(toca cada paso cuando lo termines)</span></h3>
          ${pasos.length ? `<ol class="pasos" id="recPasos">${pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : '<div class="empty">Sin pasos todavía.</div>'}</div>
        ${r.tips ? `<div class="tip">💡 ${esc(r.tips)}</div>` : ''}`,
      foot: `<button class="btn" id="rEdit" style="margin-right:auto">✎ Editar</button>
        ${c.fecha ? `<button class="btn danger" id="rQuitar">Quitar del día</button><button class="btn" id="rCambiar">Cambiar</button>` : ''}
        <button class="btn primary" id="rClose">Listo</button>`,
      onMount: () => {
        const pinta = () => { $('pNum').textContent = porciones; $('recIngs').innerHTML = ingsHtml(); };
        $('pMenos').addEventListener('click', () => { porciones = Math.max(1, porciones - 1); pinta(); });
        $('pMas').addEventListener('click', () => { porciones = Math.min(40, porciones + 1); pinta(); });
        if ($('recPasos')) $('recPasos').addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) li.classList.toggle('ok'); });
        $('rClose').addEventListener('click', closeModal);
        $('rEdit').addEventListener('click', () => recetaForm(r));
        if ($('rCambiar')) $('rCambiar').addEventListener('click', () => elegirReceta(c.fecha, c.comida));
        if ($('rQuitar')) $('rQuitar').addEventListener('click', async () => {
          try { await quitarDelMenu(c.fecha, c.comida); closeModal(); toast('Quitado'); render(); }
          catch (er) { toast('Error: ' + er.message); }
        });
      },
    });
  }

  // ================= Elegir receta para un día =================
  function elegirReceta(fecha, comida) {
    const sugerido = comida === 'Desayuno' ? 'Desayuno' : 'Principal';
    const almuerzo = st.data.menu.find((m) => m.fecha === fecha && m.comida === 'Almuerzo');
    openModal({
      title: `${comida} · ${fechaLarga(fecha)}`,
      body: `
        <div class="toolbar" style="margin:0">
          <input type="search" id="eQ" placeholder="🔎 Buscar…" autocomplete="off" />
          <select id="eTipo" aria-label="Tipo"><option value="">Todos</option>${M.TIPOS.map((t) => `<option ${t === sugerido ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        </div>
        <div class="form-grid">
          <label class="f">Porciones<input type="number" id="ePorc" min="1" max="40" value="${esc(String(cfg().personas))}" /></label>
          ${comida === 'Almuerzo' ? `<label class="check" style="align-self:end"><input type="checkbox" id="eCena" ${cfg().cenaIgualAlmuerzo ? 'checked' : ''}/> También para la cena</label>` : ''}
        </div>
        ${comida === 'Cena' && almuerzo && recetaById(almuerzo.recetaId) ? `<button class="btn" id="eIgual">↺ Lo mismo del almuerzo (${esc(recetaById(almuerzo.recetaId).nombre)})</button>` : ''}
        <div id="eLista" class="list" style="max-height:46vh;overflow-y:auto"></div>`,
      foot: '<button class="btn" id="eNueva" style="margin-right:auto">＋ Nueva receta</button><button class="btn" id="eCancel">Cancelar</button>',
      onMount: () => {
        const pinta = () => {
          const q = M.normTxt($('eQ').value);
          const tipo = $('eTipo').value;
          const ult = M.ultimoUso(st.data.menu);
          const lista = recetasActivas()
            .filter((r) => (!tipo || r.tipo === tipo) && (!q || M.normTxt(`${r.nombre} ${r.tags} ${r.proteina}`).includes(q)))
            .sort((a, b) => (ult[a.id] || '').localeCompare(ult[b.id] || '') || a.nombre.localeCompare(b.nombre, 'es'));
          $('eLista').innerHTML = lista.length ? lista.map((r) => `<div class="row" data-pick="${esc(r.id)}">
            <div class="ico">${esc(r.icono || '🍽️')}</div>
            <div class="body"><div class="title">${esc(r.nombre)}</div>
              <div class="sub">${esc(r.proteina || r.tipo)}${r.tiempoMin ? ' · ' + r.tiempoMin + ' min' : ''}${ult[r.id] ? ' · última vez ' + fechaCorta(ult[r.id]) : ' · nunca'}</div></div>
            <span class="muted">›</span></div>`).join('') : '<div class="empty">No hay recetas con ese filtro.</div>';
          $('eLista').querySelectorAll('[data-pick]').forEach((row) => row.addEventListener('click', async () => {
            const porciones = Number($('ePorc').value) || cfg().personas;
            const tambien = !!($('eCena') && $('eCena').checked);
            try {
              await ponerEnMenu(fecha, comida, row.dataset.pick, porciones, tambien);
              closeModal();
              toast('✓ Listo');
              render();
            } catch (e) { toast('Error: ' + e.message); }
          }));
        };
        pinta();
        $('eQ').addEventListener('input', pinta);
        $('eTipo').addEventListener('change', pinta);
        $('eCancel').addEventListener('click', closeModal);
        $('eNueva').addEventListener('click', () => recetaForm(null, async (r) => {
          try { await ponerEnMenu(fecha, comida, r.id, Number(cfg().personas) || 4, comida === 'Almuerzo' && cfg().cenaIgualAlmuerzo); render(); } catch (e) { toast('Error: ' + e.message); }
        }));
        if ($('eIgual')) $('eIgual').addEventListener('click', async () => {
          try {
            await ponerEnMenu(fecha, 'Cena', almuerzo.recetaId, Number(almuerzo.porciones) || cfg().personas, false);
            closeModal(); toast('✓ Listo'); render();
          } catch (e) { toast('Error: ' + e.message); }
        });
      },
    });
  }

  // ================= Crear o editar receta =================
  const ingRowHtml = (x) => `<div class="ing-row">
    <input class="i-n" type="text" maxlength="60" placeholder="Ingrediente" value="${esc(x.nombre || '')}" aria-label="Ingrediente" />
    <input class="i-q" type="text" inputmode="decimal" placeholder="0" value="${esc(x.cantidad || '')}" aria-label="Cantidad" />
    <select class="i-u" aria-label="Unidad">${M.UNIDADES.map((u) => `<option value="${esc(u.id)}" ${String(x.unidad || 'g') === u.id ? 'selected' : ''}>${esc(u.id)}</option>`).join('')}</select>
    <select class="i-c" aria-label="Categoría">${M.CATEGORIAS.map((c) => `<option value="${esc(c.id)}" ${String(x.categoria || 'Verduras') === c.id ? 'selected' : ''}>${c.icono} ${esc(c.nombre)}</option>`).join('')}</select>
    <button type="button" class="btn sm ghost i-x" aria-label="Quitar ingrediente" title="Quitar">✕</button>
  </div>`;

  function recetaForm(r, despues) {
    const nueva = !r;
    const rec = Object.assign({ tipo: 'Principal', proteina: 'Pollo', porciones: cfg().personas, tiempoMin: 45, dificultad: 'Fácil', icono: '🍽️', activa: true, nombre: '', tags: '', pasos: '', tips: '' }, r || {});
    const ings = nueva ? [{}, {}, {}] : ingsDe(rec.id);
    const usos = nueva ? 0 : st.data.menu.filter((m) => m.recetaId === rec.id).length;

    openModal({
      title: nueva ? 'Nueva receta' : 'Editar receta',
      body: `<form id="rForm" class="form-grid" autocomplete="off">
          <label class="f full">Nombre del plato<input name="nombre" type="text" maxlength="60" required value="${esc(rec.nombre)}" placeholder="Ej. Lentejas guisadas con arroz" /></label>
          <label class="f">Tipo<select name="tipo">${M.TIPOS.map((t) => `<option ${rec.tipo === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
          <label class="f">Proteína principal<select name="proteina">${M.PROTEINAS.map((t) => `<option ${rec.proteina === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><span class="small muted">Sirve para que la semana no repita lo mismo.</span></label>
          <label class="f">Porciones que rinde<input name="porciones" type="number" min="1" max="40" value="${esc(String(rec.porciones))}" /></label>
          <label class="f">Minutos<input name="tiempoMin" type="number" min="0" max="600" value="${esc(String(rec.tiempoMin))}" /></label>
          <label class="f">Dificultad<select name="dificultad">${['Fácil', 'Media', 'Difícil'].map((t) => `<option ${rec.dificultad === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
          <label class="f">Icono<input name="icono" type="text" maxlength="4" value="${esc(rec.icono)}" placeholder="🍲" /></label>
          <label class="f full">Etiquetas<input name="tags" type="text" maxlength="80" value="${esc(rec.tags)}" placeholder="sopa, económico, rápido" /><span class="small muted">Separadas por coma. La etiqueta <b>sopa</b> limita que salgan muchas sopas en la semana.</span></label>
          <div class="full">
            <div class="card-head"><h3 style="margin:0;font-size:.95rem">🧺 Ingredientes <span class="small muted">para <b id="iPorc">${esc(String(rec.porciones))}</b> porciones</span></h3><button type="button" class="btn sm" id="iAdd">＋ Ingrediente</button></div>
            <div class="ing-rows" id="iRows">${(ings.length ? ings : [{}]).map(ingRowHtml).join('')}</div>
            <p class="small muted">Las cantidades son para las porciones que rinde la receta; la app las escala sola. Lo que uses de las sobras del día anterior ponlo en la categoría ♻️.</p>
          </div>
          <label class="f full">Paso a paso<textarea name="pasos" rows="9" placeholder="Un paso por línea.&#10;Sofríe la cebolla hasta que se vea traslúcida.&#10;Agrega el tomate y deja 10 minutos.">${esc(rec.pasos)}</textarea><span class="small muted">Un paso por línea. Sé concreto: tiempos, fuego y cómo saber que está listo.</span></label>
          <label class="f full">Truco o nota<textarea name="tips" rows="2" placeholder="Ej. Haz la olla doble: sirve para el almuerzo y la cena.">${esc(rec.tips)}</textarea></label>
          <label class="check full"><input type="checkbox" name="activa" ${rec.activa !== false ? 'checked' : ''}/> Activa (aparece al planear la semana)</label>
          <button type="submit" class="hidden"></button>
        </form>`,
      foot: `${nueva ? '' : '<button class="btn danger" id="rDel" style="margin-right:auto">Eliminar</button>'}<button class="btn" id="rCancel">Cancelar</button><button class="btn primary" id="rSave">Guardar</button>`,
      onMount: () => {
        const form = $('rForm');
        const rows = $('iRows');
        const agregar = () => { rows.insertAdjacentHTML('beforeend', ingRowHtml({})); rows.lastElementChild.querySelector('.i-n').focus(); };
        $('iAdd').addEventListener('click', agregar);
        form.elements.porciones.addEventListener('input', (e) => { $('iPorc').textContent = e.target.value || '?'; });
        rows.addEventListener('click', (e) => {
          if (!e.target.closest('.i-x')) return;
          const fila = e.target.closest('.ing-row');
          if (rows.children.length > 1) fila.remove(); else fila.querySelectorAll('input').forEach((i) => { i.value = ''; });
        });
        $('rCancel').addEventListener('click', closeModal);
        form.addEventListener('submit', (e) => { e.preventDefault(); $('rSave').click(); });

        $('rSave').addEventListener('click', async (e) => {
          const el = form.elements;
          const data = {
            ...rec,
            nombre: el.nombre.value.trim(), tipo: el.tipo.value, proteina: el.proteina.value,
            porciones: Number(el.porciones.value) || 4, tiempoMin: Number(el.tiempoMin.value) || 0,
            dificultad: el.dificultad.value, icono: el.icono.value.trim() || '🍽️', tags: el.tags.value.trim(),
            pasos: el.pasos.value.trim(), tips: el.tips.value.trim(), activa: el.activa.checked,
          };
          if (!data.nombre) return toast('Ponle nombre al plato');
          const ingredientes = [...rows.querySelectorAll('.ing-row')].map((f) => ({
            nombre: f.querySelector('.i-n').value.trim(),
            cantidad: numero(f.querySelector('.i-q').value),
            unidad: f.querySelector('.i-u').value,
            categoria: f.querySelector('.i-c').value,
          })).filter((x) => x.nombre);
          e.target.disabled = true;
          try {
            const saved = await guardar('recetas', data);
            const res = await api('cocinaIngs', { recetaId: saved.id, ingredientes });
            st.data.recetaIng = st.data.recetaIng.filter((x) => x.recetaId !== saved.id).concat(res.ingredientes || []);
            closeModal();
            toast('✓ Receta guardada');
            if (despues) await despues(saved);
            render();
          } catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
        });

        if ($('rDel')) $('rDel').addEventListener('click', async () => {
          if (!confirm(usos ? `Esta receta está en ${usos} día(s) del menú. Si la eliminas, esos días quedan vacíos. ¿Eliminar?` : '¿Eliminar esta receta con sus ingredientes?')) return;
          try { await borrar('recetas', rec.id); closeModal(); toast('Eliminada'); render(); }
          catch (er) { toast('Error: ' + er.message); }
        });
      },
    });
  }

  // ================= Despensa: formulario =================
  function despensaForm(d) {
    const rec = Object.assign({ nombre: '', cantidad: 0, unidad: 'g', categoria: 'Granos', actualizado: M.today() }, d || {});
    openModal({
      title: d ? 'Editar producto' : 'Agregar a la despensa',
      body: `<form id="dForm" class="form-grid" autocomplete="off">
          <label class="f full">Producto<input name="nombre" type="text" maxlength="60" value="${esc(rec.nombre)}" placeholder="Ej. Arroz" /><span class="small muted">Escríbelo igual que en las recetas para que se descuente.</span></label>
          <label class="f">Cantidad<input name="cantidad" type="text" inputmode="decimal" value="${esc(String(rec.cantidad || ''))}" /></label>
          <label class="f">Unidad<select name="unidad">${M.UNIDADES.map((u) => `<option value="${esc(u.id)}" ${rec.unidad === u.id ? 'selected' : ''}>${esc(u.label)}</option>`).join('')}</select></label>
          <label class="f full">Categoría<select name="categoria">${M.CATEGORIAS.filter((c) => !c.noSeCompra).map((c) => `<option value="${esc(c.id)}" ${rec.categoria === c.id ? 'selected' : ''}>${c.icono} ${esc(c.nombre)}</option>`).join('')}</select></label>
          <button type="submit" class="hidden"></button>
        </form>`,
      foot: `${d ? '<button class="btn danger" id="dDel" style="margin-right:auto">Eliminar</button>' : ''}<button class="btn" id="dCancel">Cancelar</button><button class="btn primary" id="dSave">Guardar</button>`,
      onMount: () => {
        const form = $('dForm');
        form.addEventListener('submit', (e) => { e.preventDefault(); $('dSave').click(); });
        $('dCancel').addEventListener('click', closeModal);
        $('dSave').addEventListener('click', async (e) => {
          const el = form.elements;
          const data = { ...rec, nombre: el.nombre.value.trim(), cantidad: numero(el.cantidad.value), unidad: el.unidad.value, categoria: el.categoria.value, actualizado: M.today() };
          if (!data.nombre) return toast('Ponle nombre al producto');
          e.target.disabled = true;
          try { await guardar('despensa', data); closeModal(); toast('✓ Guardado'); render(); }
          catch (er) { toast('Error: ' + er.message); e.target.disabled = false; }
        });
        if ($('dDel')) $('dDel').addEventListener('click', async () => {
          if (!confirm('¿Quitar este producto de la despensa?')) return;
          try { await borrar('despensa', rec.id); closeModal(); toast('Eliminado'); render(); }
          catch (er) { toast('Error: ' + er.message); }
        });
      },
    });
  }

  // ================= Eventos globales =================
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });
  $('fab').addEventListener('click', () => {
    if (st.view === 'recetas') return recetaForm();
    if (st.view === 'despensa') return despensaForm();
    if (!st.data.recetas.length) return ofrecerRecetario();
    const hoy = M.today();
    const falta = M.COMIDAS.find((c) => !st.data.menu.some((m) => m.fecha === hoy && m.comida === c));
    if (falta) return elegirReceta(hoy, falta);
    st.lunes = M.startOfWeek(hoy);
    go('semana');
    toast('Hoy ya está completo 🙂');
  });
  $('logoutSide').addEventListener('click', () => logout());
  $('logoutTop').addEventListener('click', () => { if (confirm('¿Cerrar sesión?')) logout(); });
  window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (st.data && h !== st.view && VIEWS.some((v) => v.id === h)) go(h); });
  window.addEventListener('beforeunload', () => { if (st.pendiente) guardarLista(false); });

  initGoogle();
})();
