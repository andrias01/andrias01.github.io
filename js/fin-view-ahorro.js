/* Finanzas · pantalla «Ahorro». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.ahorro = function (A) {
    const {
      C, $, esc, st, money, pct, numMonto, fmtMiles, milesInput, dateLong, truthy, toast, centrosById,
      cuentasActivas, render, metasEstado, autocomplete, kpis, metaStatus, saveEntity, openModal,
      closeModal, openMetaForm,
    } = A;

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

    return { render: renderAhorro, openAporte };
  };
})();
