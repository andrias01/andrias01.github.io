/* Finanzas · pantalla «Indicadores». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.indicadores = function (A) {
    const {
      C, CH, S1, S2, $, esc, st, money, pct, fmtMiles, dateLong, dateShort, monthName, monthShort,
      truthy, centrosById, centroLabel, mesRange, prevComparable, evaluar, recos, kpis, topeRows,
      alertList,
    } = A;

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

    return { render: renderIndicadores };
  };
})();
