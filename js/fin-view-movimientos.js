/* Finanzas · pantalla «Movimientos». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.movimientos = function (A) {
    const {
      C, $, esc, st, money, dateLong, centros, centrosById, cuentasById, centroLabel, movRow,
      bindRows, exportCsv, exportItemsCsv,
    } = A;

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

    return { render: renderMovimientos, filtrar: filtrarMovs };
  };
})();
