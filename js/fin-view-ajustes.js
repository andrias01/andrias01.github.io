/* Finanzas · pantalla «Ajustes». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.ajustes = function (A) {
    const {
      C, $, esc, V, st, cfg, money, dateShort, truthy, toast, centros, api, logout, normalizarData,
      tarjetasConEstado, metasEstado, prestamosEstado, prestamosVivos, status, exportCsv,
      openCentroForm, openCuentaForm,
    } = A;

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
        <div class="card" style="margin-top:14px"><div class="card-head"><h2>Préstamos</h2><button class="btn sm primary" id="addPrestamoAj">＋ Nuevo</button></div>
          <div class="list">${prestamosEstado().map((x) => `<div class="row" data-prestamo="${esc(x.id)}"><div class="ico">🏦</div>
            <div class="body"><div class="title">${esc(x.nombre)} ${x.activo === false ? '<span class="small muted">(inactivo)</span>' : ''}</div>
            <div class="sub">${esc(x.entidad || 'Sin entidad')} · ${money(x.monto)} a ${x.estado.n} cuotas de ${money(x.estado.cuotaTipica)} · vas en la ${x.estado.pagadas}</div></div><span class="muted">›</span></div>`).join('') || '<div class="empty">Sin préstamos registrados.</div>'}</div></div>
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
      $('addPrestamoAj').addEventListener('click', () => V.prestamos.openForm());
      $('view').querySelectorAll('[data-prestamo]').forEach((r) => r.addEventListener('click', () => V.prestamos.openForm(st.data.prestamos.find((x) => x.id === r.dataset.prestamo))));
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
      prestamosVivos().forEach((p) => {
        const e = p.estado;
        if (e.atrasadas.length) items.push(`🏦 ${p.nombre}: ${e.atrasadas.length} cuota(s) sin registrar`);
        else if (e.diasAlPago <= cfg().diasAviso) items.push(`🏦 ${p.nombre}: cuota de ${money(e.proxima.cuota)} ${e.diasAlPago === 0 ? 'hoy' : 'el ' + dateShort(e.proxima.fecha)}`);
      });
      if (!items.length) return;
      try { new Notification('Recordatorios de finanzas', { body: items.slice(0, 4).join('\n') }); localStorage.setItem('fin_notif_day', C.today()); } catch (e) { /* algunos móviles solo permiten notificaciones desde un service worker */ }
    }

    return { render: renderAjustes, browserNotify };
  };
})();
