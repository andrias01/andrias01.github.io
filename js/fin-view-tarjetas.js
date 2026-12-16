/* Finanzas · pantalla «Tarjetas». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.tarjetas = function (A) {
    const {
      C, $, esc, V, st, cfg, money, pct, esUsdCuenta, tasaDe, moneyCuenta, dateShort, monthName,
      cuentasActivas, start, mesRange, flujoLibreMes, tarjetasConEstado, status, openCuentaForm,
      actualizarTasa,
    } = A;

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
      $('addTraslado').addEventListener('click', () => V.movModal.open(null, { tipo: 'Transferencia' }));
      $('view').querySelectorAll('[data-edit-cuenta]').forEach((b) => b.addEventListener('click', () => openCuentaForm(st.data.cuentas.find((c) => c.id === b.dataset.editCuenta))));
      $('view').querySelectorAll('[data-fx]').forEach((b) => b.addEventListener('click', () => actualizarTasa(st.data.cuentas.find((c) => c.id === b.dataset.fx), b)));
    }

    return { render: renderTarjetas };
  };
})();
