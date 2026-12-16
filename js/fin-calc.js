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

  /**
   * Umbrales de las recomendaciones, en porcentaje entero (misma convención que config.limiteUso).
   * Son los valores por defecto: cada uno se puede sobrescribir desde la configuración de la app.
   */
  const UMBRALES = {
    metaAhorro: 10,          // tasa de ahorro mínima sana (%)
    metaAhorroBuena: 20,     // a partir de aquí felicita (%)
    maxGastoIngreso: 90,     // gastar más de esto de lo que ganas es crítico (%)
    limiteUso: 30,           // uso sano del cupo de la tarjeta (%)
    usoTarjetaCritico: 70,   // uso del cupo que ya es crítico (%)
    avisoTope: 80,           // % del tope de un centro al que avisa
    maxCuotaIngreso: 30,     // cuotas de préstamos sobre ingresos: crítico (%)
    avisoCuotaIngreso: 20,   // cuotas de préstamos sobre ingresos: alerta (%)
    subidaGastos: 15,        // subida del gasto total vs. periodo anterior que alerta (%)
    subidaCentro: 30,        // subida de un centro de costo vs. periodo anterior que se menciona (%)
    concentracionCentro: 40, // un centro que concentre más de esto de tus gastos (%)
    tasaCara: 20,            // E.A. desde la cual conviene abonar a capital antes que ahorrar (%)
  };

  /**
   * Recomendaciones automáticas basadas en reglas.
   * ctx.cfg es la configuración de la app: cada umbral sale de ahí y, si no está, de UMBRALES.
   * ctx.movs (opcional) son los movimientos completos; solo se usan para simular un abono a capital.
   */
  function recomendaciones(ctx) {
    const { tot, totPrev, centrosRows, centrosPrev, tarjetas, metas, prestamos, fmt } = ctx;
    const cfg = ctx.cfg || {};
    const U = (k) => Number(cfg[k]) || UMBRALES[k];
    const metaAhorro = U('metaAhorro'), metaAhorroBuena = U('metaAhorroBuena'), maxGastoIngreso = U('maxGastoIngreso');
    const limiteUso = U('limiteUso'), usoTarjetaCritico = U('usoTarjetaCritico'), avisoTope = U('avisoTope');
    const maxCuotaIngreso = U('maxCuotaIngreso'), avisoCuotaIngreso = U('avisoCuotaIngreso');
    const subidaGastos = U('subidaGastos'), subidaCentro = U('subidaCentro'), concentracion = U('concentracionCentro'), tasaCara = U('tasaCara');
    const aviso = Number(ctx.diasAviso) || 5; // días antes del cobro en los que ya hay que avisar
    const r = [];
    if (tot.ingresos > 0) {
      if (tot.tasaAhorro < metaAhorro / 100) r.push({ nivel: 'alerta', texto: `Tu tasa de ahorro es ${Math.round(tot.tasaAhorro * 100)}%. La meta recomendada es al menos ${metaAhorro}% de tus ingresos.` });
      else if (tot.tasaAhorro >= metaAhorroBuena / 100) r.push({ nivel: 'bien', texto: `¡Excelente! Estás ahorrando el ${Math.round(tot.tasaAhorro * 100)}% de tus ingresos.` });
      const ratioGasto = tot.gastos / tot.ingresos;
      if (ratioGasto > maxGastoIngreso / 100) r.push({ nivel: 'critico', texto: `Gastas el ${Math.round(ratioGasto * 100)}% de lo que ganas. Revisa los centros de costo con mayor gasto.` });
    } else if (tot.gastos > 0) {
      r.push({ nivel: 'info', texto: 'No hay ingresos registrados en este periodo: registra tu nómina u otros ingresos para evaluar mejor.' });
    }
    if (tot.balance < 0) r.push({ nivel: 'critico', texto: `Gastaste ${fmt(-tot.balance)} más de lo que ingresó en este periodo.` });
    centrosRows.filter((c) => c.tope && c.usoTope >= 1).forEach((c) => r.push({ nivel: 'critico', texto: `${c.icono || ''} ${c.nombre} superó su tope: ${fmt(c.gastos)} de ${fmt(c.tope)}.` }));
    centrosRows.filter((c) => c.tope && c.usoTope >= avisoTope / 100 && c.usoTope < 1).forEach((c) => r.push({ nivel: 'alerta', texto: `${c.icono || ''} ${c.nombre} va en el ${Math.round(c.usoTope * 100)}% de su tope.` }));
    if (totPrev && totPrev.gastos > 0) {
      const ch = pctCambio(tot.gastos, totPrev.gastos);
      if (ch > subidaGastos / 100) r.push({ nivel: 'alerta', texto: `Tus gastos subieron ${Math.round(ch * 100)}% frente al periodo anterior.` });
      else if (ch < -0.1) r.push({ nivel: 'bien', texto: `Tus gastos bajaron ${Math.round(-ch * 100)}% frente al periodo anterior.` });
    }
    if (centrosPrev) {
      const prevById = Object.fromEntries(centrosPrev.map((c) => [c.id, c]));
      const subidas = centrosRows.filter((c) => !c.esAhorro && prevById[c.id] && prevById[c.id].gastos > 0)
        .map((c) => ({ c, ch: pctCambio(c.gastos, prevById[c.id].gastos), dif: c.gastos - prevById[c.id].gastos }))
        .filter((x) => x.ch > subidaCentro / 100 && x.dif > 0).sort((a, b) => b.dif - a.dif).slice(0, 2);
      subidas.forEach((x) => r.push({ nivel: 'info', texto: `${x.c.icono || ''} ${x.c.nombre} subió ${Math.round(x.ch * 100)}% (+${fmt(x.dif)}) frente al periodo anterior.` }));
    }
    const top = centrosRows.filter((c) => !c.esAhorro && c.gastos > 0).sort((a, b) => b.gastos - a.gastos)[0];
    if (top && tot.gastos > 0 && top.gastos / tot.gastos > concentracion / 100) r.push({ nivel: 'info', texto: `${top.icono || ''} ${top.nombre} concentra el ${Math.round((top.gastos / tot.gastos) * 100)}% de tus gastos.` });
    (tarjetas || []).forEach((t) => {
      if (t.estado.uso > limiteUso / 100) r.push({ nivel: t.estado.uso > usoTarjetaCritico / 100 ? 'critico' : 'alerta', texto: `Tarjeta ${t.nombre}: usas el ${Math.round(t.estado.uso * 100)}% del cupo. Lo sano es menos del ${limiteUso}%.` });
      if (t.estado.diasAlPago >= 0 && t.estado.diasAlPago <= aviso && t.estado.valorProximoPago > 0) r.push({ nivel: 'alerta', texto: `Tarjeta ${t.nombre}: paga ${fmt(t.estado.valorProximoPago)} antes del ${t.estado.proximoPago}.` });
    });
    (metas || []).filter((m) => m.vencida).forEach((m) => r.push({ nivel: 'alerta', texto: `Ahorro pendiente: ${m.nombre} (${fmt(m.monto)}) desde el ${m.proximaFecha}.` }));
    (prestamos || []).forEach((p) => {
      const e = p.estado;
      if (e.pagado100) return;
      if (e.atrasadas.length) r.push({ nivel: 'critico', texto: `Préstamo ${p.nombre} (${p.entidad || 'sin entidad'}): ${e.atrasadas.length} cuota(s) sin registrar desde el ${e.atrasadas[0].fecha}.` });
      else if (e.diasAlPago !== null && e.diasAlPago <= aviso) r.push({ nivel: 'alerta', texto: `Préstamo ${p.nombre}: te cobran ${fmt(e.proxima.cuota)} el ${e.proxima.fecha} (cuota ${e.proxima.numero} de ${e.n}).` });
    });
    if (prestamos && prestamos.length) {
      const vivos = prestamos.filter((p) => !p.estado.pagado100);
      const deuda = sum(vivos, (p) => p.estado.saldo);
      if (deuda > 0) {
        const cuotaMes = sum(vivos, (p) => (p.estado.proxima ? p.estado.proxima.cuota : 0));
        if (tot.ingresos > 0 && cuotaMes / tot.ingresos > maxCuotaIngreso / 100) r.push({ nivel: 'critico', texto: `Tus cuotas de préstamos (${fmt(cuotaMes)}) se llevan el ${Math.round((cuotaMes / tot.ingresos) * 100)}% de tus ingresos. Lo sano es no pasar del ${maxCuotaIngreso}%.` });
        else if (tot.ingresos > 0 && cuotaMes / tot.ingresos > avisoCuotaIngreso / 100) r.push({ nivel: 'alerta', texto: `Tus cuotas de préstamos (${fmt(cuotaMes)}) son el ${Math.round((cuotaMes / tot.ingresos) * 100)}% de tus ingresos.` });
        else r.push({ nivel: 'info', texto: `Debes ${fmt(deuda)} en ${vivos.length} préstamo(s). Pagarás ${fmt(sum(vivos, (p) => p.estado.interesesPendientes))} más en intereses.` });
      }
      // Deuda cara con plata libre en la mano: abonar a capital rinde más que dejarla quieta.
      // Sin ctx.movs la simulación parte del plan sin abonos, así que el ahorro mostrado es el máximo.
      const flujoLibre = typeof ctx.flujoLibre === 'number' ? Math.max(0, ctx.flujoLibre) : Math.max(0, tot.balance);
      const caro = vivos.filter((p) => p.estado.saldo > 0 && p.estado.tasaEA > tasaCara).sort((a, b) => b.estado.tasaEA - a.estado.tasaEA)[0];
      if (flujoLibre > 0 && caro) {
        const abono = Math.min(flujoLibre, caro.estado.saldo);
        const sim = simularAbono(caro, ctx.movs || [], { monto: abono, fecha: ctx.hoy }, { hoy: ctx.hoy });
        const efecto = sim.cuotasAhorradas > 0 ? `y terminas ${sim.cuotasAhorradas} cuota(s) antes` : `y tu cuota baja a ${fmt(sim.nuevaCuota)}`;
        if (sim.interesAhorrado > 0) r.push({ nivel: 'info', texto: `Préstamo ${caro.nombre} te cuesta ${Math.round(caro.estado.tasaEA)}% E.A.: si abonas ${fmt(abono)} a capital te ahorras ${fmt(sim.interesAhorrado)} en intereses ${efecto}.` });
      }
    }
    if (tot.ingresos > 0 && tarjetas && tarjetas.length) {
      const prox = sum(tarjetas, (t) => t.estado.valorProximoPago);
      if (prox / tot.ingresos > maxCuotaIngreso / 100) r.push({ nivel: 'alerta', texto: `Tus pagos de tarjeta del próximo mes (${fmt(prox)}) superan el ${maxCuotaIngreso}% de tus ingresos del periodo.` });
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

  // ---------- Préstamos y créditos ----------
  // Cada cuántos días se cobra la cuota -> cuántas cuotas caben en un año.
  const PERIODOS_ANIO = { 7: 52, 15: 24, 30: 12, 60: 6, 90: 4, 180: 2, 365: 1 };
  const periodosAnio = (dias) => PERIODOS_ANIO[Number(dias) || 30] || 365 / (Number(dias) || 30);
  /** Tasa efectiva del periodo de cobro a partir de la tasa efectiva anual (%). */
  const tasaPeriodo = (ea, dias) => { const e = Number(ea) || 0; return e > 0 ? Math.pow(1 + e / 100, 1 / periodosAnio(dias)) - 1 : 0; };

  /**
   * Tasa del periodo que hace que n cuotas de "cuota" paguen un préstamo de P (TIR, por bisección).
   * Sirve cuando sabes lo que pediste y lo que te cobran, pero no la tasa: el caso más común.
   */
  function tasaImplicita(P, cuota, n) {
    const p = Number(P) || 0, c = Number(cuota) || 0, k = Math.max(1, parseInt(n, 10) || 1);
    if (!(p > 0) || !(c > 0) || c * k <= p) return 0; // sin intereses (o la cuota ni siquiera cubre el capital)
    const vp = (i) => (i > 0 ? (c * (1 - Math.pow(1 + i, -k))) / i : c * k);
    let lo = 0, hi = 1; // hasta 100% por periodo
    while (vp(hi) > p && hi < 100) hi *= 2;
    for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (vp(mid) > p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  /** Tasa efectiva anual (%) equivalente a una tasa del periodo. */
  const eaDesdePeriodo = (i, dias) => (Math.pow(1 + (Number(i) || 0), periodosAnio(dias)) - 1) * 100;

  // Los bancos cotizan la tasa mensual ("1,80% M.V.") y el contrato trae la E.A.: el mismo número
  // dicho de dos maneras. Estos dos helpers son el puente, para no repetir la fórmula en la interfaz.
  /** % efectivo anual a partir de un % mensual. 1,80 -> 23,87. */
  const eaDesdeMensual = (em) => eaDesdePeriodo((Number(em) || 0) / 100, 30);
  /** % mensual a partir de un % efectivo anual. 23,87 -> 1,80. */
  const mensualDesdeEa = (ea) => tasaPeriodo(ea, 30) * 100;

  /** Fecha de la cuota k (k = 0 es la primera). Los planes mensuales respetan el día de cobro. */
  function fechaCuotaPrestamo(prestamo, k) {
    const dias = Number(prestamo.periodicidadDias) || 30;
    const primera = prestamo.primeraCuotaFecha || today();
    if (!k) return primera;
    if (dias % 30 === 0) return addMonths(primera, (dias / 30) * k, Number(prestamo.diaPago) || parse(primera).getDate());
    return addDays(primera, dias * k);
  }

  /**
   * Fecha de la primera cuota deducida del desembolso: así el formulario no tiene que preguntarla.
   * Regla única y explicable: la primera fecha de cobro que cae EN O DESPUÉS de
   * fechaDesembolso + periodicidadDias (nunca cobran el mismo día que te prestan).
   *  - Planes mensuales (periodicidadDias múltiplo de 30): la primera vez que llega el diaPago a
   *    partir de esa fecha; si el mes es más corto que diaPago, el último día del mes.
   *  - Otras periodicidades (7, 15, 45 días…): el diaPago no aplica, es desembolso + periodicidad.
   *  - Sin diaPago válido se usa el día del desembolso.
   */
  function primeraCuotaDesde(fechaDesembolso, diaPago, periodicidadDias) {
    const f = String(fechaDesembolso || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return '';
    const dias = Number(periodicidadDias) || 30;
    const base = addDays(f, dias);
    if (dias % 30 !== 0) return base;
    const dia = parseInt(diaPago, 10) > 0 ? parseInt(diaPago, 10) : parse(f).getDate();
    const b = parse(base);
    const esteMes = dateWithDay(b.getFullYear(), b.getMonth(), dia);
    // Si el día de cobro de ese mes ya pasó, el cobro se corre al mes siguiente.
    return esteMes >= base ? esteMes : addMonths(base, 1, dia);
  }

  /**
   * Cuántas cuotas del plan ya VENCIERON antes de "hoy" (topado en cuotasTotal).
   * Sirve para rellenar solo cuotasPagadasPrevias cuando registras un préstamo que empezaste hace
   * meses. Se calcula sobre el plan SIN abonos: cuenta el calendario, no lo que se haya pagado.
   * OJO con el < : una cuota que vence HOY todavía no está pagada. El extracto del banco lo dice
   * igual: con cobro el 16 y corte el 16, el último pago aparece como el del mes anterior y la
   * cuota de hoy figura pendiente. Con <= se contaba una cuota de más y el plan arrancaba corrido.
   */
  function cuotasTranscurridas(prestamo, hoy) {
    const h = String(hoy || today()).slice(0, 10);
    const plan = planPrestamo(prestamo);
    const n = Math.max(1, parseInt(prestamo.cuotasTotal, 10) || 1);
    return Math.min(n, plan.filter((c) => c.fecha < h).length);
  }

  /**
   * Interés del periodo y cuota base de un préstamo: el punto único donde se decide cómo conviven
   * tasaEA y valorCuota. No se contradicen, son dos hechos distintos y los dos pueden ser ciertos:
   *  - tasaEA define el INTERÉS de cada periodo (parte cada cuota entre interés y capital).
   *  - valorCuota define CUÁNTO SE PAGA cada periodo, y es la cuota TOTAL del extracto, con el
   *    seguro ya incluido, porque ese es el número que la persona copia del papel.
   * Por eso el seguro se resta AQUÍ, una sola vez: más abajo el plan le vuelve a sumar "extra" a cada
   * cuota, y restarlo dos veces (o ninguna) era el bug viejo de la cuota inflada.
   * Los pesos de diferencia entre la cuota del banco y la anualidad teórica no son un error: el banco
   * causa intereses por días reales (28, 30, 31) y la anualidad asume periodos uniformes. Esa
   * diferencia no se calcula, se escribe en valorCuota.
   * Sin tasaEA se hace lo de siempre: la tasa se deduce de la cuota base (nunca del total con seguro).
   */
  function basePrestamo(prestamo) {
    const P = Number(prestamo.monto) || 0;
    const n = Math.max(1, parseInt(prestamo.cuotasTotal, 10) || 1);
    const periodo = Number(prestamo.periodicidadDias) || 30;
    const extra = Number(prestamo.seguro) || 0;
    const total = Number(prestamo.valorCuota) || 0;
    const cuotaBase = total > 0 ? Math.max(0, total - extra) : 0;
    const i = Number(prestamo.tasaEA) > 0 ? tasaPeriodo(prestamo.tasaEA, periodo)
      : cuotaBase > 0 ? tasaImplicita(P, cuotaBase, n) : 0;
    // Cuota que daría la pura anualidad con esa tasa, con seguro: sirve para contrastar con el extracto.
    const teorica = i > 0 ? (P * i) / (1 - Math.pow(1 + i, -n)) : P / n;
    return { i, cuotaBase, cuotaTeorica: teorica + extra, seguro: extra, dias: periodo, n, P };
  }

  /**
   * Plan de cuotas de un préstamo (sistema francés: cuota fija).
   * El interés de cada periodo sale de la tasa (ver basePrestamo) y el tamaño del pago sale de
   * valorCuota si lo hay; si no, de la anualidad. Con valorCuota el plazo real puede no caer justo en
   * cuotasTotal (unos pesos de más por cuota adelantan el pago): el plan se cierra igual en la última
   * cuota de cuotasTotal, que liquida el saldo que quede. Es honesto y no inventa cuotas extra.
   * "seguro" es lo que se suma a cada cuota (seguros de vida, administración).
   * "abonos" ([{fecha, monto}]) son abonos extraordinarios a capital: lo que ya habías abonado al
   * llegar a cada cuota se descuenta del saldo antes de liquidar su interés. Según prestamo.abonoReduce
   * el abono acorta el plazo ('Plazo', por defecto: misma cuota, menos cuotas) o baja la cuota ('Cuota').
   */
  function planPrestamo(prestamo, abonos) {
    const base = basePrestamo(prestamo);
    const P = base.P;
    const n = base.n;
    const extra = base.seguro;
    const fija = base.cuotaBase; // cuota del extracto SIN el seguro (el plan se lo suma abajo)
    const i = base.i;
    // Los abonos llegan de los movimientos, que vienen en cualquier orden: aquí se aplican por fecha.
    const extras = (abonos || []).map((a) => ({ fecha: String(a.fecha || ''), monto: Number(a.monto) || 0 }))
      .filter((a) => a.monto > 0 && a.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const hayAbonos = extras.length > 0;
    const bajaCuota = String(prestamo.abonoReduce || 'Plazo') === 'Cuota';
    // Manda la cuota del extracto si la hay; si no, la anualidad de la tasa (ver basePrestamo).
    let cuota = fija || (i > 0 ? (P * i) / (1 - Math.pow(1 + i, -n)) : P / n);
    const out = [];
    let saldo = P;
    let a = 0;
    for (let k = 0; k < n; k++) {
      const fecha = fechaCuotaPrestamo(prestamo, k);
      // El abono baja el saldo ANTES de liquidar el interés de la cuota: por eso ahorra intereses.
      let abonoAplicado = 0;
      while (a < extras.length && extras[a].fecha <= fecha) { abonoAplicado += Math.min(saldo - abonoAplicado, extras[a].monto); a++; }
      saldo -= abonoAplicado;
      // Las ramas de abono están detrás de "hayAbonos" a propósito: sin abonos el plan sale idéntico al de siempre.
      if (hayAbonos && saldo <= 0.005) break; // el abono liquidó el préstamo: no hay más cuotas que cobrar
      if (hayAbonos && bajaCuota && abonoAplicado > 0) {
        const restantes = n - k;
        cuota = i > 0 ? (saldo * i) / (1 - Math.pow(1 + i, -restantes)) : saldo / restantes;
      }
      const interes = saldo * i;
      // En la última cuota se abona todo el saldo que quede, así el plan siempre cierra en cero.
      const capital = k === n - 1 ? saldo : Math.max(0, Math.min(saldo, cuota - interes));
      saldo -= capital;
      out.push({ numero: k + 1, fecha, cuota: capital + interes + extra, capital, interes, seguro: extra, saldo, abonoAplicado, prestamoId: prestamo.id, nombre: prestamo.nombre, entidad: prestamo.entidad });
      if (hayAbonos && saldo <= 0.005) break; // con el plazo acortado la última cuota llega antes
    }
    return out;
  }

  // Un movimiento con prestamoId y sin prestamoTipo es una cuota: así siguen valiendo los ya registrados.
  /** true si el movimiento es un abono extraordinario a capital y no una cuota del plan. */
  const esAbonoCapital = (m) => String((m && m.prestamoTipo) || 'Cuota') === 'Abono';

  /**
   * Estado de un préstamo a la fecha "hoy".
   * Las cuotas pagadas se cuentan de los movimientos marcados con prestamoId cuyo prestamoTipo no es
   * 'Abono', más las que ya habías pagado antes de registrarlo en la app. Los abonos a capital NO
   * avanzan el contador de cuotas: bajan el saldo y con él el plazo (o la cuota, según abonoReduce).
   */
  function estadoPrestamo(prestamo, movs, ctx) {
    const hoy = (ctx && ctx.hoy) || today();
    const aviso = (ctx && ctx.diasAviso) || 0;
    const monto = Number(prestamo.monto) || 0;
    const propios = (movs || []).filter((m) => m.prestamoId === prestamo.id && m.tipo !== 'Transferencia');
    const pagos = propios.filter((m) => !esAbonoCapital(m));
    const abonos = propios.filter(esAbonoCapital)
      .map((m) => ({ id: m.id, fecha: String(m.fecha || ''), monto: Number(m.monto) || 0, descripcion: m.descripcion || '', cuenta: m.cuenta || '' }))
      .sort((x, y) => x.fecha.localeCompare(y.fecha));
    const abonado = sum(abonos, (x) => x.monto);
    const planOriginal = planPrestamo(prestamo);
    const plan = abonos.length ? planPrestamo(prestamo, abonos) : planOriginal;
    const n = plan.length;
    const dias = Number(prestamo.periodicidadDias) || 30;
    // Misma fuente de verdad que el plan: la tasa (o la deducida de la cuota base, sin seguro).
    const base = basePrestamo(prestamo);
    const iPeriodo = base.i;
    const previas = Math.max(0, parseInt(prestamo.cuotasPagadasPrevias, 10) || 0);
    const pagadas = Math.min(n, previas + pagos.length);
    const pagado = sum(pagos, (m) => +m.monto);
    const pendientes = plan.slice(pagadas);
    const saldo = sum(pendientes, (c) => c.capital);
    const totalPlan = sum(plan, (c) => c.cuota);
    const faltaPagar = sum(pendientes, (c) => c.cuota);
    const intereses = sum(plan, (c) => c.interes);
    const interesesPendientes = sum(pendientes, (c) => c.interes);
    // El saldo se arma sumando capitales con decimales: redondear al peso evita progresos tipo 2e-16.
    const capitalPagado = Math.max(0, Math.round(monto - saldo));
    const cuotasAhorradas = Math.max(0, planOriginal.length - n);
    const interesAhorrado = Math.max(0, sum(planOriginal, (c) => c.interes) - intereses);
    const proxima = pendientes[0] || null;
    const atrasadas = pendientes.filter((c) => c.fecha < hoy);
    const diasAlPago = proxima ? diffDays(hoy, proxima.fecha) : null;
    // Cuándo se acaba de pagar, ya con abonos aplicados: la pantalla no tiene que buscar plan[n-1].
    const fechaUltimaCuota = pendientes.length ? plan[n - 1].fecha : null;
    const pagado100 = pagadas >= n || (abonado > 0 && saldo <= 0.005);

    let semaforo, mensaje;
    if (pagado100 && cuotasAhorradas > 0) { semaforo = 'verde'; mensaje = `¡Préstamo pagado! Lo liquidaste antes con abonos a capital: te ahorraste ${cuotasAhorradas} cuota(s).`; }
    else if (pagado100) { semaforo = 'verde'; mensaje = '¡Préstamo pagado! Ya no te deben cobrar más cuotas.'; }
    else if (atrasadas.length) { semaforo = 'rojo'; mensaje = `Tienes ${atrasadas.length} cuota(s) sin registrar desde el ${atrasadas[0].fecha}. Si ya las pagaste, regístralas.`; }
    else if (diasAlPago === 0) { semaforo = 'amarillo'; mensaje = `Hoy te cobran la cuota ${proxima.numero} de ${n}.`; }
    else if (diasAlPago <= aviso) { semaforo = 'amarillo'; mensaje = `Te cobran la cuota ${proxima.numero} de ${n} en ${diasAlPago} día(s).`; }
    else { semaforo = 'verde'; mensaje = `Al día. La cuota ${proxima.numero} de ${n} se cobra el ${proxima.fecha}.`; }

    return {
      plan, planOriginal, n, pagadas, pagado, pendientes, saldo, totalPlan, faltaPagar, intereses, interesesPendientes,
      abonos, abonado, capitalPagado, cuotasAhorradas, interesAhorrado, pagadoReal: pagado + abonado,
      tasaPeriodo: iPeriodo, tasaEA: Number(prestamo.tasaEA) > 0 ? Number(prestamo.tasaEA) : eaDesdePeriodo(iPeriodo, dias), tasaDeducida: !(Number(prestamo.tasaEA) > 0) && iPeriodo > 0,
      costoCredito: totalPlan - monto,
      cuotaTipica: plan.length ? plan[Math.min(pagadas, n - 1)].cuota : 0,
      // Lo que costaría la cuota si el interés se causara en periodos uniformes, con seguro incluido.
      // Si el extracto cobra más (causación diaria), la pantalla puede explicar la diferencia en vez
      // de hacer dudar al usuario de uno de los dos números: los dos son ciertos.
      cuotaTeorica: base.cuotaTeorica,
      proxima, diasAlPago, fechaUltimaCuota, atrasadas, pagado100,
      // "progreso" mide capital amortizado sobre el monto prestado: es lo honesto cuando hay abonos,
      // porque un abono grande avanza mucho sin pagar una sola cuota. "progresoCuotas" es el conteo
      // clásico de cuotas (pagadas de n), que al principio del plan siempre va por delante del capital.
      progreso: monto > 0 ? Math.min(1, capitalPagado / monto) : (pagado100 ? 1 : 0),
      progresoCuotas: n ? pagadas / n : 0,
      semaforo, mensaje,
      comprometidoPorMes: agruparCuotasPorMes(pendientes),
    };
  }

  /**
   * Qué pasaría si abonas "monto" a capital en "fecha": el número que de verdad importa antes de
   * decidir. Compara el estado de hoy contra el mismo estado con un abono más, así la simulación
   * usa exactamente las mismas reglas que el plan real (incluidos los abonos ya registrados).
   */
  function simularAbono(prestamo, movs, abono, ctx) {
    const monto = Number(abono && abono.monto) || 0;
    const fecha = (abono && abono.fecha) || (ctx && ctx.hoy) || today();
    const base = estadoPrestamo(prestamo, movs, ctx);
    const ultima = (e) => (e.plan.length ? e.plan[e.plan.length - 1].fecha : '');
    if (!(monto > 0)) return { nuevoSaldo: base.saldo, cuotasAhorradas: 0, interesAhorrado: 0, nuevaUltimaFecha: ultima(base), nuevaCuota: base.proxima ? base.proxima.cuota : 0 };
    const sim = estadoPrestamo(prestamo, (movs || []).concat([{ id: '__simulado__', prestamoId: prestamo.id, prestamoTipo: 'Abono', tipo: 'Gasto', fecha, monto }]), ctx);
    return {
      nuevoSaldo: sim.saldo,
      cuotasAhorradas: Math.max(0, base.n - sim.n),
      interesAhorrado: Math.max(0, base.intereses - sim.intereses),
      nuevaUltimaFecha: ultima(sim),
      // La cuota que interesa es la de después del abono (con abonoReduce 'Cuota' es la que baja),
      // no la que te cobran mañana: las cuotas anteriores al abono siguen valiendo lo de siempre.
      nuevaCuota: (sim.plan.filter((c) => c.fecha >= fecha)[0] || {}).cuota || 0,
    };
  }

  /** Estado de todos los préstamos activos, del cobro más próximo al más lejano. */
  function estadoPrestamos(prestamos, movs, ctx) {
    return (prestamos || []).filter((p) => p.activo !== false && p.activo !== 'FALSE')
      .map((p) => ({ ...p, estado: estadoPrestamo(p, movs, ctx) }))
      .sort((a, b) => {
        if (a.estado.pagado100 !== b.estado.pagado100) return a.estado.pagado100 ? 1 : -1;
        return String(a.estado.proxima ? a.estado.proxima.fecha : '9999').localeCompare(String(b.estado.proxima ? b.estado.proxima.fecha : '9999'));
      });
  }

  /** Cuánto suman las cuotas de todos los préstamos que caen dentro de un rango de fechas. */
  function cuotasPrestamosEnRango(prestamosConEstado, desde, hasta) {
    return sum(prestamosConEstado || [], (p) => sum(p.estado.pendientes.filter((c) => c.fecha >= desde && c.fecha <= hasta), (c) => c.cuota));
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
    totales, inRange, porCentro, porCuenta, porItem, serie, rangoAnterior, pctCambio, recomendaciones, UMBRALES,
    estadoMetas, siguienteFechaMeta, saldoCuenta, comisionTraslado, CANALES_RETIRO,
    tasaPeriodo, periodosAnio, tasaImplicita, eaDesdePeriodo, eaDesdeMensual, mensualDesdeEa,
    basePrestamo, planPrestamo, estadoPrestamo, estadoPrestamos, cuotasPrestamosEnRango, fechaCuotaPrestamo, simularAbono, esAbonoCapital,
    primeraCuotaDesde, cuotasTranscurridas,
    normTxt, esUsd, tasaCuenta, aCop, montoEnCuenta,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = FinCalc;
  else root.FinCalc = FinCalc;
})(typeof window !== 'undefined' ? window : globalThis);
