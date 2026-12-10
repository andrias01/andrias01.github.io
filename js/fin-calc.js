/* Cálculos de finanzas: sin DOM, se pueden probar con Node. */
(function (root) {
  'use strict';

  // ---------- Fechas (siempre 'YYYY-MM-DD', hora local) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const daysInMonth = (y, m0) => new Date(y, m0 + 1, 0).getDate();
  // Fecha con día "dia" en el mes (y, m0); si el mes es más corto, usa el último día.
  const dateWithDay = (y, m0, dia) => { const dd = new Date(y, m0, 1); return ymd(new Date(dd.getFullYear(), dd.getMonth(), Math.min(dia, daysInMonth(dd.getFullYear(), dd.getMonth())))); };
  const addMonths = (s, n, dia) => { const d = parse(s); return dateWithDay(d.getFullYear(), d.getMonth() + n, dia || d.getDate()); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const startOfWeek = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ymd(d); };
  const monthKey = (s) => String(s).slice(0, 7);
  const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  const normTxt = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

  // ---------- Tarjetas de crédito ----------
  const tasaMensual = (ea) => { const e = Number(ea) || 0; return e > 0 ? Math.pow(1 + e / 100, 1 / 12) - 1 : 0; };

  // Corte que cierra la compra hecha en "fecha".
  function corteDeCompra(fecha, diaCorte) {
    const d = parse(fecha);
    const corteMes = dateWithDay(d.getFullYear(), d.getMonth(), diaCorte);
    return fecha <= corteMes ? corteMes : dateWithDay(d.getFullYear(), d.getMonth() + 1, diaCorte);
  }
  // Fecha límite de pago de un corte.
  function pagoDeCorte(corte, diaCorte, diaPago) {
    const c = parse(corte);
    return diaPago > diaCorte ? dateWithDay(c.getFullYear(), c.getMonth(), diaPago) : dateWithDay(c.getFullYear(), c.getMonth() + 1, diaPago);
  }

  /** Plan de cuotas de una compra con tarjeta de crédito (sistema francés). */
  function planCuotas(mov, tarjeta) {
    const P = Number(mov.monto) || 0;
    const n = Math.max(1, parseInt(mov.cuotas, 10) || 1);
    const i = n > 1 ? tasaMensual(tarjeta.tasaEA) : 0; // a 1 cuota normalmente no cobra interés
    const cuota = i > 0 ? (P * i) / (1 - Math.pow(1 + i, -n)) : P / n;
    const corte = corteDeCompra(mov.fecha, Number(tarjeta.diaCorte) || 1);
    const primerPago = pagoDeCorte(corte, Number(tarjeta.diaCorte) || 1, Number(tarjeta.diaPago) || 1);
    const out = [];
    let saldo = P;
    for (let k = 0; k < n; k++) {
      const interes = saldo * i;
      const capital = k === n - 1 ? saldo : cuota - interes;
      saldo -= capital;
      out.push({ numero: k + 1, fecha: addMonths(primerPago, k, Number(tarjeta.diaPago) || 1), cuota: capital + interes, capital, interes, movId: mov.id, descripcion: mov.descripcion });
    }
    return out;
  }

  /** Estado completo de una tarjeta de crédito a la fecha "hoy". */
  function estadoTarjeta(tarjeta, movimientos, ctx) {
    const hoy = (ctx && ctx.hoy) || today();
    const fd = (ctx && ctx.fmtDate) || ((x) => x);
    const diaCorte = Number(tarjeta.diaCorte) || 1;
    const diaPago = Number(tarjeta.diaPago) || 1;
    const cupo = Number(tarjeta.cupo) || 0;
    const compras = movimientos.filter((m) => m.cuenta === tarjeta.id && m.tipo === 'Gasto');
    const cuotas = compras.flatMap((m) => planCuotas(m, tarjeta));
    // Supuesto: cada cuota se paga en su fecha límite (pagas la tarjeta cada mes).
    const pendientes = cuotas.filter((c) => c.fecha >= hoy);
    const deuda = sum(pendientes, (c) => c.capital);
    const interesesPendientes = sum(pendientes, (c) => c.interes);
    const disponible = Math.max(0, cupo - deuda);
    const uso = cupo > 0 ? deuda / cupo : 0;

    const proximoCorte = corteDeCompra(hoy, diaCorte);
    const proximoPago = (() => {
      const d = parse(hoy);
      let p = dateWithDay(d.getFullYear(), d.getMonth(), diaPago);
      if (p < hoy) p = dateWithDay(d.getFullYear(), d.getMonth() + 1, diaPago);
      return p;
    })();
    const manejo = Number(tarjeta.cuotaManejo) || 0;
    const valorProximoPago = sum(cuotas.filter((c) => c.fecha === proximoPago), (c) => c.cuota) + (compras.length || deuda > 0 ? manejo : 0);
    const diasAlCorte = diffDays(hoy, proximoCorte);
    const diasAlPago = diffDays(hoy, proximoPago);
    const pagoSiComprasHoy = pagoDeCorte(proximoCorte, diaCorte, diaPago);
    const diasFinanciacionHoy = diffDays(hoy, pagoSiComprasHoy);
    const mejorDia = addDays(proximoCorte, 1);
    const pagoSiComprasMejorDia = pagoDeCorte(corteDeCompra(mejorDia, diaCorte), diaCorte, diaPago);
    const diasFinanciacionMejor = diffDays(mejorDia, pagoSiComprasMejorDia);

    // Cuánto gastar: mantener el uso por debajo del límite sano y dentro del flujo libre del mes.
    const limiteUso = ((ctx && ctx.limiteUso) || 30) / 100;
    const porUso = Math.max(0, cupo * limiteUso - deuda);
    const flujo = ctx && typeof ctx.flujoLibre === 'number' ? Math.max(0, ctx.flujoLibre) : Infinity;
    const recomendado = Math.max(0, Math.min(disponible, porUso, flujo));

    let semaforo, mensaje;
    if (cupo > 0 && disponible <= 0) { semaforo = 'rojo'; mensaje = 'Sin cupo disponible. No la uses hasta pagar.'; }
    else if (uso >= 0.7) { semaforo = 'rojo'; mensaje = `Uso del cupo muy alto (${Math.round(uso * 100)}%). Evita nuevas compras.`; }
    else if (recomendado <= 0) { semaforo = 'amarillo'; mensaje = 'Solo para emergencias: ya superas el uso sano del cupo o tu flujo libre del mes.'; }
    else if (diasAlCorte <= 3) { semaforo = 'amarillo'; mensaje = `El corte es en ${diasAlCorte} día(s). Si esperas al ${fd(mejorDia)} tendrás ~${diasFinanciacionMejor} días para pagar en vez de ${diasFinanciacionHoy}.`; }
    else { semaforo = 'verde'; mensaje = `Puedes usarla. Una compra hoy se paga el ${fd(pagoSiComprasHoy)} (${diasFinanciacionHoy} días).`; }

    return {
      cupo, deuda, disponible, uso, interesesPendientes, proximoCorte, proximoPago, valorProximoPago,
      diasAlCorte, diasAlPago, mejorDia, diasFinanciacionMejor, diasFinanciacionHoy, pagoSiComprasHoy,
      recomendado, semaforo, mensaje, cuotasPendientes: pendientes.sort((a, b) => a.fecha.localeCompare(b.fecha)),
      comprometidoPorMes: agruparCuotasPorMes(pendientes),
    };
  }

  function agruparCuotasPorMes(cuotas) {
    const by = {};
    cuotas.forEach((c) => { const k = monthKey(c.fecha); by[k] = (by[k] || 0) + c.cuota; });
    return Object.keys(by).sort().map((k) => ({ mes: k, total: by[k] }));
  }

  // ---------- Indicadores ----------
  function esAhorro(mov, centrosById) { const c = centrosById[mov.centro]; return !!(c && (c.esAhorro === true || c.esAhorro === 'TRUE' || c.esAhorro === 'true')); }

  function totales(movs, centrosById) {
    const ingresos = sum(movs.filter((m) => m.tipo === 'Ingreso'), (m) => +m.monto);
    const ahorro = sum(movs.filter((m) => m.tipo === 'Gasto' && esAhorro(m, centrosById)), (m) => +m.monto);
    const gastos = sum(movs.filter((m) => m.tipo === 'Gasto' && !esAhorro(m, centrosById)), (m) => +m.monto);
    const balance = ingresos - gastos - ahorro;
    return { ingresos, gastos, ahorro, balance, tasaAhorro: ingresos > 0 ? (ahorro + Math.max(0, balance)) / ingresos : 0, n: movs.length };
  }

  const inRange = (movs, desde, hasta) => movs.filter((m) => m.fecha >= desde && m.fecha <= hasta);

  function porCentro(movs, centros, dias) {
    const rows = centros.map((c) => {
      const ms = movs.filter((m) => m.centro === c.id);
      const ingresos = sum(ms.filter((m) => m.tipo === 'Ingreso'), (m) => +m.monto);
      const gastos = sum(ms.filter((m) => m.tipo === 'Gasto'), (m) => +m.monto);
      const topeMes = Number(c.topeMensual) || 0;
      const d = dias || 30;
      const tope = topeMes ? (d >= 28 && d <= 31 ? topeMes : (topeMes * d) / 30) : 0;
      return { id: c.id, nombre: c.nombre, icono: c.icono, color: c.color, esAhorro: c.esAhorro, ingresos, gastos, neto: ingresos - gastos, tope, usoTope: tope ? gastos / tope : 0, n: ms.length };
    });
    return rows.filter((r) => r.n > 0 || r.tope > 0);
  }

  function porCuenta(movs, cuentas) {
    return cuentas.map((c) => {
      const ms = movs.filter((m) => m.cuenta === c.id);
      return { id: c.id, nombre: c.nombre, tipo: c.tipo, gastos: sum(ms.filter((m) => m.tipo === 'Gasto'), (m) => +m.monto), ingresos: sum(ms.filter((m) => m.tipo === 'Ingreso'), (m) => +m.monto) };
    }).filter((r) => r.gastos || r.ingresos);
  }

  /**
   * Agrupa el desglose de facturas (ítems) por descripción normalizada.
   * Sirve para responder "¿en qué exactamente se me va el dinero?".
   */
  function porItem(items, opts) {
    const o = opts || {};
    const by = {};
    items.forEach((it) => {
      const valor = Number(it.valor) || 0;
      if (o.soloPositivos && valor <= 0) return;
      const clave = normTxt(it.descripcion);
      if (!clave) return;
      const b = by[clave] || (by[clave] = { clave, nombre: String(it.descripcion || '').trim(), total: 0, cantidad: 0, veces: 0, ultima: '', centro: '' });
      b.total += valor;
      b.cantidad += Number(it.cantidad) || 1;
      b.veces += 1;
      if (!b.ultima || String(it.fecha) >= b.ultima) { b.ultima = String(it.fecha || ''); b.nombre = String(it.descripcion || '').trim() || b.nombre; b.centro = it.centro || b.centro; }
    });
    return Object.keys(by).map((k) => by[k]).sort((a, b) => b.total - a.total);
  }

  /** Serie temporal agrupada por día, semana o mes según la longitud del rango. */
  function serie(movs, desde, hasta, centrosById, gran) {
    const dias = diffDays(desde, hasta) + 1;
    const g = gran || (dias <= 31 ? 'dia' : dias <= 120 ? 'semana' : 'mes');
    const keyOf = (f) => (g === 'dia' ? f : g === 'semana' ? startOfWeek(f) : monthKey(f));
    const buckets = [];
    let cur = g === 'mes' ? monthKey(desde) + '-01' : g === 'semana' ? startOfWeek(desde) : desde;
    while (cur <= hasta) {
      buckets.push(keyOf(cur));
      cur = g === 'dia' ? addDays(cur, 1) : g === 'semana' ? addDays(cur, 7) : addMonths(cur, 1, 1);
    }
    const map = Object.fromEntries(buckets.map((k) => [k, { clave: k, ingresos: 0, gastos: 0, ahorro: 0 }]));
    movs.forEach((m) => {
      const b = map[keyOf(m.fecha)];
      if (!b) return;
      if (m.tipo === 'Ingreso') b.ingresos += +m.monto;
      else if (m.tipo !== 'Gasto') return;
      else if (esAhorro(m, centrosById)) b.ahorro += +m.monto;
      else b.gastos += +m.monto;
    });
    return { gran: g, puntos: buckets.map((k) => map[k]) };
  }

  /** Rango anterior de la misma longitud. */
  function rangoAnterior(desde, hasta) {
    const len = diffDays(desde, hasta) + 1;
    return { desde: addDays(desde, -len), hasta: addDays(desde, -1) };
  }

  const pctCambio = (a, b) => (b ? (a - b) / Math.abs(b) : a ? 1 : 0);

  /** Recomendaciones automáticas basadas en reglas. */
  function recomendaciones(ctx) {
    const { tot, totPrev, centrosRows, centrosPrev, tarjetas, metas, fmt } = ctx;
    const r = [];
    if (tot.ingresos > 0) {
      if (tot.tasaAhorro < 0.1) r.push({ nivel: 'alerta', texto: `Tu tasa de ahorro es ${Math.round(tot.tasaAhorro * 100)}%. La meta recomendada es al menos 10–20% de tus ingresos.` });
      else if (tot.tasaAhorro >= 0.2) r.push({ nivel: 'bien', texto: `¡Excelente! Estás ahorrando el ${Math.round(tot.tasaAhorro * 100)}% de tus ingresos.` });
      const ratioGasto = tot.gastos / tot.ingresos;
      if (ratioGasto > 0.9) r.push({ nivel: 'critico', texto: `Gastas el ${Math.round(ratioGasto * 100)}% de lo que ganas. Revisa los centros de costo con mayor gasto.` });
    } else if (tot.gastos > 0) {
      r.push({ nivel: 'info', texto: 'No hay ingresos registrados en este periodo: registra tu nómina u otros ingresos para evaluar mejor.' });
    }
    if (tot.balance < 0) r.push({ nivel: 'critico', texto: `Gastaste ${fmt(-tot.balance)} más de lo que ingresó en este periodo.` });
    centrosRows.filter((c) => c.tope && c.usoTope >= 1).forEach((c) => r.push({ nivel: 'critico', texto: `${c.icono || ''} ${c.nombre} superó su tope: ${fmt(c.gastos)} de ${fmt(c.tope)}.` }));
    centrosRows.filter((c) => c.tope && c.usoTope >= 0.8 && c.usoTope < 1).forEach((c) => r.push({ nivel: 'alerta', texto: `${c.icono || ''} ${c.nombre} va en el ${Math.round(c.usoTope * 100)}% de su tope.` }));
    if (totPrev && totPrev.gastos > 0) {
      const ch = pctCambio(tot.gastos, totPrev.gastos);
      if (ch > 0.15) r.push({ nivel: 'alerta', texto: `Tus gastos subieron ${Math.round(ch * 100)}% frente al periodo anterior.` });
      else if (ch < -0.1) r.push({ nivel: 'bien', texto: `Tus gastos bajaron ${Math.round(-ch * 100)}% frente al periodo anterior.` });
    }
    if (centrosPrev) {
      const prevById = Object.fromEntries(centrosPrev.map((c) => [c.id, c]));
      const subidas = centrosRows.filter((c) => !c.esAhorro && prevById[c.id] && prevById[c.id].gastos > 0)
        .map((c) => ({ c, ch: pctCambio(c.gastos, prevById[c.id].gastos), dif: c.gastos - prevById[c.id].gastos }))
        .filter((x) => x.ch > 0.3 && x.dif > 0).sort((a, b) => b.dif - a.dif).slice(0, 2);
      subidas.forEach((x) => r.push({ nivel: 'info', texto: `${x.c.icono || ''} ${x.c.nombre} subió ${Math.round(x.ch * 100)}% (+${fmt(x.dif)}) frente al periodo anterior.` }));
    }
    const top = centrosRows.filter((c) => !c.esAhorro && c.gastos > 0).sort((a, b) => b.gastos - a.gastos)[0];
    if (top && tot.gastos > 0 && top.gastos / tot.gastos > 0.4) r.push({ nivel: 'info', texto: `${top.icono || ''} ${top.nombre} concentra el ${Math.round((top.gastos / tot.gastos) * 100)}% de tus gastos.` });
    (tarjetas || []).forEach((t) => {
      if (t.estado.uso > 0.3) r.push({ nivel: t.estado.uso > 0.7 ? 'critico' : 'alerta', texto: `Tarjeta ${t.nombre}: usas el ${Math.round(t.estado.uso * 100)}% del cupo. Lo sano es menos del 30%.` });
      if (t.estado.diasAlPago >= 0 && t.estado.diasAlPago <= 5 && t.estado.valorProximoPago > 0) r.push({ nivel: 'alerta', texto: `Tarjeta ${t.nombre}: paga ${fmt(t.estado.valorProximoPago)} antes del ${t.estado.proximoPago}.` });
    });
    (metas || []).filter((m) => m.vencida).forEach((m) => r.push({ nivel: 'alerta', texto: `Ahorro pendiente: ${m.nombre} (${fmt(m.monto)}) desde el ${m.proximaFecha}.` }));
    if (tot.ingresos > 0 && tarjetas && tarjetas.length) {
      const prox = sum(tarjetas, (t) => t.estado.valorProximoPago);
      if (prox / tot.ingresos > 0.3) r.push({ nivel: 'alerta', texto: `Tus pagos de tarjeta del próximo mes (${fmt(prox)}) superan el 30% de tus ingresos del periodo.` });
    }
    if (!r.length) r.push({ nivel: 'bien', texto: 'Todo en orden en este periodo. Sigue registrando tus movimientos.' });
    return r;
  }

  // ---------- Cuentas: saldos, traslados y comisiones ----------
  const CANALES_RETIRO = ['Cajero', 'Corresponsal'];

  // ---------- Monedas (cuentas en dólares) ----------
  /** true si la cuenta lleva su saldo en dólares. */
  const esUsd = (cuenta) => String((cuenta && cuenta.moneda) || 'COP').toUpperCase() === 'USD';
  /** Tasa de cambio guardada en la cuenta (pesos por 1 dólar). */
  const tasaCuenta = (cuenta) => Number(cuenta && cuenta.tasaCambio) || 0;
  /** Convierte un saldo en moneda de la cuenta a pesos. */
  const aCop = (cuenta, valor) => (esUsd(cuenta) ? (Number(valor) || 0) * tasaCuenta(cuenta) : Number(valor) || 0);
  /**
   * Valor de un movimiento expresado en la moneda de la cuenta.
   * El libro siempre guarda "monto" en pesos; "montoDivisa" guarda el valor original en dólares.
   */
  function montoEnCuenta(mov, cuenta) {
    const cop = Number(mov.monto) || 0;
    if (!esUsd(cuenta)) return cop;
    const div = Number(mov.montoDivisa);
    if (div) return div;
    const t = Number(mov.tasa) || tasaCuenta(cuenta);
    return t > 0 ? cop / t : 0;
  }

  /** Saldo de una cuenta de débito o efectivo: saldo inicial + ingresos − egresos ± traslados. */
  function saldoCuenta(cuenta, movs, hasta) {
    let s = Number(cuenta.saldoInicial) || 0;
    movs.forEach((m) => {
      if (hasta && m.fecha > hasta) return;
      const v = montoEnCuenta(m, cuenta);
      if (m.tipo === 'Ingreso' && m.cuenta === cuenta.id) s += v;
      else if (m.tipo === 'Gasto' && m.cuenta === cuenta.id) s -= v;
      else if (m.tipo === 'Transferencia') {
        if (m.cuenta === cuenta.id) s -= v;
        if (m.cuentaDestino === cuenta.id) s += v;
      }
    });
    return s;
  }

  /**
   * Comisión sugerida para un traslado según las condiciones de la cuenta.
   * Retiro (Cajero/Corresponsal) desde débito: cobra la cuenta origen después de los retiros gratis del mes.
   * Transferencia entre cuentas: cobra la cuenta origen (comTransferencia).
   * Consignación a una cuenta débito: cobra la cuenta destino (comConsignacion).
   */
  function comisionTraslado(t, cuentasById, movs) {
    const o = cuentasById[t.cuenta] || {}, d = cuentasById[t.cuentaDestino] || {};
    const res = { valor: 0, pagaCuenta: '', motivo: '' };
    if (CANALES_RETIRO.indexOf(t.canal) >= 0 && o.tipo === 'Débito') {
      const mes = monthKey(t.fecha || today());
      const previos = movs.filter((m) => m.tipo === 'Transferencia' && m.id !== t.id && m.cuenta === o.id &&
        CANALES_RETIRO.indexOf(m.canal) >= 0 && monthKey(m.fecha) === mes && (m.fecha < t.fecha || (m.fecha === t.fecha && String(m.id) < String(t.id || '~')))).length;
      const gratis = Number(o.retirosGratisMes) || 0;
      const n = previos + 1;
      const tarifa = Number(t.canal === 'Cajero' ? o.comCajero : o.comCorresponsal) || 0;
      res.pagaCuenta = o.id;
      if (n <= gratis) { res.motivo = `Retiro ${n} de ${gratis} gratis este mes en ${o.nombre}.`; return res; }
      res.valor = tarifa;
      res.motivo = tarifa ? `Retiro #${n} del mes en ${t.canal.toLowerCase()}${gratis ? ` (ya usaste los ${gratis} gratis)` : ''}: ${o.nombre} cobra esta comisión.` : `No has configurado la comisión por ${t.canal.toLowerCase()} de ${o.nombre}.`;
      return res;
    }
    if (t.canal === 'Transferencia' && o.tipo === 'Débito') {
      res.valor = Number(o.comTransferencia) || 0; res.pagaCuenta = o.id;
      res.motivo = res.valor ? `${o.nombre} cobra por transferir.` : 'Sin comisión configurada para transferencias.';
      return res;
    }
    if ((t.canal === 'Consignación' || t.canal === 'Corresponsal') && d.tipo === 'Débito') {
      res.valor = Number(d.comConsignacion) || 0; res.pagaCuenta = d.id;
      res.motivo = res.valor ? `${d.nombre} cobra por consignar.` : 'Sin comisión configurada para consignaciones.';
      return res;
    }
    return res;
  }

  // ---------- Metas de ahorro ----------
  function estadoMetas(metas, movs, hoy) {
    hoy = hoy || today();
    return metas.filter((m) => m.activa !== false && m.activa !== 'FALSE').map((m) => {
      const aportes = movs.filter((x) => x.metaId === m.id);
      const acumulado = sum(aportes, (x) => +x.monto);
      const objetivo = Number(m.objetivo) || 0;
      const dias = diffDays(hoy, m.proximaFecha);
      return { ...m, monto: Number(m.monto) || 0, acumulado, progreso: objetivo ? acumulado / objetivo : 0, diasParaAporte: dias, vencida: dias < 0, hoyToca: dias === 0, nAportes: aportes.length };
    });
  }

  function siguienteFechaMeta(meta) {
    const f = Number(meta.frecuenciaDias) || 30;
    if (f === 30) { const d = parse(meta.proximaFecha); return addMonths(meta.proximaFecha, 1, d.getDate()); }
    return addDays(meta.proximaFecha, f);
  }

  const FinCalc = {
    ymd, parse, today, addDays, addMonths, diffDays, startOfWeek, monthKey, daysInMonth, sum,
    tasaMensual, corteDeCompra, pagoDeCorte, planCuotas, estadoTarjeta,
    totales, inRange, porCentro, porCuenta, porItem, serie, rangoAnterior, pctCambio, recomendaciones,
    estadoMetas, siguienteFechaMeta, saldoCuenta, comisionTraslado, CANALES_RETIRO,
    normTxt, esUsd, tasaCuenta, aCop, montoEnCuenta,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = FinCalc;
  else root.FinCalc = FinCalc;
})(typeof window !== 'undefined' ? window : globalThis);
