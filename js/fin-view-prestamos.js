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
    const pagosDe = (prestamoId) => st.data.movimientos.filter((m) => m.prestamoId === prestamoId).sort((a, b) => b.fecha.localeCompare(a.fecha));

    function renderPrestamos() {
      const lista = prestamosEstado();
      const vivos = lista.filter((p) => !p.estado.pagado100);
      const deuda = C.sum(vivos, (p) => p.estado.saldo);
      const porPagar = C.sum(vivos, (p) => p.estado.faltaPagar);
      const interesesPend = C.sum(vivos, (p) => p.estado.interesesPendientes);
      const mes = mesRange(C.today().slice(0, 7));
      const cuotaMes = C.cuotasPrestamosEnRango(vivos, mes.desde, mes.hasta);
      const prox30 = C.cuotasPrestamosEnRango(vivos, C.today(), C.addDays(C.today(), 30));

      $('view').innerHTML = `
        <div class="kpis">
          <div class="card kpi"><div class="label">🏦 Lo que debes hoy</div><div class="value num">${money(deuda)}</div><div class="delta">${vivos.length} préstamo(s) activo(s)</div></div>
          <div class="card kpi"><div class="label">Cuotas de ${monthName(mes.desde.slice(0, 7))}</div><div class="value num">${money(cuotaMes)}</div><div class="delta">Próximos 30 días: <b class="num">${money(prox30)}</b></div></div>
          <div class="card kpi"><div class="label">Falta por pagar en total</div><div class="value num">${money(porPagar)}</div><div class="delta">Capital + intereses</div></div>
          <div class="card kpi"><div class="label">Intereses que faltan</div><div class="value num">${money(interesesPend)}</div><div class="delta">Lo que te cuesta el crédito</div></div>
        </div>
        <div class="toolbar" style="margin-top:16px"><p class="muted small" style="margin:0;flex:1 1 280px">Registra cuánto pediste, a cuántas cuotas, de cuánto, cuándo te cobran y con qué entidad. Cada cuota que registres queda también como un egreso.</p>
          <button class="btn primary sm" id="addPrestamo">＋ Nuevo préstamo</button></div>
        ${lista.length ? '' : '<div class="card empty">Aún no tienes préstamos registrados. Agrega uno con la entidad, el monto, el número de cuotas y la fecha de cobro.</div>'}
        <div class="grid g2">${lista.map((p) => {
          const e = p.estado;
          const fin = e.plan[e.n - 1];
          return `<div class="card">
            <div class="cc" style="--cc:${e.pagado100 ? '#0aac23' : e.atrasadas.length ? '#dc3c3d' : '#338ced'}">
              <div class="card-head" style="margin:0;align-items:flex-start">
                <div><div class="cc-name">${esc(p.nombre)}</div><div class="cc-type">${esc(p.entidad || 'Sin entidad')}${p.tipo ? ' · ' + esc(p.tipo) : ''} · ${periodicidadTxt(p.periodicidadDias)}</div></div>
                ${status(e.semaforo, e.pagado100 ? 'Pagado' : e.atrasadas.length ? `${e.atrasadas.length} atrasada(s)` : e.diasAlPago === 0 ? 'Cobran hoy' : `En ${e.diasAlPago} d`)}
              </div>
              <div class="cc-big num">${money(e.saldo)}</div><div class="cc-type">te falta por abonar a la deuda</div>
            </div>
            <p style="margin:12px 0 8px">${esc(e.mensaje)}</p>
            <div class="bar" title="Cuotas pagadas"><span class="${e.pagado100 ? 'good' : e.atrasadas.length ? 'crit' : ''}" style="width:${Math.min(100, e.progreso * 100).toFixed(1)}%"></span></div>
            <div class="small muted" style="margin-top:4px">Vas en la cuota ${e.pagadas} de ${e.n} (${pct(e.progreso)}) · pediste ${money(p.monto)}</div>
            <div class="facts">
              <div><div class="k">Valor de la cuota</div><b class="num">${money(e.cuotaTipica)}</b><div class="small muted">${periodicidadTxt(p.periodicidadDias)}${Number(p.seguro) ? ` · incluye ${money(p.seguro)} de seguro` : ''}</div></div>
              <div><div class="k">Próximo cobro</div><b>${e.proxima ? dateShort(e.proxima.fecha) : '—'}</b><div class="small muted">${e.proxima ? `cuota ${e.proxima.numero} · ${money(e.proxima.cuota)}` : 'sin cuotas pendientes'}</div></div>
              <div><div class="k">Tasa de interés</div><b>${e.tasaEA ? e.tasaEA.toFixed(2) + '% E.A.' : 'Sin interés'}</b><div class="small muted">${e.tasaDeducida ? 'deducida de tu cuota' : e.tasaEA ? (e.tasaPeriodo * 100).toFixed(2) + '% por cuota' : '—'}</div></div>
              <div><div class="k">Costo del crédito</div><b class="num">${money(e.costoCredito)}</b><div class="small muted">intereses y seguros de todo el plan</div></div>
              <div><div class="k">Ya pagaste</div><b class="num">${money(e.totalPlan - e.faltaPagar)}</b><div class="small muted">de ${money(e.totalPlan)}</div></div>
              <div><div class="k">Termina de pagar</div><b>${fin ? dateShort(fin.fecha) : '—'}</b><div class="small muted">${fin ? C.parse(fin.fecha).getFullYear() : ''}</div></div>
            </div>
            ${p.notas ? `<p class="small muted" style="margin:10px 0 0">${esc(p.notas)}</p>` : ''}
            <details style="margin-top:10px"><summary>Plan de cuotas (${e.n}) y compromiso por mes</summary>
              <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Mes</th><th class="num">A pagar en cuotas</th></tr></thead>
                <tbody>${e.comprometidoPorMes.slice(0, 12).map((x) => `<tr><td>${monthName(x.mes)}</td><td class="num">${money(x.total)}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">Sin cuotas pendientes</td></tr>'}</tbody></table></div>
              <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>#</th><th>Fecha</th><th class="num">Cuota</th><th class="num">Abona</th><th class="num">Interés</th><th class="num">Te queda</th></tr></thead>
                <tbody>${e.plan.map((q) => `<tr style="${q.numero <= e.pagadas ? 'opacity:.45' : ''}"><td>${q.numero}${q.numero <= e.pagadas ? ' ✓' : ''}</td><td>${dateShort(q.fecha)}</td><td class="num">${money(q.cuota)}</td><td class="num">${money(q.capital)}</td><td class="num">${money(q.interes)}</td><td class="num">${money(q.saldo)}</td></tr>`).join('')}</tbody></table></div>
            </details>
            <div class="btn-row" style="margin-top:12px">
              ${e.pagado100 ? '' : `<button class="btn primary sm" data-pago="${esc(p.id)}">✓ Registrar cuota</button>`}
              <button class="btn sm" data-edit-prestamo="${esc(p.id)}">Editar</button>
              ${pagosDe(p.id).length ? `<button class="btn sm ghost" data-hist="${esc(p.id)}">Cuotas registradas (${pagosDe(p.id).length})</button>` : ''}
            </div>
          </div>`;
        }).join('')}</div>`;

      $('addPrestamo').addEventListener('click', () => openPrestamoForm());
      $('view').querySelectorAll('[data-edit-prestamo]').forEach((b) => b.addEventListener('click', () => openPrestamoForm(st.data.prestamos.find((x) => x.id === b.dataset.editPrestamo))));
      $('view').querySelectorAll('[data-pago]').forEach((b) => b.addEventListener('click', () => openPagoCuota(lista.find((x) => x.id === b.dataset.pago))));
      $('view').querySelectorAll('[data-hist]').forEach((b) => b.addEventListener('click', () => openHistorialPrestamo(lista.find((x) => x.id === b.dataset.hist))));
    }

    function openHistorialPrestamo(p) {
      const pagos = pagosDe(p.id);
      openModal({
        title: 'Cuotas registradas',
        body: `<p style="margin:0">Préstamo: <b>${esc(p.nombre)}</b>${p.entidad ? ' · ' + esc(p.entidad) : ''}</p>
          ${Number(p.cuotasPagadasPrevias) ? `<p class="small muted" style="margin:0">Más ${p.cuotasPagadasPrevias} cuota(s) que ya habías pagado antes de registrarlo aquí.</p>` : ''}
          <div class="list">${pagos.map(movRow).join('') || '<div class="empty">Todavía no has registrado cuotas desde la app.</div>'}</div>`,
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

    /** Registra el pago de la próxima cuota: queda como egreso y avanza el plan del préstamo. */
    function openPagoCuota(p) {
      const e = p.estado;
      const q = e.proxima;
      if (!q) return toast('Este préstamo ya está pagado');
      const centroDef = p.centro || (centrosActivos().find((c) => norm(c.nombre).indexOf('prestamo') >= 0) || centrosActivos().find((c) => norm(c.nombre) === 'otros') || centrosActivos()[0] || {}).id || '';
      openModal({
        title: `Registrar cuota ${q.numero} de ${e.n}`,
        body: `<p style="margin:0"><b>${esc(p.nombre)}</b>${p.entidad ? ' · ' + esc(p.entidad) : ''} · se cobra el <b>${dateLong(q.fecha)}</b></p>
          <input class="amount-input num" id="pcMonto" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmtMiles(Math.round(q.cuota)))}" aria-label="Valor de la cuota" />
          <div class="preview-box small">De esta cuota, <b class="num">${money(q.capital)}</b> abonan a lo que debes y <b class="num">${money(q.interes)}</b> son intereses${q.seguro ? `, más <b class="num">${money(q.seguro)}</b> de seguro` : ''}.
            Después de registrarla te quedará un saldo de <b class="num">${money(q.saldo)}</b>.</div>
          <div class="form-grid">
            <label class="f">Fecha del pago<input type="date" id="pcFecha" value="${esc(q.fecha <= C.today() ? q.fecha : C.today())}" /></label>
            <label class="f">Sale de<select id="pcCuenta"><option value="">—</option>${cuentasActivas().filter((c) => c.tipo !== 'Crédito').map((c) => `<option value="${esc(c.id)}" ${c.id === p.cuenta ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
            <label class="f full">Centro de costo<select id="pcCentro">${centrosActivos().map((c) => `<option value="${esc(c.id)}" ${c.id === centroDef ? 'selected' : ''}>${esc(c.icono || '')} ${esc(c.nombre)}</option>`).join('')}</select></label>
          </div>`,
        foot: '<button class="btn" id="pcCancel">Cancelar</button><button class="btn primary" id="pcSave">Guardar cuota</button>',
        onMount: () => {
          milesInput($('pcMonto'));
          $('pcCancel').addEventListener('click', closeModal);
          $('pcSave').addEventListener('click', async (ev) => {
            const monto = numMonto($('pcMonto').value);
            if (!(monto > 0)) return toast('Escribe un valor mayor a 0');
            if (!$('pcCentro').value) return toast('Elige un centro de costo');
            ev.target.disabled = true;
            try {
              await saveEntity('movimientos', {
                fecha: $('pcFecha').value || C.today(), tipo: 'Gasto', centro: $('pcCentro').value, cuenta: $('pcCuenta').value,
                monto, cuotas: 1, descripcion: `Cuota ${q.numero}/${e.n} · ${p.nombre}`, notas: p.entidad || '', metaId: '', prestamoId: p.id,
              });
              closeModal();
              toast(q.numero >= e.n ? '🎉 ¡Última cuota! Préstamo pagado.' : `✓ Cuota ${q.numero} registrada. Te quedan ${e.n - q.numero}.`, 3500);
              render();
            } catch (er) { toast('Error: ' + er.message); ev.target.disabled = false; }
          });
        },
      });
    }

    function openPrestamoForm(p) {
      const pagos = p ? pagosDe(p.id).length : 0;
      const hoy = C.today();
      entityForm({
        title: p ? 'Editar préstamo' : 'Nuevo préstamo',
        entity: 'prestamos',
        record: p || { tipo: 'Banco', periodicidadDias: 30, fechaDesembolso: hoy, primeraCuotaFecha: C.addMonths(hoy, 1), diaPago: C.parse(C.addMonths(hoy, 1)).getDate(), cuotasPagadasPrevias: 0, activo: true, cuenta: (cuentasActivas().find((c) => c.tipo === 'Débito') || {}).id || '', centro: (centros().find((c) => norm(c.nombre) === 'prestamos') || {}).id || '' },
        canDelete: true,
        deleteMsg: pagos ? `Este préstamo tiene ${pagos} cuota(s) registradas. Si lo eliminas, esos egresos se conservan pero dejan de contar como cuotas. ¿Eliminar de todas formas?` : '¿Eliminar este préstamo?',
        beforeSave: async (d) => (d.centro ? d : { ...d, centro: await centroPrestamos() }),
        onMount: ({ form, read, set }) => {
          const box = form.querySelector('#plSim');
          // Mientras no se edite a mano, el día de cobro sigue al de la primera cuota.
          form.elements.diaPago.addEventListener('input', () => { form.elements.diaPago.dataset.manual = '1'; });
          form.elements.primeraCuotaFecha.addEventListener('change', () => {
            const f = form.elements.primeraCuotaFecha.value;
            if (f && !form.elements.diaPago.dataset.manual) set('diaPago', C.parse(f).getDate());
          });
          const pintar = () => {
            const r = read();
            if (!(Number(r.monto) > 0) || !(Number(r.cuotasTotal) > 0) || !r.primeraCuotaFecha) {
              box.innerHTML = '<span class="muted">Escribe cuánto pediste, a cuántas cuotas y cuándo te cobran la primera para ver el cálculo.</span>';
              return;
            }
            const e = C.estadoPrestamo({ ...r, id: (p && p.id) || '_sim' }, []);
            box.innerHTML = `Cada cuota: <b class="num">${money(e.cuotaTipica)}</b> ${periodicidadTxt(r.periodicidadDias)} · pagarás <b class="num">${money(e.totalPlan)}</b> en total,
              es decir <b class="num">${money(e.costoCredito)}</b> más de lo que pediste${e.tasaEA ? ` (${e.tasaEA.toFixed(2)}% E.A.${e.tasaDeducida ? ', deducida de tu cuota' : ''})` : ''}.
              <br>Última cuota: <b>${dateLong(e.plan[e.n - 1].fecha)} de ${C.parse(e.plan[e.n - 1].fecha).getFullYear()}</b>.`;
          };
          form.addEventListener('input', pintar);
          form.addEventListener('change', pintar);
          pintar();
        },
        fields: [
          { k: 'nombre', label: '¿Para qué pediste el préstamo?', required: true, full: true, attrs: 'maxlength="60" placeholder="Ej. Crédito de libre inversión"' },
          { k: 'entidad', label: '¿Con qué entidad lo tienes?', required: true, attrs: 'maxlength="40" placeholder="Ej. Bancolombia, Nequi, un familiar"' },
          { k: 'tipo', label: 'Tipo de prestamista', type: 'select', options: ['Banco', 'Cooperativa', 'Fintech', 'Empresa', 'Familiar o amigo', 'Otro'] },
          { k: 'monto', label: '¿Cuánto pediste prestado?', type: 'money', required: true, attrs: 'inputmode="numeric"' },
          { k: 'fechaDesembolso', label: '¿Cuándo te lo desembolsaron?', type: 'date' },
          { k: 'cuotasTotal', label: '¿A cuántas cuotas?', type: 'number', required: true, attrs: 'min="1" max="600" inputmode="numeric"' },
          { k: 'valorCuota', label: '¿De cuánto es cada cuota?', type: 'money', attrs: 'inputmode="numeric"', help: 'Si no la sabes, déjala en 0 y se calcula con la tasa.' },
          { k: 'periodicidadDias', label: '¿Cada cuánto te cobran?', type: 'select', options: PERIODICIDAD },
          { k: 'primeraCuotaFecha', label: '¿Cuándo te cobran la primera cuota?', type: 'date', required: true },
          { k: 'diaPago', label: 'Día de cobro de cada mes', type: 'number', attrs: 'min="1" max="31"', showIf: (r) => Number(r.periodicidadDias) % 30 === 0, help: 'Si el mes es más corto, se cobra el último día.' },
          { k: 'tasaEA', label: 'Tasa de interés (% E.A.)', type: 'number', attrs: 'min="0" step="0.01" inputmode="decimal"', help: 'Opcional: si la dejas en 0, se deduce del valor de la cuota.' },
          { k: 'seguro', label: 'Seguro o administración por cuota', type: 'money', attrs: 'inputmode="numeric"', help: 'Lo que te suman aparte del capital y los intereses.' },
          { k: 'cuotasPagadasPrevias', label: 'Cuotas que ya habías pagado antes de registrarlo', type: 'number', attrs: 'min="0" max="600"', help: 'Para préstamos que empezaste antes de usar la app.' },
          { k: 'cuenta', label: '¿De qué cuenta te lo descuentan?', type: 'select', options: [['', '—'], ...cuentasActivas().filter((c) => c.tipo !== 'Crédito').map((c) => [c.id, c.nombre])] },
          { k: 'centro', label: 'Centro de costo de las cuotas', type: 'select', options: [['', '—'], ...centros().map((c) => [c.id, `${c.icono || ''} ${c.nombre}`])], help: 'Si lo dejas en —, se usa un centro "Préstamos".' },
          { k: 'notas', label: 'Notas', full: true, attrs: 'maxlength="200" placeholder="Ej. número de obligación, codeudor…"' },
          { k: 'activo', label: 'Activo (mostrarlo y recordarme las cuotas)', type: 'checkbox', full: true, def: true },
          { k: '_sim', label: '', type: 'info', full: true, html: '<div class="preview-box small" id="plSim"></div>' },
        ],
      });
    }

    return { render: renderPrestamos, openForm: openPrestamoForm };
  };
})();
