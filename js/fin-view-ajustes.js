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

    /**
     * Preferencias que ajustan las recomendaciones. Todas en porcentaje entero.
     * El valor por defecto NO se repite aquí: sale de C.UMBRALES, el mismo que usan
     * los cálculos y el correo diario. Así la app y el correo nunca dicen cosas distintas.
     *
     * Cada campo es [clave, etiqueta, ayuda, mínimo, máximo].
     */
    const GRUPOS = [
      ['Cuánto quieres ahorrar', [
        ['metaAhorro', 'Ahorro mínimo sano (%)', 'Si ahorras menos de esto de lo que ganas, te lo advierto.', 1, 90],
        ['metaAhorroBuena', 'Ahorro que te deja tranquilo (%)', 'A partir de aquí te felicito en vez de advertirte.', 1, 95],
      ]],
      ['Cuándo avisarte de tus gastos', [
        ['maxGastoIngreso', 'Tope de gasto sobre lo que ganas (%)', 'Gastar más de esto de tus ingresos es grave.', 10, 200],
        ['subidaGastos', 'Subida que merece alerta (%)', 'Cuánto pueden subir tus gastos frente al periodo anterior antes de avisarte.', 1, 200],
        ['concentracionCentro', 'Concentración en un solo centro (%)', 'Si un centro de costo se lleva más de esto, te lo señalo.', 10, 100],
        ['avisoTope', 'Aviso al acercarte a un tope (%)', 'A qué porcentaje del tope mensual de un centro te aviso.', 10, 100],
      ]],
      ['Tus tarjetas de crédito', [
        ['limiteUso', 'Uso sano del cupo (%)', 'Por encima de esto dejo de recomendarte usar la tarjeta.', 5, 100],
        ['usoTarjetaCritico', 'Uso que ya es crítico (%)', 'A partir de aquí la alerta pasa de «atención» a «urgente».', 5, 100],
      ]],
      ['Tus préstamos', [
        ['avisoCuotaIngreso', 'Cuotas sobre ingresos: alerta (%)', 'Cuánto pueden pesar las cuotas de tus préstamos antes de avisarte.', 1, 100],
        ['maxCuotaIngreso', 'Cuotas sobre ingresos: crítico (%)', 'Lo sano es no pasar del 30% de lo que ganas.', 1, 100],
      ]],
    ];

    /** Pares que tienen que ir en orden para que las alertas tengan sentido. */
    const COHERENCIA = [
      ['metaAhorro', 'metaAhorroBuena', 'El ahorro que te deja tranquilo tiene que ser mayor que el mínimo sano.'],
      ['limiteUso', 'usoTarjetaCritico', 'El uso crítico del cupo tiene que ser mayor que el uso sano.'],
      ['avisoCuotaIngreso', 'maxCuotaIngreso', 'El nivel crítico de las cuotas tiene que ser mayor que el de alerta.'],
    ];

    const UMB = () => C.UMBRALES || {};
    /** Valor efectivo de un umbral: lo que guardaste, o el recomendado por el cálculo. */
    const umbral = (k) => Number(cfg()[k]) || Number(UMB()[k]) || '';
    const campoPct = (f) => `<label class="f" data-umbral="${esc(f[0])}">${esc(f[1])}
      <input type="number" id="u_${esc(f[0])}" min="${esc(f[3])}" max="${esc(f[4])}" step="1" value="${esc(umbral(f[0]))}" />
      <span class="small muted">${esc(f[2])}</span></label>`;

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

        <div class="card" style="margin-top:14px">
          <div class="card-head"><h2>Preferencias y recomendaciones</h2><span class="small muted">Lo que la app mira para decidir qué aconsejarte</span></div>
          <h3 class="section-title" style="margin-top:4px">General</h3>
          <div class="form-grid">
            <label class="f">Moneda<select id="pMoneda">${['COP', 'USD', 'EUR', 'MXN', 'PEN', 'CLP', 'ARS'].map((m) => `<option ${c.moneda === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
              <span class="small muted">Con la que se muestran los montos.</span></label>
            <label class="f">Avisar con (días de anticipación)<input type="number" id="pAviso" min="0" max="15" value="${esc(c.diasAviso)}" />
              <span class="small muted">Cuántos días antes de un corte, un pago o una cuota te aviso.</span></label>
            <label class="check full"><input type="checkbox" id="pEmail" ${truthy(c.emailAlertas) ? 'checked' : ''}/> Enviarme recordatorios por correo cada día a las 7 a.m. (solo si hay algo pendiente)</label>
          </div>
          ${GRUPOS.map((g) => `<h3 class="section-title">${esc(g[0])}</h3>
            <div class="form-grid">${g[1].map(campoPct).join('')}</div>`).join('')}
          <div class="preview-box small" id="pCoherencia" style="margin-top:14px"></div>
          <div class="btn-row" style="margin-top:14px">
            <button class="btn primary" id="pSave">Guardar preferencias</button>
            <button class="btn" id="pReset">↺ Restablecer recomendados</button>
            <button class="btn" id="pTest">📧 Correo de prueba</button>
            <button class="btn" id="pNotif">🔔 Notificaciones del navegador</button>
          </div>
        </div>

        <div class="grid g2" style="margin-top:14px">
          <div class="card"><h2>Lector de facturas con IA</h2>
            <p>${ia.configurada ? status('bien', 'Activo') + ` <span class="muted small">Proveedor: ${esc(ia.proveedor)}</span>` : status('alerta', 'Sin configurar')}</p>
            <p class="small muted">Toma una foto de una factura, recibo o desprendible de nómina desde el botón ＋ → "Escanear". La IA llena el formulario y tú validas antes de guardar.
            ${ia.configurada ? '' : 'Para activarlo agrega <code>AI_PROVIDER</code> = <code>openai</code> y tu clave <code>OPENAI_API_KEY</code> en las Propiedades del script de Apps Script. Mira el README.'}</p>
          </div>
          <div class="card"><h2>Datos</h2>
            <p class="small muted">Tus movimientos salen tal como están guardados, con el préstamo al que pertenece cada cuota o abono.</p>
            <div class="btn-row"><button class="btn" id="dCsv">⬇ Exportar movimientos (CSV)</button><button class="btn" id="dReload">↻ Recargar</button><button class="btn danger" id="dLogout">↩ Cerrar sesión</button></div>
          </div>
        </div>`;

      $('addCentro').addEventListener('click', () => openCentroForm());
      $('addCuenta').addEventListener('click', () => openCuentaForm());
      $('view').querySelectorAll('[data-centro]').forEach((r) => r.addEventListener('click', () => openCentroForm(st.data.centros.find((x) => x.id === r.dataset.centro))));
      $('view').querySelectorAll('[data-cuenta]').forEach((r) => r.addEventListener('click', () => openCuentaForm(st.data.cuentas.find((x) => x.id === r.dataset.cuenta))));
      $('addPrestamoAj').addEventListener('click', () => V.prestamos.openForm());
      $('view').querySelectorAll('[data-prestamo]').forEach((r) => r.addEventListener('click', () => V.prestamos.openForm(st.data.prestamos.find((x) => x.id === r.dataset.prestamo))));

      const cadaUmbral = (fn) => GRUPOS.forEach((g) => g[1].forEach((f) => fn(f[0])));
      /** Lee los umbrales del formulario, sin validarlos. */
      const leerUmbrales = () => { const out = {}; cadaUmbral((k) => { out[k] = Number($('u_' + k).value) || 0; }); return out; };

      /** Revisa los pares que deben ir en orden y pinta el resumen. Devuelve el primer problema. */
      function revisarCoherencia() {
        const u = leerUmbrales();
        const malos = COHERENCIA.filter((x) => u[x[0]] && u[x[1]] && u[x[1]] <= u[x[0]]);
        $('pCoherencia').innerHTML = malos.length
          ? malos.map((x) => `⚠️ ${esc(x[2])}`).join('<br>')
          : `Con estas preferencias te avisaré cuando ahorres menos del <b>${esc(u.metaAhorro)}%</b> de lo que ganas,
             cuando un centro de costo pase el <b>${esc(u.avisoTope)}%</b> de su tope, cuando uses más del <b>${esc(u.limiteUso)}%</b>
             del cupo de una tarjeta y cuando las cuotas de tus préstamos pasen del <b>${esc(u.avisoCuotaIngreso)}%</b> de tus ingresos.`;
        return malos[0] || null;
      }
      cadaUmbral((k) => $('u_' + k).addEventListener('input', revisarCoherencia));
      revisarCoherencia();

      $('pReset').addEventListener('click', () => {
        cadaUmbral((k) => { $('u_' + k).value = Number(UMB()[k]) || ''; });
        revisarCoherencia();
        toast('Puse los valores recomendados. Falta guardar.');
      });

      $('pSave').addEventListener('click', async (e) => {
        const malo = revisarCoherencia();
        if (malo) return toast(malo[2]);
        e.target.disabled = true;
        try {
          st.data.config = await api('saveConfig', {
            config: Object.assign({
              moneda: $('pMoneda').value,
              diasAviso: Number($('pAviso').value) || 0,
              emailAlertas: $('pEmail').checked,
            }, leerUmbrales()),
          });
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
