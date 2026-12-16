/* Finanzas · pantalla «Movimiento (con escáner de facturas)». La registra js/finanzas.js con el contexto de la app. */
(function () {
  'use strict';
  window.FinViews = window.FinViews || {};

  /** @param {object} A contexto de la app (ver «Contrato» al final de js/finanzas.js). */
  window.FinViews.movModal = function (A) {
    const {
      C, $, esc, st, cfg, money, numMonto, fmtMiles, milesInput, esUsdCuenta, tasaDe, moneyUsd,
      moneyCuenta, dateShort, norm, toast, centrosActivos, centrosById, cuentasById, cuentasActivas,
      api, render, flujoLibreMes, status, descripcionesUsadas, nombresItems, autocomplete,
      itemRowHtml, trasladoTitulo, saveEntity, deleteEntity, guardarItems, itemsDe, openModal,
      closeModal, centroComisiones,
    } = A;

    function openMovModal(mov, prefill, scan) {
      const isNew = !mov;
      const ultimaCuenta = localStorage.getItem('fin_ultima_cuenta');
      const m = { tipo: 'Gasto', fecha: C.today(), centro: '', cuenta: (cuentasActivas().find((c) => c.id === ultimaCuenta) || cuentasActivas()[0] || {}).id || '', monto: '', cuotas: 1, descripcion: '', notas: '', metaId: '', prestamoId: '', cuentaDestino: '', canal: '', ...(mov || {}), ...(prefill || {}) };
      const feeMov = mov && mov.tipo === 'Transferencia' ? st.data.movimientos.find((x) => x.refId === mov.id) : null;
      const origenes = cuentasActivas().filter((c) => c.tipo !== 'Crédito');
      if (m.tipo === 'Transferencia' && !mov) {
        if (!origenes.some((c) => c.id === m.cuenta)) m.cuenta = (origenes.find((c) => c.tipo === 'Débito') || origenes[0] || {}).id || '';
      }
      const ia = st.data.ia || {};
      const scanItems = scan && Array.isArray(scan.items) ? scan.items : null;
      const conf = scan ? (scan.confianza === 'alta' ? 'bien' : scan.confianza === 'baja' ? 'critico' : 'alerta') : '';
      const cuentasOpts = cuentasActivas().concat(st.data.cuentas.filter((c) => c.id === m.cuenta && c.activa === false));
      // El monto se escribe en la moneda de la cuenta; el libro siempre guarda pesos en "monto".
      const montoBase = Number(m.montoDivisa) > 0 ? Number(m.montoDivisa) : m.monto;
      const montoVista = montoBase === '' || montoBase == null ? '' : fmtMiles(Number(montoBase), Number(m.montoDivisa) > 0 ? 2 : 0);

      const body = `
        ${isNew && !scan ? `<button class="btn" id="scanBtn" type="button" ${m.tipo === 'Transferencia' ? 'style="display:none"' : ''}>📷 Escanear factura o recibo de nómina</button>` : ''}
        ${scan ? `<div class="preview-box"><div class="card-head" style="margin-bottom:6px"><b>Datos leídos de la imagen</b>${status(conf, 'Confianza ' + (scan.confianza || 'media'))}</div>
          <div class="small muted">Revisa y corrige antes de guardar.${scan.notas ? ' ' + esc(scan.notas) : ''}</div>
          <div class="btn-row" style="margin-top:8px"><button type="button" class="btn sm" id="useTotal">Usar total (${money(scan.total)})</button><button type="button" class="btn sm" id="useItems">Usar suma del desglose</button></div>
        </div>` : ''}
        <div class="seg" id="tipoSeg"><button type="button" data-t="Gasto" class="gasto ${m.tipo === 'Gasto' ? 'on' : ''}">− Egreso</button><button type="button" data-t="Ingreso" class="ingreso ${m.tipo === 'Ingreso' ? 'on' : ''}">＋ Ingreso</button><button type="button" data-t="Transferencia" class="traslado ${m.tipo === 'Transferencia' ? 'on' : ''}">⇄ Traslado</button></div>
        <input class="amount-input num" id="mMonto" type="text" inputmode="decimal" autocomplete="off" placeholder="$ 0" value="${esc(montoVista)}" aria-label="Monto" />
        <div class="small muted" id="mMontoFmt" style="text-align:center;margin-top:-8px"></div>
        <div id="secCentro"><div class="small muted" style="margin-bottom:6px">Centro de costo</div><div class="centro-grid" id="centroGrid">${centrosActivos().map((c) => `<button type="button" class="centro-opt ${m.centro === c.id ? 'on' : ''}" data-c="${esc(c.id)}"><span class="ico">${esc(c.icono || '•')}</span>${esc(c.nombre)}</button>`).join('')}</div></div>
        <div class="form-grid">
          <label class="f">Fecha<input type="date" id="mFecha" value="${esc(m.fecha)}" /></label>
          <label class="f tr-only">Desde<select id="tOrigen">${origenes.map((c) => `<option value="${esc(c.id)}" ${m.cuenta === c.id ? 'selected' : ''}>${c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('')}</select></label>
          <label class="f tr-only">Hacia<select id="tDestino"></select></label>
          <label class="f tr-only">Canal<select id="tCanal">${['Cajero', 'Corresponsal', 'Transferencia', 'Consignación', 'Pago de tarjeta', 'Otro'].map((x) => `<option ${m.canal === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
          <label class="f tr-only">Comisión del banco<input type="number" id="tComision" min="0" step="100" inputmode="numeric" value="${feeMov ? esc(feeMov.monto) : ''}" ${feeMov ? 'data-manual="1"' : ''} /></label>
          <div class="small muted full tr-only" id="tMotivo"></div>
          <label class="f nr-only">Medio de pago<select id="mCuenta"><option value="">—</option>${cuentasOpts.map((c) => `<option value="${esc(c.id)}" ${m.cuenta === c.id ? 'selected' : ''}>${c.tipo === 'Crédito' ? '💳' : c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('')}</select></label>
          <label class="f nr-only" id="cuotasWrap">Número de cuotas<input type="number" id="mCuotas" min="1" max="72" value="${esc(m.cuotas || 1)}" inputmode="numeric" /></label>
          <div class="f full ac-wrap">
            <label for="mDesc">Descripción</label>
            <input type="text" id="mDesc" maxlength="120" autocomplete="off" value="${esc(m.descripcion)}" placeholder="Ej. Mercado del mes" />
            <div class="ac-list hidden" id="mDescAc"></div>
            <div class="small muted" id="mDescHint"></div>
          </div>
          <label class="f full">Notas<input type="text" id="mNotas" maxlength="200" value="${esc(m.notas)}" placeholder="Opcional" /></label>
        </div>
        <div class="preview-box nr-only" id="secItems">
          <div class="card-head" style="margin:0 0 8px"><b id="secItemsT">Desglose del ${m.tipo === 'Ingreso' ? 'ingreso' : 'gasto'}</b>
            <span class="btn-row"><button type="button" class="btn sm" id="itemAdd">＋ Ítem</button><button type="button" class="btn sm" id="itemSum">Usar suma</button></span></div>
          <div class="item-rows" id="itemRows"></div>
          <div class="small muted" id="itemResumen" style="margin-top:8px"></div>
          <datalist id="itemCat">${nombresItems().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
        </div>
        <div class="preview-box hidden" id="cuotaPreview"></div>`;

      openModal({
        title: isNew ? (scan ? 'Validar datos de la factura' : m.tipo === 'Transferencia' ? 'Traslado o retiro' : 'Nuevo movimiento') : m.tipo === 'Transferencia' ? 'Editar traslado' : 'Editar movimiento',
        body,
        foot: `${!isNew ? '<button class="btn danger" id="mDel" style="margin-right:auto">Eliminar</button><button class="btn" id="mCancel">Cancelar</button>' : '<button class="btn" id="mSaveOther">Guardar y otro</button>'}<button class="btn primary" id="mSave">Guardar</button>`,
        onMount: () => {
          const fillDestino = () => {
            const o = $('tOrigen').value;
            const prev = $('tDestino').value || m.cuentaDestino;
            const opts = cuentasActivas().filter((c) => c.id !== o);
            $('tDestino').innerHTML = opts.map((c) => `<option value="${esc(c.id)}" ${c.id === prev ? 'selected' : ''}>${c.tipo === 'Crédito' ? '💳' : c.tipo === 'Débito' ? '🏦' : '💵'} ${esc(c.nombre)}</option>`).join('');
            if (!opts.some((c) => c.id === prev)) {
              const ot = (cuentasById()[o] || {}).tipo;
              const pref = opts.find((c) => (ot === 'Débito' ? c.tipo === 'Efectivo' : c.tipo === 'Débito')) || opts[0];
              if (pref) $('tDestino').value = pref.id;
            }
          };
          const guessCanal = () => {
            const ot = (cuentasById()[$('tOrigen').value] || {}).tipo, dt = (cuentasById()[$('tDestino').value] || {}).tipo;
            $('tCanal').value = dt === 'Crédito' ? 'Pago de tarjeta' : ot === 'Débito' && dt === 'Efectivo' ? 'Cajero' : ot === 'Efectivo' && dt === 'Débito' ? 'Consignación' : 'Transferencia';
          };
          const marcarCentro = () => $('centroGrid').querySelectorAll('.centro-opt').forEach((x) => x.classList.toggle('on', x.dataset.c === m.centro));
          /** Cuenta que define la moneda del monto escrito (dólares o pesos). */
          const cuentaMoneda = () => {
            if (m.tipo !== 'Transferencia') return cuentasById()[$('mCuenta').value];
            const o = cuentasById()[$('tOrigen').value], d = cuentasById()[$('tDestino').value];
            return esUsdCuenta(o) ? o : esUsdCuenta(d) ? d : o;
          };
          /** El libro se guarda en pesos; de una cuenta en dólares se guarda además el valor original. */
          const montos = () => {
            const k = cuentaMoneda() || {};
            const v = numMonto($('mMonto').value);
            if (!esUsdCuenta(k)) return { monto: Math.round(v * 100) / 100, montoDivisa: '', tasa: '', usd: false, cuenta: k };
            const t = tasaDe(k);
            return { monto: Math.round(v * t), montoDivisa: v, tasa: t, usd: true, cuenta: k };
          };
          let feeInfo = { valor: 0, pagaCuenta: '' };
          const updTraslado = () => {
            const t = { id: m.id, fecha: $('mFecha').value, cuenta: $('tOrigen').value, cuentaDestino: $('tDestino').value, canal: $('tCanal').value };
            feeInfo = C.comisionTraslado(t, cuentasById(), st.data.movimientos);
            if (!$('tComision').dataset.manual) $('tComision').value = feeInfo.valor ? fmtMiles(feeInfo.valor) : '';
            const o = cuentasById()[t.cuenta];
            const saldo = o ? C.saldoCuenta(o, st.data.movimientos.filter((x) => x.id !== m.id && !(feeMov && x.id === feeMov.id))) : 0;
            const monto = numMonto($('mMonto').value); // en la moneda de la cuenta de origen
            const fee = numMonto($('tComision').value); // la comisión del banco siempre va en pesos
            const pagaOrigen = !feeInfo.pagaCuenta || feeInfo.pagaCuenta === t.cuenta;
            $('tMotivo').innerHTML = `${esc(feeInfo.motivo || 'Sin comisión.')}<br>Saldo disponible en ${esc(o ? o.nombre : '')}: <b class="num">${moneyCuenta(o, saldo)}</b>` +
              (monto && saldo < monto + (pagaOrigen && !esUsdCuenta(o) ? fee : 0) ? ` ${status('alerta', 'Saldo insuficiente')}` : '');
          };
          const cur = () => {
            const x = montos();
            return { ...m, fecha: $('mFecha').value, cuenta: $('mCuenta').value, monto: x.monto, montoDivisa: x.montoDivisa, tasa: x.tasa,
              cuotas: Math.max(1, parseInt($('mCuotas').value, 10) || 1), descripcion: $('mDesc').value.trim(), notas: $('mNotas').value.trim() };
          };
          const updPreview = () => {
            const k = cuentasById()[$('mCuenta').value];
            const tr = m.tipo === 'Transferencia';
            $('modalRoot').querySelectorAll('.tr-only').forEach((x) => x.classList.toggle('hidden', !tr));
            $('modalRoot').querySelectorAll('.nr-only').forEach((x) => x.classList.toggle('hidden', tr));
            $('secCentro').classList.toggle('hidden', tr);
            $('secItemsT').textContent = `Desglose del ${m.tipo === 'Ingreso' ? 'ingreso' : 'gasto'}`;
            const isCredit = !!(k && k.tipo === 'Crédito' && m.tipo === 'Gasto');
            $('cuotasWrap').classList.toggle('hidden', !isCredit);
            const box = $('cuotaPreview');
            const c = cur();
            const x = montos();
            if (x.usd) {
              $('mMontoFmt').innerHTML = x.montoDivisa > 0
                ? `${moneyUsd(x.montoDivisa)} ${x.tasa ? `≈ <b class="num">${money(x.monto)}</b> <span class="muted">(1 US$ = ${money(x.tasa)})</span>` : '<b style="color:#ffd166">· falta la tasa de cambio de esta cuenta</b>'}`
                : `<span class="muted">Escribe el valor en dólares de ${esc(x.cuenta.nombre || '')}</span>`;
            } else $('mMontoFmt').textContent = c.monto > 0 ? money(c.monto) : '';
            if (tr) { box.classList.add('hidden'); updTraslado(); return; }
            if (!isCredit || !(c.monto > 0) || !c.fecha) { box.classList.add('hidden'); return; }
            const plan = C.planCuotas({ ...c, id: 'x' }, k);
            const est = C.estadoTarjeta(k, st.data.movimientos.filter((x) => x.id !== m.id), { limiteUso: cfg().limiteUso, flujoLibre: flujoLibreMes(), fmtDate: dateShort });
            const intereses = C.sum(plan, (q) => q.interes);
            box.innerHTML = `<b>${esc(k.nombre)}</b>: ${plan.length} cuota(s) de <b class="num">${money(plan[0].cuota)}</b> · primer pago ${dateShort(plan[0].fecha)}<br>
              Intereses: <b class="num">${money(intereses)}</b> · Total a pagar: <b class="num">${money(c.monto + intereses)}</b><br>
              <span class="small muted">Cupo disponible ${money(est.disponible)} · gasto sugerido ${money(est.recomendado)}</span>
              ${c.monto > est.disponible ? `<div style="margin-top:6px">${status('critico', 'Supera el cupo disponible')}</div>` : c.monto > est.recomendado ? `<div style="margin-top:6px">${status('alerta', 'Supera el gasto sugerido')}</div>` : `<div style="margin-top:6px">${status('bien', 'Dentro de lo sugerido')}</div>`}`;
            box.classList.remove('hidden');
          };
          $('tipoSeg').addEventListener('click', (e) => {
            const b = e.target.closest('[data-t]'); if (!b) return;
            m.tipo = b.dataset.t;
            $('tipoSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
            if ($('scanBtn')) $('scanBtn').style.display = m.tipo === 'Transferencia' ? 'none' : '';
            if (m.tipo === 'Transferencia' && !origenes.some((c) => c.id === $('tOrigen').value) && origenes[0]) { $('tOrigen').value = origenes[0].id; fillDestino(); guessCanal(); }
            updPreview();
          });
          $('centroGrid').addEventListener('click', (e) => {
            const b = e.target.closest('[data-c]'); if (!b) return;
            m.centro = b.dataset.c;
            marcarCentro();
          });
          milesInput($('mMonto'));
          milesInput($('tComision'));
          ['mMonto', 'mFecha', 'mCuenta', 'mCuotas'].forEach((id) => $(id).addEventListener('input', updPreview));
          fillDestino();
          if (!m.canal) guessCanal();
          $('tOrigen').addEventListener('change', () => { fillDestino(); guessCanal(); delete $('tComision').dataset.manual; updPreview(); });
          $('tDestino').addEventListener('change', () => { guessCanal(); delete $('tComision').dataset.manual; updPreview(); });
          $('tCanal').addEventListener('change', () => { delete $('tComision').dataset.manual; updPreview(); });
          $('tComision').addEventListener('input', () => { $('tComision').dataset.manual = '1'; updTraslado(); });
          updPreview();
          if (isNew && !scan && window.matchMedia('(pointer:fine)').matches) setTimeout(() => $('mMonto').focus(), 50);

          // ---- Desglose: de dónde salen los indicadores de "en qué exactamente" ----
          const leerItems = () => Array.from($('itemRows').querySelectorAll('.item-row')).map((r) => ({
            descripcion: r.querySelector('.it-d').value.trim(),
            cantidad: Math.max(1, parseInt(r.querySelector('.it-q').value, 10) || 1),
            valor: numMonto(r.querySelector('.it-v').value),
          }));
          const sumaItems = () => C.sum(leerItems(), (it) => it.valor);
          const updItems = () => {
            const list = leerItems().filter((it) => it.descripcion || it.valor);
            $('itemResumen').innerHTML = list.length
              ? `${list.length} ítem(s) · suma <b class="num">${money(sumaItems())}</b>`
              : 'Sin desglose. Escanea la factura o agrega los ítems a mano para saber en qué exactamente se te va el dinero.';
          };
          const pintarItems = (list, foco) => {
            $('itemRows').innerHTML = list.map(itemRowHtml).join('');
            $('itemRows').querySelectorAll('.it-v').forEach(milesInput);
            updItems();
            if (foco && $('itemRows').lastElementChild) $('itemRows').lastElementChild.querySelector('.it-d').focus();
          };
          const normIt = (it) => ({ descripcion: it.descripcion, cantidad: Number(it.cantidad) || 1, valor: Number(it.valor) || 0 });
          pintarItems((scanItems && scanItems.length ? scanItems : itemsDe(m.id)).map(normIt));
          $('itemAdd').addEventListener('click', () => pintarItems(leerItems().concat([{ descripcion: '', cantidad: 1, valor: '' }]), true));
          $('itemRows').addEventListener('click', (e) => {
            const b = e.target.closest('.it-x'); if (!b) return;
            const i = Number(b.closest('.item-row').dataset.i);
            pintarItems(leerItems().filter((_, k) => k !== i));
          });
          $('itemRows').addEventListener('input', updItems);
          $('itemSum').addEventListener('click', () => {
            const t = sumaItems();
            if (!t) return toast('Agrega ítems con valor en el desglose');
            $('mMonto').value = fmtMiles(Math.round(t * 100) / 100);
            updPreview();
          });

          // ---- Autocompletado de la descripción ----
          const sugerencias = () => {
            const cen = centrosById();
            return descripcionesUsadas()
              .sort((a, b) => (a.tipo === m.tipo ? 0 : 1) - (b.tipo === m.tipo ? 0 : 1) || b.n - a.n || b.ultima.localeCompare(a.ultima))
              .map((x) => ({ ...x, hint: `${x.n}×${cen[x.centro] ? ' · ' + (cen[x.centro].icono || '') + ' ' + cen[x.centro].nombre : ''}` }));
          };
          const hintDesc = () => {
            const t = $('mDesc').value.trim();
            const y = t && descripcionesUsadas().find((x) => x.clave === C.normTxt(t));
            $('mDescHint').textContent = !t ? '' : y ? `Ya la usaste ${y.n} vez(ces); la última el ${dateShort(y.ultima)}.` : 'Nueva: se guardará y quedará disponible para la próxima vez.';
          };
          autocomplete($('mDesc'), $('mDescAc'), sugerencias, (x) => {
            if (m.tipo !== 'Transferencia') {
              if (!m.centro && x.centro && centrosById()[x.centro]) { m.centro = x.centro; marcarCentro(); }
              if (!$('mCuenta').value && x.cuenta && cuentasActivas().some((c) => c.id === x.cuenta)) $('mCuenta').value = x.cuenta;
            }
            updPreview();
          }, hintDesc);
          hintDesc();

          if ($('scanBtn')) $('scanBtn').addEventListener('click', () => {
            if (!ia.configurada) return toast('Configura AI_PROVIDER y la clave en Apps Script (ver README).', 4500);
            $('scanInput').value = '';
            $('scanInput').click();
          });
          if ($('useTotal')) $('useTotal').addEventListener('click', () => { $('mMonto').value = fmtMiles(scan.total); updPreview(); });
          if ($('useItems')) $('useItems').addEventListener('click', () => $('itemSum').click());

          const saveTraslado = async (again) => {
            const x = montos();
            const monto = x.monto;
            if (!(numMonto($('mMonto').value) > 0)) return toast('Escribe un monto mayor a 0');
            const o = cuentasById()[$('tOrigen').value], d = cuentasById()[$('tDestino').value];
            if (!o || !d) return toast('Elige la cuenta de origen y la de destino');
            if (x.usd && !(x.tasa > 0)) return toast(`Define la tasa de cambio de ${x.cuenta.nombre} en Tarjetas → Editar.`, 4500);
            const canal = $('tCanal').value;
            const fecha = $('mFecha').value || C.today();
            const t = { ...m, tipo: 'Transferencia', fecha, monto, montoDivisa: x.montoDivisa, tasa: x.tasa, cuenta: o.id, cuentaDestino: d.id, canal, centro: '', cuotas: 1, metaId: '',
              descripcion: $('mDesc').value.trim() || trasladoTitulo({ canal, cuentaDestino: d.id }), notas: $('mNotas').value.trim() };
            const fee = Math.max(0, numMonto($('tComision').value));
            const btns = $('modalRoot').querySelectorAll('.modal-foot .btn');
            btns.forEach((b) => (b.disabled = true));
            try {
              const saved = await saveEntity('movimientos', t);
              const prevFee = st.data.movimientos.find((x) => x.refId === saved.id);
              if (fee > 0) {
                const centroCom = await centroComisiones();
                await saveEntity('movimientos', { ...(prevFee || {}), tipo: 'Gasto', fecha, centro: centroCom, cuenta: feeInfo.pagaCuenta || o.id, monto: fee, montoDivisa: '', tasa: '', cuotas: 1,
                  descripcion: `Comisión ${canal.toLowerCase()} · ${o.nombre} → ${d.nombre}`, notas: '', metaId: '', refId: saved.id });
              } else if (prevFee) await deleteEntity('movimientos', prevFee.id);
              toast(fee > 0 ? `✓ Traslado guardado (+ comisión ${money(fee)})` : '✓ Traslado guardado');
              closeModal(); render();
              if (again) openMovModal(null, { tipo: 'Transferencia', fecha, cuenta: o.id });
            } catch (er) { toast('Error: ' + er.message); btns.forEach((b) => (b.disabled = false)); }
          };
          const save = async (again) => {
            if (m.tipo === 'Transferencia') return saveTraslado(again);
            const c = cur();
            const x = montos();
            if (x.usd && !(x.tasa > 0)) return toast(`Define la tasa de cambio de ${x.cuenta.nombre} en Tarjetas → Editar.`, 4500);
            if (!(c.monto > 0)) return toast('Escribe un monto mayor a 0');
            if (!c.centro) return toast('Elige un centro de costo');
            if (!c.fecha) return toast('Elige una fecha');
            const items = leerItems().filter((it) => it.descripcion && it.valor);
            const sumIt = C.sum(items, (it) => it.valor);
            if (items.length && Math.abs(sumIt - (x.usd ? x.montoDivisa : c.monto)) > Math.max(1, c.monto * 0.02) &&
              !confirm(`El desglose suma ${money(sumIt)} y el movimiento es de ${money(x.usd ? x.montoDivisa : c.monto)}. ¿Guardar así?`)) return;
            const k = cuentasById()[c.cuenta];
            if (!(k && k.tipo === 'Crédito' && c.tipo === 'Gasto')) c.cuotas = 1;
            const btns = $('modalRoot').querySelectorAll('.modal-foot .btn');
            btns.forEach((b) => (b.disabled = true));
            try {
              const saved = await saveEntity('movimientos', c);
              await guardarItems(saved, items);
              if (c.cuenta) localStorage.setItem('fin_ultima_cuenta', c.cuenta);
              toast(c.tipo === 'Ingreso' ? '✓ Ingreso guardado' : '✓ Egreso guardado');
              closeModal(); render();
              if (again) openMovModal(null, { tipo: c.tipo, fecha: c.fecha, cuenta: c.cuenta });
            } catch (er) { toast('Error: ' + er.message); btns.forEach((b) => (b.disabled = false)); }
          };
          $('mSave').addEventListener('click', () => save(false));
          if ($('mSaveOther')) $('mSaveOther').addEventListener('click', () => save(true));
          if ($('mCancel')) $('mCancel').addEventListener('click', closeModal);
          if ($('mDel')) $('mDel').addEventListener('click', async () => {
            if (!confirm(feeMov ? '¿Eliminar este traslado y su comisión?' : '¿Eliminar este movimiento?')) return;
            try {
              await deleteEntity('movimientos', m.id);
              if (feeMov) await deleteEntity('movimientos', feeMov.id);
              closeModal(); toast('Eliminado'); render();
            } catch (er) { toast('Error: ' + er.message); }
          });
        },
      });
    }

    // Redimensiona la foto para que el envío sea rápido (máx. 1600 px, JPEG).
    function fileToJpegBase64(file) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', 0.85).split(',')[1]);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
        img.src = url;
      });
    }


    async function procesarFactura(file) {
      openModal({ title: 'Leyendo la imagen…', body: '<div class="empty"><span class="spinner"></span><p>Analizando tu factura con IA. Esto toma unos segundos.</p></div>' });
      try {
        const b64 = file ? await fileToJpegBase64(file) : '';
        const r = await api('scanReceipt', { image: b64, mime: 'image/jpeg' });
        const tipo = r.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
        const centro = (centrosActivos().find((c) => norm(c.nombre) === norm(r.centroSugerido)) || {}).id || '';
        const cuentas = cuentasActivas();
        let cuenta = '';
        if (r.ultimos4) cuenta = (cuentas.find((c) => String(c.nombre).includes(r.ultimos4)) || {}).id || '';
        if (!cuenta && /cr[eé]dito/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Crédito') || {}).id || '';
        if (!cuenta && /d[eé]bito/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Débito') || {}).id || '';
        if (!cuenta && /efectivo/i.test(r.medioPago || '')) cuenta = (cuentas.find((c) => c.tipo === 'Efectivo') || {}).id || '';
        const fecha = /^\d{4}-\d{2}-\d{2}$/.test(r.fecha || '') ? r.fecha : C.today();
        const descripcion = [r.comercio, r.descripcion].filter(Boolean).join(' · ').slice(0, 120);
        const prefill = { tipo, fecha, centro, monto: Number(r.total) || '', cuotas: Number(r.cuotas) || 1, descripcion, notas: r.impuestos ? `Impuestos: ${money(r.impuestos)}` : '' };
        if (cuenta) prefill.cuenta = cuenta;
        closeModal();
        openMovModal(null, prefill, r);
      } catch (er) {
        closeModal();
        toast('No se pudo leer la factura: ' + er.message, 5000);
        openMovModal();
      }
    }

    $('scanInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) procesarFactura(file);
    });

    return { open: openMovModal, procesarFactura };
  };
})();
