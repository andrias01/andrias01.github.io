/* Finanzas · pantalla «Inicio». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.inicio = function (A) {
    const {
      C, CH, S1, S2, $, esc, V, st, money, esUsdCuenta, moneyCuenta, dateShort, monthName, monthShort,
      centrosById, cuentasActivas, go, mesRange, prevComparable, tarjetasConEstado, metasEstado,
      prestamosEstado, evaluar, recos, status, kpis, movRow, topeRows, alertList, bindRows,
      metaStatus,
    } = A;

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
        ${prestamosHtml()}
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
      if ($('homeTraslado')) $('homeTraslado').addEventListener('click', () => V.movModal.open(null, { tipo: 'Transferencia' }));
    }

    /** Resumen de préstamos en Inicio: solo aparece si tienes alguno registrado. */
    function prestamosHtml() {
      const lista = prestamosEstado();
      if (!lista.length) return '';
      const vivos = lista.filter((p) => !p.estado.pagado100);
      const deuda = C.sum(vivos, (p) => p.estado.saldo);
      const prox30 = C.cuotasPrestamosEnRango(vivos, C.today(), C.addDays(C.today(), 30));
      return `<div class="card" style="margin-top:14px"><div class="card-head"><h2>Préstamos</h2><button class="btn sm ghost" data-go="prestamos">Detalle →</button></div>
        <div class="chips" style="margin-bottom:6px">
          <span class="chip" style="cursor:default">Debes: <b class="num">${money(deuda)}</b></span>
          <span class="chip" style="cursor:default">Cuotas de los próximos 30 días: <b class="num">${money(prox30)}</b></span>
          ${vivos.length < lista.length ? `<span class="chip" style="cursor:default">Pagados: <b>${lista.length - vivos.length}</b></span>` : ''}
        </div>
        ${vivos.slice(0, 4).map((p) => `<div class="alert-item" style="align-items:center">
          <div style="flex:1;min-width:0"><b>${esc(p.nombre)}</b> <span class="muted small">${esc(p.entidad || '')}</span>
            <div class="small muted">Debes ${money(p.estado.saldo)} · cuota ${p.estado.pagadas + 1} de ${p.estado.n} por ${money(p.estado.proxima.cuota)} el ${dateShort(p.estado.proxima.fecha)}</div></div>
          ${status(p.estado.semaforo, p.estado.atrasadas.length ? `${p.estado.atrasadas.length} atrasada(s)` : p.estado.diasAlPago === 0 ? 'Hoy' : `En ${p.estado.diasAlPago} d`)}
        </div>`).join('') || '<div class="empty">Ya pagaste todos tus préstamos. 🎉</div>'}</div>`;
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


    return { render: renderInicio };
  };
})();
