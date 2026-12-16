/* Finanzas · pantalla «Préstamos». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.prestamos = function (A) {
    const {
      C, $, esc, V, st, money, pct, numMonto, fmtMiles, milesInput, dateLong, dateShort, monthName,
      norm, toast, centros, centrosActivos, cuentasActivas, start, render, mesRange, prestamosEstado,
      status, autocomplete, kpis, movRow, saveEntity, openModal, closeModal, entityForm,
      centroPrestamos,
    } = A;

    const PERIODICIDAD = [[7, 'Cada semana'], [15, 'Cada quincena'], [30, 'Cada mes'], [60, 'Cada 2 meses'], [90, 'Cada trimestre'], [180, 'Cada semestre'], [365, 'Cada año']];
    const periodicidadTxt = (d) => (PERIODICIDAD.find((x) => x[0] === Number(d)) || [0, `cada ${d} días`])[1].toLowerCase();
    const movsDe = (prestamoId) => st.data.movimientos.filter((m) => m.prestamoId === prestamoId).sort((a, b) => b.fecha.localeCompare(a.fecha));
    // Qué cuenta como abono a capital lo decide el cálculo, no la pantalla.
    const esAbono = (m) => C.esAbonoCapital(m);

    /**
     * De dónde puede salir la plata de una cuota o un abono: cualquier cuenta activa,
     * tarjetas de crédito y efectivo incluidos. Pagar una deuda con la tarjeta no la
     * borra (la traslada al cupo), pero es algo que la gente hace y hay que poder registrar.
     */
    const fuentesDePago = () => cuentasActivas();
    const esTarjeta = (id) => (cuentasActivas().find((x) => x.id === id) || {}).tipo === 'Crédito';

    function renderPrestamos() {
      const lista = prestamosEstado();
      const vivos = lista.filter((p) => !p.estado.pagado100);
      const deuda = C.sum(vivos, (p) => p.estado.saldo);
      const porPagar = C.sum(vivos, (p) => p.estado.faltaPagar);
      const interesesPend = C.sum(vivos, (p) => p.estado.interesesPendientes);
      const abonado = C.sum(lista, (p) => p.estado.abonado || 0);
      const ahorrado = C.sum(lista, (p) => p.estado.interesAhorrado || 0);
      const mes = mesRange(C.today().slice(0, 7));
      const cuotaMes = C.cuotasPrestamosEnRango(vivos, mes.desde, mes.hasta);
      const prox30 = C.cuotasPrestamosEnRango(vivos, C.today(), C.addDays(C.today(), 30));

      $('view').innerHTML = `
        <div class="kpis">
          <div class="card kpi"><div class="label">🏦 Lo que debes hoy</div><div class="value num">${money(deuda)}</div><div class="delta">${vivos.length} préstamo(s) activo(s)</div></div>
          <div class="card kpi"><div class="label">Cuotas de ${monthName(mes.desde.slice(0, 7))}</div><div class="value num">${money(cuotaMes)}</div><div class="delta">Próximos 30 días: <b class="num">${money(prox30)}</b></div></div>
          <div class="card kpi"><div class="label">Falta por pagar en total</div><div class="value num">${money(porPagar)}</div><div class="delta">Capital + intereses</div></div>
          <div class="card kpi"><div class="label">${abonado ? 'Abonado a capital' : 'Intereses que faltan'}</div><div class="value num">${money(abonado || interesesPend)}</div>
            <div class="delta">${abonado ? `te ahorraste <b class="num">${money(ahorrado)}</b> en intereses` : 'Lo que te cuesta el crédito'}</div></div>
        </div>
        <div class="toolbar" style="margin-top:16px"><p class="muted small" style="margin:0;flex:1 1 280px">Registra cuánto pediste, a cuántas cuotas, de cuánto, cuándo te cobran y con qué entidad. Cada cuota o abono que registres queda también como un egreso de la cuenta o tarjeta con la que pagaste.</p>
          <button class="btn primary sm" id="addPrestamo">＋ Nuevo préstamo</button></div>
        ${lista.length ? '' : '<div class="card empty">Aún no tienes préstamos registrados. Agrega uno con la entidad, el monto, el número de cuotas y la fecha de cobro.</div>'}
        <div class="grid g2">${lista.map((p) => {
          const e = p.estado;
          const fin = e.plan[e.n - 1];
          const original = e.planOriginal || e.plan;
          const movs = movsDe(p.id);
          return `<div class="card">
            <div class="cc" style="--cc:${e.pagado100 ? '#0aac23' : e.atrasadas.length ? '#dc3c3d' : '#338ced'}">
              <div class="card-head" style="margin:0;align-items:flex-start">
                <div><div class="cc-name">${esc(p.nombre)}</div><div class="cc-type">${esc(p.entidad || 'Sin entidad')}${p.tipo ? ' · ' + esc(p.tipo) : ''} · ${periodicidadTxt(p.periodicidadDias)}</div></div>
                ${status(e.semaforo, e.pagado100 ? 'Pagado' : e.atrasadas.length ? `${e.atrasadas.length} atrasada(s)` : e.diasAlPago === 0 ? 'Cobran hoy' : `En ${e.diasAlPago} d`)}
              </div>
              <div class="cc-big num">${money(e.saldo)}</div><div class="cc-type">te falta por abonar a la deuda</div>
            </div>
            <p style="margin:12px 0 8px">${esc(e.mensaje)}</p>
            <div class="bar" title="Capital que ya abonaste"><span class="${e.pagado100 ? 'good' : e.atrasadas.length ? 'crit' : ''}" style="width:${Math.min(100, e.progreso * 100).toFixed(1)}%"></span></div>
            <div class="small muted" style="margin-top:4px">Has abonado ${pct(e.progreso)} de lo que pediste (${money(p.monto)}) · vas en la cuota ${e.pagadas} de ${e.n}</div>
            ${e.abonado ? `<div class="preview-box small" style="margin-top:10px">💪 Llevas <b class="num">${money(e.abonado)}</b> en abonos a capital: te ahorras <b class="num">${money(e.interesAhorrado)}</b> de intereses${e.cuotasAhorradas ? ` y <b>${e.cuotasAhorradas} cuota(s)</b>` : ''}.</div>` : ''}
            <div class="facts">
              <div><div class="k">Valor de la cuota</div><b class="num">${money(e.cuotaTipica)}</b><div class="small muted">${periodicidadTxt(p.periodicidadDias)}${Number(p.seguro) ? ` · incluye ${money(p.seguro)} de seguro` : ''}</div></div>
              <div><div class="k">Próximo cobro</div><b>${e.proxima ? dateShort(e.proxima.fecha) : '—'}</b><div class="small muted">${e.proxima ? `${e.diasAlPago === 0 ? 'hoy' : e.diasAlPago > 0 ? `faltan ${e.diasAlPago} día(s)` : `hace ${-e.diasAlPago} día(s)`} · cuota ${e.proxima.numero} · ${money(e.proxima.cuota)}` : 'sin cuotas pendientes'}</div></div>
              <div><div class="k">Tasa de interés</div><b>${e.tasaEA ? e.tasaEA.toFixed(2) + '% E.A.' : 'Sin interés'}</b><div class="small muted">${e.tasaDeducida ? 'deducida de tu cuota' : e.tasaEA ? (e.tasaPeriodo * 100).toFixed(2) + '% por cuota' : '—'}</div></div>
              <div><div class="k">Costo del crédito</div><b class="num">${money(e.costoCredito)}</b><div class="small muted">intereses y seguros de todo el plan</div></div>
              <div><div class="k">Ya pagaste</div><b class="num">${money(e.totalPlan - e.faltaPagar)}</b><div class="small muted">de ${money(e.totalPlan)}</div></div>
              <div><div class="k">Termina de pagar</div><b>${fin ? dateShort(fin.fecha) : '—'}</b><div class="small muted">${e.cuotasAhorradas ? `antes del ${dateShort(original[original.length - 1].fecha)}` : fin ? C.parse(fin.fecha).getFullYear() : ''}</div></div>
            </div>
            ${p.notas ? `<p class="small muted" style="margin:10px 0 0">${esc(p.notas)}</p>` : ''}
            <details style="margin-top:10px"><summary>Plan de cuotas (${e.n}) y compromiso por mes</summary>
              <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Mes</th><th class="num">A pagar en cuotas</th></tr></thead>
                <tbody>${e.comprometidoPorMes.slice(0, 12).map((x) => `<tr><td>${monthName(x.mes)}</td><td class="num">${money(x.total)}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">Sin cuotas pendientes</td></tr>'}</tbody></table></div>
              <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>#</th><th>Fecha</th><th class="num">Cuota</th><th class="num">Abona</th><th class="num">Interés</th><th class="num">Te queda</th></tr></thead>
                <tbody>${e.plan.map((q) => `<tr style="${q.numero <= e.pagadas ? 'opacity:.45' : ''}"><td>${q.numero}${q.numero <= e.pagadas ? ' ✓' : ''}</td><td>${dateShort(q.fecha)}${q.abonoAplicado ? ` <span title="Abono a capital de ${esc(money(q.abonoAplicado))}">💪</span>` : ''}</td><td class="num">${money(q.cuota)}</td><td class="num">${money(q.capital)}</td><td class="num">${money(q.interes)}</td><td class="num">${money(q.saldo)}</td></tr>`).join('')}</tbody></table></div>
            </details>
            <div class="btn-row" style="margin-top:12px">
              ${e.pagado100 ? '' : `<button class="btn primary sm" data-pago="${esc(p.id)}">✓ Registrar cuota</button>`}
              ${e.pagado100 ? '' : `<button class="btn sm" data-abono="${esc(p.id)}">💪 Abonar a capital</button>`}
              <button class="btn sm" data-edit-prestamo="${esc(p.id)}">Editar</button>
              ${movs.length ? `<button class="btn sm ghost" data-hist="${esc(p.id)}">Pagos registrados (${movs.length})</button>` : ''}
            </div>
          </div>`;
        }).join('')}</div>`;

      $('addPrestamo').addEventListener('click', () => openPrestamoForm());
      $('view').querySelectorAll('[data-edit-prestamo]').forEach((b) => b.addEventListener('click', () => openPrestamoForm(st.data.prestamos.find((x) => x.id === b.dataset.editPrestamo))));
      $('view').querySelectorAll('[data-pago]').forEach((b) => b.addEventListener('click', () => openPagoCuota(lista.find((x) => x.id === b.dataset.pago))));
      $('view').querySelectorAll('[data-abono]').forEach((b) => b.addEventListener('click', () => openAbono(lista.find((x) => x.id === b.dataset.abono))));
      $('view').querySelectorAll('[data-hist]').forEach((b) => b.addEventListener('click', () => openHistorialPrestamo(lista.find((x) => x.id === b.dataset.hist))));
    }

    function openHistorialPrestamo(p) {
      const movs = movsDe(p.id);
      const cuotas = movs.filter((m) => !esAbono(m));
      const abonos = movs.filter(esAbono);
      openModal({
        title: 'Pagos registrados',
        body: `<p style="margin:0">Préstamo: <b>${esc(p.nombre)}</b>${p.entidad ? ' · ' + esc(p.entidad) : ''}</p>
          <p class="small muted" style="margin:0">${cuotas.length} cuota(s) y ${abonos.length} abono(s) a capital${Number(p.cuotasPagadasPrevias) ? `, más ${esc(p.cuotasPagadasPrevias)} cuota(s) que ya habías pagado antes de registrarlo aquí` : ''}.</p>
          <div class="list">${movs.map(movRow).join('') || '<div class="empty">Todavía no has registrado pagos desde la app.</div>'}</div>`,
        foot: '<button class="btn" id="hCerrar">Cerrar</button>',
        onMount: (root) => {
          $('hCerrar').addEventListener('click', closeModal);
          root.querySelectorAll('[data-mov]').forEach((r) => r.addEventListener('click', () => {
            const m = st.data.movimientos.find((x) => x.id === r.dataset.mov);
            if (m) { closeModal(); V.movModal.open(m); }
          }));
        },
      });
    }

    /** Centro de costo por defecto para las cuotas de un préstamo. */
    const centroDefault = (p) => p.centro || (centrosActivos().find((c) => norm(c.nombre).indexOf('prestamo') >= 0) || centrosActivos().find((c) => norm(c.nombre) === 'otros') || centrosActivos()[0] || {}).id || '';

    /** Selector de origen de la plata: cuentas, efectivo y tarjetas de crédito. */
    const selectFuente = (id, seleccionada) => `<select id="${id}"><option value="">—</option>${fuentesDePago().map((c) => `<option value="${esc(c.id)}" ${c.id === seleccionada ? 'selected' : ''}>${c.tipo === 'Crédito' ? '💳' : c.tipo === 'Efectivo' ? '💵' : '🏦'} ${esc(c.nombre)}</option>`).join('')}</select>`;

    /** Aviso honesto: pagar una deuda con la tarjeta no la quita, la cambia de sitio. */
    const avisoTarjeta = (cuentaId) => (esTarjeta(cuentaId)
      ? '<div class="preview-box small" style="margin-top:10px">⚠️ Estás pagando con una tarjeta de crédito: la deuda no desaparece, se mueve al cupo de la tarjeta, que casi siempre cobra más interés que el préstamo. Úsalo solo si no tienes otra opción.</div>'
      : '');

    /** Registra el pago de la próxima cuota: queda como egreso y avanza el plan del préstamo. */
    function openPagoCuota(p) {
      const e = p.estado;
      const q = e.proxima;
      if (!q) return toast('Este préstamo ya está pagado');
      openModal({
        title: `Registrar cuota ${q.numero} de ${e.n}`,
        body: `<p style="margin:0"><b>${esc(p.nombre)}</b>${p.entidad ? ' · ' + esc(p.entidad) : ''} · se cobra el <b>${dateLong(q.fecha)}</b></p>
          <input class="amount-input num" id="pcMonto" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmtMiles(Math.round(q.cuota)))}" aria-label="Valor de la cuota" />
          <div class="preview-box small">De esta cuota, <b class="num">${money(q.capital)}</b> abonan a lo que debes y <b class="num">${money(q.interes)}</b> son intereses${q.seguro ? `, más <b class="num">${money(q.seguro)}</b> de seguro` : ''}.
            Después de registrarla te quedará un saldo de <b class="num">${money(q.saldo)}</b>.</div>
          <div class="form-grid">
            <label class="f">Fecha del pago<input type="date" id="pcFecha" value="${esc(q.fecha <= C.today() ? q.fecha : C.today())}" /></label>
            <label class="f">Sale de${selectFuente('pcCuenta', p.cuenta)}</label>
            <label class="f full">Centro de costo<select id="pcCentro">${centrosActivos().map((c) => `<option value="${esc(c.id)}" ${c.id === centroDefault(p) ? 'selected' : ''}>${esc(c.icono || '')} ${esc(c.nombre)}</option>`).join('')}</select></label>
          </div>
          <div id="pcAviso"></div>`,
        foot: '<button class="btn" id="pcCancel">Cancelar</button><button class="btn primary" id="pcSave">Guardar cuota</button>',
        onMount: () => {
          milesInput($('pcMonto'));
          const pintarAviso = () => { $('pcAviso').innerHTML = avisoTarjeta($('pcCuenta').value); };
          $('pcCuenta').addEventListener('change', pintarAviso);
          pintarAviso();
          $('pcCancel').addEventListener('click', closeModal);
          $('pcSave').addEventListener('click', async (ev) => {
            const monto = numMonto($('pcMonto').value);
            if (!(monto > 0)) return toast('Escribe un valor mayor a 0');
            if (!$('pcCentro').value) return toast('Elige un centro de costo');
            ev.target.disabled = true;
            try {
              await saveEntity('movimientos', {
                fecha: $('pcFecha').value || C.today(), tipo: 'Gasto', centro: $('pcCentro').value, cuenta: $('pcCuenta').value,
                monto, cuotas: 1, descripcion: `Cuota ${q.numero}/${e.n} · ${p.nombre}`, notas: p.entidad || '', metaId: '',
                prestamoId: p.id, prestamoTipo: 'Cuota',
              });
              closeModal();
              toast(q.numero >= e.n ? '🎉 ¡Última cuota! Préstamo pagado.' : `✓ Cuota ${q.numero} registrada. Te quedan ${e.n - q.numero}.`, 3500);
              render();
            } catch (er) { toast('Error: ' + er.message); ev.target.disabled = false; }
          });
        },
      });
    }

    /**
     * Abono extraordinario a capital. No avanza el contador de cuotas: baja el saldo
     * y, según lo que haga la entidad (prestamo.abonoReduce), acorta el plazo o baja la cuota.
     */
    function openAbono(p) {
      const e = p.estado;
      const reduce = p.abonoReduce === 'Cuota' ? 'Cuota' : 'Plazo';
      openModal({
        title: 'Abonar a capital',
        body: `<p style="margin:0"><b>${esc(p.nombre)}</b>${p.entidad ? ' · ' + esc(p.entidad) : ''} · debes <b class="num">${money(e.saldo)}</b></p>
          <p class="small muted" style="margin:0">Este abono va directo a lo que debes, no a la cuota del mes. Tu entidad lo usa para <b>${reduce === 'Cuota' ? 'bajar el valor de la cuota' : 'acortar el plazo'}</b>; si no es así, cámbialo en «Editar».</p>
          <input class="amount-input num" id="abMonto" type="text" inputmode="decimal" autocomplete="off" value="" placeholder="0" aria-label="Cuánto vas a abonar" />
          <div class="chips" id="abRapidos" style="justify-content:center">
            ${[['10%', Math.round(e.saldo * 0.1)], ['25%', Math.round(e.saldo * 0.25)], ['Una cuota', Math.round(e.cuotaTipica)], ['Todo', Math.round(e.saldo)]]
              .filter((x) => x[1] > 0).map((x) => `<button type="button" class="chip" data-monto="${esc(x[1])}">${esc(x[0])}</button>`).join('')}
          </div>
          <div class="preview-box small" id="abSim" style="margin-top:12px"></div>
          <div class="form-grid" style="margin-top:12px">
            <label class="f">Fecha del abono<input type="date" id="abFecha" value="${esc(C.today())}" /></label>
            <label class="f">Sale de${selectFuente('abCuenta', p.cuenta)}</label>
            <label class="f full">Centro de costo<select id="abCentro">${centrosActivos().map((c) => `<option value="${esc(c.id)}" ${c.id === centroDefault(p) ? 'selected' : ''}>${esc(c.icono || '')} ${esc(c.nombre)}</option>`).join('')}</select></label>
          </div>
          <div id="abAviso"></div>`,
        foot: '<button class="btn" id="abCancel">Cancelar</button><button class="btn primary" id="abSave">Guardar abono</button>',
        onMount: (root) => {
          milesInput($('abMonto'));
          const pintar = () => {
            const monto = numMonto($('abMonto').value);
            const box = $('abSim');
            $('abAviso').innerHTML = avisoTarjeta($('abCuenta').value);
            if (!(monto > 0)) { box.innerHTML = '<span class="muted">Escribe cuánto vas a abonar para ver cuánto te ahorras.</span>'; return; }
            if (monto > e.saldo) { box.innerHTML = `<span class="muted">Con <b class="num">${money(e.saldo)}</b> queda pago del todo. No hace falta abonar más.</span>`; return; }
            const s = C.simularAbono(p, st.data.movimientos, { monto, fecha: $('abFecha').value || C.today() });
            box.innerHTML = `Quedarías debiendo <b class="num">${money(s.nuevoSaldo)}</b> y te ahorrarías <b class="num">${money(s.interesAhorrado)}</b> de intereses.
              ${reduce === 'Cuota'
                ? `Tu cuota bajaría a <b class="num">${money(s.nuevaCuota)}</b>.`
                : `Te quitarías <b>${esc(s.cuotasAhorradas)} cuota(s)</b> y terminarías de pagar el <b>${s.nuevaUltimaFecha ? dateLong(s.nuevaUltimaFecha) : '—'}</b>.`}`;
          };
          root.querySelectorAll('[data-monto]').forEach((b) => b.addEventListener('click', () => { $('abMonto').value = fmtMiles(Number(b.dataset.monto)); pintar(); }));
          $('abMonto').addEventListener('input', pintar);
          $('abFecha').addEventListener('change', pintar);
          $('abCuenta').addEventListener('change', pintar);
          pintar();
          $('abCancel').addEventListener('click', closeModal);
          $('abSave').addEventListener('click', async (ev) => {
            const monto = numMonto($('abMonto').value);
            if (!(monto > 0)) return toast('Escribe cuánto vas a abonar');
            if (!$('abCentro').value) return toast('Elige un centro de costo');
            ev.target.disabled = true;
            try {
              await saveEntity('movimientos', {
                fecha: $('abFecha').value || C.today(), tipo: 'Gasto', centro: $('abCentro').value, cuenta: $('abCuenta').value,
                monto: Math.min(monto, Math.round(e.saldo)), cuotas: 1, descripcion: `Abono a capital · ${p.nombre}`, notas: p.entidad || '', metaId: '',
                prestamoId: p.id, prestamoTipo: 'Abono',
              });
              closeModal();
              toast('💪 Abono registrado. Mira cuánto bajó tu deuda.', 3500);
              render();
            } catch (er) { toast('Error: ' + er.message); ev.target.disabled = false; }
          });
        },
      });
    }

    /**
     * Formulario de préstamo. Solo pregunta lo que dice el papel del banco:
     * cuánto te desembolsaron, cuándo, a cuántas cuotas, cada cuánto, qué día te cobran
     * y la tasa. Todo lo demás se deduce: la fecha de la primera cuota, el valor de la
     * cuota y cuántas cuotas ya van corridas desde el desembolso hasta hoy.
     */
    function openPrestamoForm(p) {
      const movs = p ? movsDe(p.id).length : 0;
      const hoy = C.today();
      // Cuotas ya registradas como movimientos: no se pueden contar dos veces contra las corridas.
      const cuotasRegistradas = p ? movsDe(p.id).filter((m) => !esAbono(m)).length : 0;
      /** Completa el registro con la fecha de la primera cuota, que sale del desembolso. */
      const conFechas = (r) => ({ ...r, primeraCuotaFecha: C.primeraCuotaDesde(r.fechaDesembolso, r.diaPago, r.periodicidadDias) });
      const redondear = (x) => Math.round(x * 100) / 100;

      entityForm({
        title: p ? 'Editar préstamo' : 'Nuevo préstamo',
        entity: 'prestamos',
        record: p || { tipo: 'Banco', periodicidadDias: 30, fechaDesembolso: hoy, diaPago: C.parse(hoy).getDate(), abonoReduce: 'Plazo', activo: true, _alDia: true, cuenta: (cuentasActivas().find((c) => c.tipo === 'Débito') || {}).id || '', centro: (centros().find((c) => norm(c.nombre) === 'prestamos') || {}).id || '' },
        canDelete: true,
        deleteMsg: movs ? `Este préstamo tiene ${movs} pago(s) registrados. Si lo eliminas, esos egresos se conservan pero dejan de contar como cuotas o abonos. ¿Eliminar de todas formas?` : '¿Eliminar este préstamo?',
        // Los campos que empiezan por "_" son ayudas de la pantalla, no columnas de la hoja.
        beforeSave: async (d) => {
          const con = conFechas(d);
          const out = {};
          Object.keys(con).forEach((k) => { if (k[0] !== '_') out[k] = con[k]; });
          // Las cuotas que ya se cobraron antes de hoy se dan por pagadas, menos las que
          // ya registraste en la app: si no, se contarían dos veces. Restar así deja el
          // cálculo estable aunque vuelvas a editar el préstamo más adelante.
          out.cuotasPagadasPrevias = d._alDia ? Math.max(0, C.cuotasTranscurridas(out, C.today()) - cuotasRegistradas) : 0;
          return out.centro ? out : { ...out, centro: await centroPrestamos() };
        },
        onMount: ({ form, read, vis }) => {
          const box = form.querySelector('#plSim');

          // Las entidades cotizan la tasa mensual (1,80% E.M.) o la anual (23,87% E.A.).
          // Se guarda SIEMPRE la anual; el campo mensual es solo para poder teclear lo que
          // dice el papel del banco. Los dos quedan sincronizados en los dos sentidos.
          const ea = form.elements.tasaEA;
          const em = form.elements._tasaMensual;
          ea.addEventListener('input', () => { em.value = Number(ea.value) > 0 ? redondear(C.mensualDesdeEa(Number(ea.value))) : ''; });
          em.addEventListener('input', () => { ea.value = Number(em.value) > 0 ? redondear(C.eaDesdeMensual(Number(em.value))) : ''; vis(); pintar(); });
          if (Number(ea.value) > 0) em.value = redondear(C.mensualDesdeEa(Number(ea.value)));
          // El valor de la cuota solo se pregunta cuando no hay tasa, y "vis" solo corre
          // con "change": sin esto el campo no aparecería hasta salir del campo de la tasa.
          form.addEventListener('input', vis);

          const pintar = () => {
            const r = conFechas(read());
            if (!(Number(r.monto) > 0) || !(Number(r.cuotasTotal) > 0) || !r.fechaDesembolso) {
              box.innerHTML = '<span class="muted">Escribe cuánto te desembolsaron, cuándo y a cuántas cuotas para ver el cálculo.</span>';
              return;
            }
            const e = C.estadoPrestamo({ ...r, cuotasPagadasPrevias: 0, id: '_sim' }, [], { hoy });
            const corridas = C.cuotasTranscurridas(r, hoy);
            const prox = e.plan[Math.min(corridas, e.n - 1)];
            const faltan = prox ? C.diffDays(hoy, prox.fecha) : null;
            const fin = e.plan[e.n - 1];
            // Los bancos causan intereses por días reales; la app usa periodos parejos.
            // Si la cuota del extracto no coincide con la teórica, se dice en vez de disimularlo.
            const dif = Number(r.valorCuota) > 0 && e.cuotaTeorica ? Math.round(e.cuotaTipica - e.cuotaTeorica) : 0;
            box.innerHTML = `<b class="num">${money(e.cuotaTipica)}</b> ${periodicidadTxt(r.periodicidadDias)}${Number(r.seguro) ? ` (incluye ${money(r.seguro)} de seguro)` : ''}${e.tasaEA ? ` · ${e.tasaEA.toFixed(2)}% E.A. ≈ ${redondear(C.mensualDesdeEa(e.tasaEA)).toFixed(2)}% E.M.${e.tasaDeducida ? ', deducida de tu cuota' : ''}` : ''}
              ${Math.abs(dif) >= 5 ? `<br><span class="muted">Por la tasa sola daría ${money(e.cuotaTeorica)}; te cobran ${money(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} porque tu banco causa los intereses por días. Mando lo que dice tu extracto.</span>` : ''}
              <br>Primera cuota: <b>${dateLong(r.primeraCuotaFecha)} de ${C.parse(r.primeraCuotaFecha).getFullYear()}</b> · última: <b>${dateLong(fin.fecha)} de ${C.parse(fin.fecha).getFullYear()}</b>
              <br>${corridas > 0
                ? `Desde el desembolso ya se cobraron <b>${corridas} de ${e.n}</b> cuotas; te faltarían <b>${e.n - corridas}</b>. ${r._alDia ? 'Se guardarán como pagadas.' : '<b>Saldrán como atrasadas</b> porque desmarcaste «Estoy al día».'}`
                : 'Todavía no te han cobrado ninguna cuota.'}
              ${faltan !== null && faltan >= 0 ? ` El próximo cobro es ${faltan === 0 ? '<b>hoy</b>' : `en <b>${faltan} día(s)</b>`}, el ${dateLong(prox.fecha)}.` : ''}
              <br>En total pagarás <b class="num">${money(e.totalPlan)}</b>: <b class="num">${money(e.costoCredito)}</b> más de lo que te prestaron.`;
          };
          form.addEventListener('input', pintar);
          form.addEventListener('change', pintar);
          pintar();
        },
        fields: [
          { k: 'nombre', label: '¿Para qué pediste el préstamo?', required: true, full: true, attrs: 'maxlength="60" placeholder="Ej. Crédito de libre inversión"' },
          { k: 'entidad', label: '¿Con qué entidad lo tienes?', required: true, attrs: 'maxlength="40" placeholder="Ej. Bancolombia, Nequi, un familiar"' },
          { k: 'tipo', label: 'Tipo de prestamista', type: 'select', options: ['Banco', 'Cooperativa', 'Fintech', 'Empresa', 'Familiar o amigo', 'Otro'] },
          { k: 'monto', label: '¿Cuánto te desembolsaron?', type: 'money', required: true, attrs: 'inputmode="numeric"' },
          { k: 'fechaDesembolso', label: '¿Cuándo empezó el préstamo?', type: 'date', required: true, help: 'La fecha del desembolso. De aquí salen todas las demás fechas.' },
          { k: 'cuotasTotal', label: 'Plazo (número de cuotas)', type: 'number', required: true, attrs: 'min="1" max="600" inputmode="numeric"', help: 'Si te cobran cada mes, es el plazo en meses.' },
          { k: 'periodicidadDias', label: '¿Cada cuánto te cobran?', type: 'select', options: PERIODICIDAD },
          { k: 'diaPago', label: '¿Qué día del mes te cobran?', type: 'number', attrs: 'min="1" max="31"', showIf: (r) => Number(r.periodicidadDias) % 30 === 0, help: 'Si el mes es más corto, se cobra el último día.' },
          { k: 'tasaEA', label: 'Tasa efectiva anual (% E.A.)', type: 'number', attrs: 'min="0" step="0.01" inputmode="decimal"', help: 'Con esto se reparte cada cuota entre intereses y capital. Escribe la anual o la mensual: la otra se llena sola.' },
          { k: '_tasaMensual', label: 'Tasa efectiva mensual (% E.M.)', type: 'number', attrs: 'min="0" step="0.01" inputmode="decimal"', help: 'La que suelen imprimir los bancos.' },
          { k: 'seguro', label: 'Seguro o administración por cuota', type: 'money', attrs: 'inputmode="numeric"', help: 'Lo que te suman aparte del capital y los intereses.' },
          { k: 'valorCuota', label: '¿Cuánto te cobran en total cada cuota?', type: 'money', attrs: 'inputmode="numeric"', help: 'El TOTAL del extracto, con el seguro ya incluido. Déjalo en 0 y se calcula con la tasa.' },
          { k: 'abonoReduce', label: 'Cuando abonas a capital, la entidad…', type: 'select', options: [['Plazo', 'Acorta el plazo (pagas menos cuotas)'], ['Cuota', 'Baja la cuota (mismo plazo)']], help: 'Acortar el plazo es lo que más intereses te ahorra.' },
          { k: '_alDia', label: 'Estoy al día: las cuotas que ya se cobraron desde el desembolso están pagadas', type: 'checkbox', full: true, def: true },
          { k: 'cuenta', label: '¿De qué cuenta te lo descuentan?', type: 'select', options: [['', '—'], ...fuentesDePago().map((c) => [c.id, c.nombre])] },
          { k: 'centro', label: 'Centro de costo de las cuotas', type: 'select', options: [['', '—'], ...centros().map((c) => [c.id, `${c.icono || ''} ${c.nombre}`])], help: 'Si lo dejas en —, se usa un centro "Préstamos".' },
          { k: 'notas', label: 'Notas', full: true, attrs: 'maxlength="200" placeholder="Ej. número de obligación, codeudor…"' },
          { k: 'activo', label: 'Activo (mostrarlo y recordarme las cuotas)', type: 'checkbox', full: true, def: true },
          { k: '_sim', label: '', type: 'info', full: true, html: '<div class="preview-box small" id="plSim"></div>' },
        ],
      });
    }

    return { render: renderPrestamos, openForm: openPrestamoForm, openAbono, openPagoCuota };
  };
})();
