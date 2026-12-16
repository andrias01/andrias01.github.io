/**
 * Alertas.gs — Recordatorio diario por correo (7 a.m.).
 *
 * Usa los MISMOS cálculos que la web: FinCalc.gs es una copia byte a byte de
 * js/fin-calc.js. Si un número no coincide entre el correo y la app, lo que falló
 * es esa copia (npm run test:invariantes lo detecta).
 *
 * Depende de Datos.gs, Schema.gs y FinCalc.gs.
 */

/** Se ejecuta todos los días a las 7 a.m. (y desde Ajustes → «Enviar prueba»). */
function dailyAlerts(forzar) {
  forzar = forzar === true;
  migrarSiHaceFalta_();
  const cfg = readConfig_();
  if (!cfg.emailAlertas && !forzar) return { enviado: false, motivo: 'desactivado' };

  const owner = PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL');
  if (!owner) return { enviado: false, motivo: 'falta OWNER_EMAIL' };
  if (typeof FinCalc === 'undefined') return { enviado: false, motivo: 'falta FinCalc.gs' };

  const alertas = calcularAlertas_(cfg);
  if (!alertas.length && !forzar) return { enviado: false, motivo: 'sin alertas' };

  const html = '<div style="font-family:Arial,sans-serif;font-size:14px"><h2>Recordatorios de tus finanzas</h2>' +
    (alertas.length ? '<ul><li>' + alertas.join('</li><li>') + '</li></ul>' : '<p>Prueba enviada: hoy no tienes alertas. ✅</p>') + '</div>';
  MailApp.sendEmail({
    to: owner,
    subject: '💰 Finanzas: ' + (alertas.length ? alertas.length + ' recordatorio(s)' : 'prueba de recordatorios'),
    htmlBody: html,
  });
  return { enviado: true, alertas: alertas.length };
}

/**
 * Umbral configurable, devuelto en tanto por uno (la configuración los guarda en
 * porcentaje entero). Si la hoja todavía no tiene la clave, cae a FinCalc.UMBRALES y
 * de ahí a DEFAULT_CONFIG: el correo y la pantalla de Indicadores usan el mismo número.
 */
function umbralPct_(cfg, clave) {
  const base = (typeof FinCalc !== 'undefined' && FinCalc.UMBRALES) || {};
  return (Number((cfg || {})[clave]) || Number(base[clave]) || Number(DEFAULT_CONFIG[clave]) || 0) / 100;
}

/**
 * Arma la lista de recordatorios. Separada de dailyAlerts para poder leerla sin
 * mandar correo: ejecuta `Logger.log(calcularAlertas_(readConfig_()).join('\n'))`.
 */
function calcularAlertas_(cfg) {
  const C = FinCalc; // definido en FinCalc.gs
  const hoy = C.today();
  const aviso = cfg.diasAviso;
  const movs = readAll_('movimientos');
  const centros = readAll_('centros');
  const fmt = (n) => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const alertas = [];
  // Umbrales configurables desde Ajustes (antes estaban quemados aquí).
  const usoCritico = umbralPct_(cfg, 'usoTarjetaCritico');
  const avisoTope = umbralPct_(cfg, 'avisoTope');

  // Metas de ahorro
  C.estadoMetas(readAll_('metas'), movs, hoy).forEach((m) => {
    if (m.vencida) alertas.push('🐷 Ahorro atrasado: <b>' + m.nombre + '</b> (' + fmt(m.monto) + ') tocaba el ' + m.proximaFecha + '.');
    else if (m.diasParaAporte <= aviso) alertas.push('🐷 Ahorro: <b>' + m.nombre + '</b> (' + fmt(m.monto) + ') ' + (m.hoyToca ? '<b>hoy</b>' : 'en ' + m.diasParaAporte + ' día(s), el ' + m.proximaFecha) + '.');
  });

  // Tarjetas de crédito
  readAll_('cuentas').filter((c) => c.tipo === 'Crédito' && c.activa !== false).forEach((t) => {
    const e = C.estadoTarjeta(t, movs, { hoy: hoy, limiteUso: cfg.limiteUso });
    if (e.diasAlPago <= aviso && e.valorProximoPago > 0) alertas.push('💳 <b>' + t.nombre + '</b>: paga ' + fmt(e.valorProximoPago) + (e.diasAlPago === 0 ? ' <b>hoy</b>' : ' antes del ' + e.proximoPago) + '.');
    if (e.diasAlCorte === 0) alertas.push('💳 <b>' + t.nombre + '</b>: hoy es el corte. Desde mañana tus compras se pagan en ~' + e.diasFinanciacionMejor + ' días.');
    else if (e.diasAlCorte <= aviso) alertas.push('💳 <b>' + t.nombre + '</b>: corte en ' + e.diasAlCorte + ' día(s). Si puedes, espera al ' + e.mejorDia + ' para comprar.');
    if (e.uso >= usoCritico) alertas.push('⚠️ <b>' + t.nombre + '</b>: usas el ' + Math.round(e.uso * 100) + '% del cupo.');
  });

  // Préstamos
  C.estadoPrestamos(readAll_('prestamos'), movs, { hoy: hoy, diasAviso: aviso }).forEach((p) => {
    const e = p.estado;
    if (e.pagado100) return;
    const quien = p.entidad ? ' (' + p.entidad + ')' : '';
    if (e.atrasadas.length) alertas.push('🏦 Préstamo <b>' + p.nombre + '</b>' + quien + ': ' + e.atrasadas.length + ' cuota(s) sin registrar desde el ' + e.atrasadas[0].fecha + '.');
    else if (e.proxima && e.diasAlPago !== null && e.diasAlPago <= aviso) alertas.push('🏦 Préstamo <b>' + p.nombre + '</b>' + quien + ': te cobran ' + fmt(e.proxima.cuota) + (e.diasAlPago === 0 ? ' <b>hoy</b>' : ' el ' + e.proxima.fecha) + ' (cuota ' + e.proxima.numero + ' de ' + e.n + ').');
  });

  // Topes por centro de costo
  const mes = hoy.slice(0, 7);
  const delMes = movs.filter((m) => m.fecha.slice(0, 7) === mes && m.tipo === 'Gasto');
  centros.filter((c) => Number(c.topeMensual) > 0).forEach((c) => {
    const g = C.sum(delMes.filter((m) => m.centro === c.id), (m) => m.monto);
    const u = g / c.topeMensual;
    if (u >= 1) alertas.push('🚨 ' + c.icono + ' <b>' + c.nombre + '</b> superó su tope del mes: ' + fmt(g) + ' de ' + fmt(c.topeMensual) + '.');
    else if (u >= avisoTope) alertas.push('⚠️ ' + c.icono + ' <b>' + c.nombre + '</b> va en el ' + Math.round(u * 100) + '% de su tope del mes.');
  });

  return alertas;
}
