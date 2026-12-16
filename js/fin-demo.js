/* Datos de ejemplo para el modo demostración (finanzas.html?demo=1). Nada se guarda. */
(function () {
  'use strict';
  function rnd(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  function bootstrap() {
    const C = window.FinCalc;
    const r = rnd(42);
    const centros = [
      ['c1', 'Casa', '🏠', '#338ced', 1200000], ['c2', 'Familia', '👨‍👩‍👧', '#e24d8b', 300000], ['c3', 'Universidad', '🎓', '#9887ef', 500000],
      ['c4', 'Trabajo', '💼', '#00a888', 0], ['c5', 'Paseo', '🏖️', '#d28e05', 250000], ['c6', 'Comida', '🍽️', '#e76624', 600000],
      ['c7', 'Moto', '🏍️', '#eb6263', 250000], ['c8', 'Antojos', '🍦', '#e24d8b', 120000], ['c9', 'Salud', '🩺', '#00a888', 0],
      ['c10', 'Ahorro', '🐷', '#0aac23', 0, true], ['c11', 'Otros', '📦', '#9c9c9c', 0], ['c12', 'Comisiones bancarias', '🏦', '#9c9c9c', 0],
    ].map((c, i) => ({ id: c[0], nombre: c[1], icono: c[2], color: c[3], topeMensual: c[4], esAhorro: !!c[5], activo: true, orden: i + 1 }));
    const cuentas = [
      { id: 'k1', nombre: 'Efectivo', tipo: 'Efectivo', activa: true, color: '#6b7280', saldoInicial: 400000 },
      { id: 'k2', nombre: 'Débito Bancolombia', tipo: 'Débito', activa: true, color: '#d28e05', saldoInicial: 1500000, retirosGratisMes: 2, comCajero: 6500, comCorresponsal: 4500, comTransferencia: 0, comConsignacion: 0 },
      { id: 'k5', nombre: 'Nequi', tipo: 'Débito', activa: true, color: '#e24d8b', saldoInicial: 50000, retirosGratisMes: 0, comCajero: 0, comCorresponsal: 0 },
      { id: 'k6', nombre: 'Débito dólares', tipo: 'Débito', activa: true, color: '#00a888', saldoInicial: 850, moneda: 'USD', tasaCambio: 4120, tasaFecha: C.today(), tasaFuente: 'TRM oficial', retirosGratisMes: 0 },
      { id: 'k3', nombre: 'Visa Oro', tipo: 'Crédito', cupo: 4000000, diaCorte: 15, diaPago: 5, tasaEA: 28.5, cuotaManejo: 32000, activa: true, color: '#338ced' },
      { id: 'k4', nombre: 'Mastercard', tipo: 'Crédito', cupo: 2500000, diaCorte: 28, diaPago: 15, tasaEA: 30, cuotaManejo: 25000, activa: true, color: '#9887ef' },
    ];
    const hoy = C.today();
    const movs = [];
    const items = [];
    let id = 1, iid = 1;
    const add = (fecha, tipo, centro, cuenta, monto, descripcion, cuotas, metaId) => {
      if (fecha > hoy) return null;
      const m = { id: 'd' + String(id++).padStart(5, '0'), fecha, tipo, centro, cuenta, monto: Math.round(monto / 100) * 100, cuotas: cuotas || 1, descripcion, notas: '', metaId: metaId || '', cuentaDestino: '', canal: '', refId: '' };
      movs.push(m);
      return m;
    };
    // Desglose de factura: lo que alimenta el indicador de "en qué exactamente se va el dinero".
    const it = (mov, filas) => {
      if (!mov) return mov;
      filas.forEach((f) => items.push({ id: 'it' + String(iid++).padStart(5, '0'), movId: mov.id, fecha: mov.fecha, tipo: mov.tipo, centro: mov.centro, cuenta: mov.cuenta, descripcion: f[0], cantidad: f[1], valor: Math.round(f[2]), origen: 'demo' }));
      return mov;
    };
    /** Reparte un total entre varios ítems según su porcentaje; el último cuadra la diferencia. */
    const repartir = (total, base) => {
      let acum = 0;
      return base.map((b, i) => {
        const v = i === base.length - 1 ? total - acum : Math.round((total * b[2]) / 100) * 100;
        acum += v;
        return [b[0], b[1], v];
      });
    };
    // Gasto en la cuenta en dólares: el libro guarda pesos y además el valor original.
    const usd = (fecha, centro, dolares, descripcion) => {
      const m = add(fecha, 'Gasto', centro, 'k6', dolares * 4120, descripcion);
      if (m) { m.montoDivisa = dolares; m.tasa = 4120; }
      return m;
    };
    const tras = (fecha, desde, hacia, monto, canal, fee) => {
      const t = add(fecha, 'Transferencia', '', desde, monto, canal === 'Cajero' || canal === 'Corresponsal' ? 'Retiro de efectivo' : 'Traslado');
      if (!t) return;
      t.cuentaDestino = hacia; t.canal = canal;
      if (fee) { const f = add(fecha, 'Gasto', 'c12', desde, fee, 'Comisión ' + canal.toLowerCase()); f.refId = t.id; }
    };
    for (let k = 13; k >= 0; k--) {
      const base = C.addMonths(hoy.slice(0, 8) + '01', -k, 1);
      const day = (d) => base.slice(0, 8) + String(d).padStart(2, '0');
      [1, 15].forEach((d) => it(add(day(d), 'Ingreso', 'c4', 'k2', 3800000, 'Nómina', 1), [
        ['Sueldo básico', 1, 3900000], ['Auxilio de transporte', 1, 100000], ['Bonificación', 1, 150000],
        ['Salud y pensión', 1, -350000],
      ]));
      if (r() > 0.5) add(day(20), 'Ingreso', 'c4', 'k2', 400000 + r() * 900000, 'Freelance', 1);
      add(day(2), 'Gasto', 'c1', 'k2', 1100000, 'Arriendo');
      add(day(5), 'Gasto', 'c1', 'k2', 180000 + r() * 60000, 'Servicios públicos');
      add(day(6), 'Gasto', 'c1', 'k3', 75000, 'Internet');
      add(day(3), 'Gasto', 'c2', 'k1', 200000 + r() * 150000, 'Mercado mamá');
      add(day(8), 'Gasto', 'c3', 'k2', 380000, 'Cuota semestre');
      for (let w = 0; w < 4; w++) {
        const merc = add(day(4 + w * 7), 'Gasto', 'c6', w % 2 ? 'k3' : 'k1', 90000 + r() * 80000, 'Mercado');
        if (merc && k < 4) it(merc, repartir(merc.monto, [['Pollo', 1, 22], ['Verduras', 1, 15], ['Aseo del hogar', 1, 13], ['Leche', 2, 12], ['Café', 1, 12], ['Huevos', 1, 10], ['Arroz', 1, 8], ['Pan', 2, 8]]));
        const anto = add(day(6 + w * 7), 'Gasto', 'c8', 'k1', 10000 + r() * 30000, 'Antojo');
        if (anto && k < 4) it(anto, repartir(anto.monto, [['Helado', 1, 55], ['Gaseosa', 1, 45]]));
        const gas = add(day(5 + w * 7), 'Gasto', 'c7', 'k1', 25000 + r() * 15000, 'Gasolina');
        if (gas && k < 4) it(gas, [['Gasolina corriente', 1, gas.monto]]);
      }
      if (r() > 0.6) add(day(22), 'Gasto', 'c5', 'k3', 300000 + r() * 500000, 'Paseo fin de semana', 3);
      if (r() > 0.7) add(day(18), 'Gasto', 'c9', 'k2', 60000 + r() * 100000, 'Cita médica');
      add(day(16), 'Gasto', 'c10', 'k2', 500000, 'Ahorro quincenal', 1, 'm1');
      tras(day(2), 'k2', 'k1', 300000, 'Cajero');
      tras(day(12), 'k2', 'k1', 300000, 'Cajero');
      tras(day(24), 'k2', 'k1', 250000, 'Corresponsal', 4500);
      if (r() > 0.5) tras(day(20), 'k1', 'k5', 100000, 'Consignación');
    }
    usd(C.addDays(hoy, -6), 'c3', 12.99, 'Suscripción de estudio');
    usd(C.addDays(hoy, -18), 'c8', 34.5, 'Compra en línea');
    it(add(C.addDays(hoy, -20), 'Gasto', 'c3', 'k4', 1800000, 'Portátil', 12), [['Portátil', 1, 1700000], ['Garantía extendida', 1, 100000]]);
    add(C.addDays(hoy, -3), 'Gasto', 'c7', 'k3', 650000, 'Mantenimiento moto', 6);
    // Tres casos a propósito: solo tasa (la cuota se calcula), solo cuota (la tasa se deduce)
    // y uno con las dos, como viene en un extracto real: el banco causa intereses por días
    // y su cuota no coincide con la de la anualidad pareja.
    const prestamos = [
      { id: 'pr1', nombre: 'Crédito de libre inversión', entidad: 'Bancolombia', tipo: 'Banco', monto: 12000000, fechaDesembolso: C.addMonths(hoy, -8), cuotasTotal: 36, valorCuota: 0, periodicidadDias: 30, primeraCuotaFecha: C.addMonths(C.addMonths(hoy, -8), 1), diaPago: 5, tasaEA: 21.9, seguro: 18000, cuotasPagadasPrevias: 0, abonoReduce: 'Plazo', centro: 'c11', cuenta: 'k2', notas: 'Obligación 00123456', activo: true },
      { id: 'pr2', nombre: 'Moto', entidad: 'Crediflash', tipo: 'Fintech', monto: 4500000, fechaDesembolso: C.addMonths(hoy, -3), cuotasTotal: 18, valorCuota: 340000, periodicidadDias: 30, primeraCuotaFecha: C.addMonths(C.addMonths(hoy, -3), 1), diaPago: 20, tasaEA: 0, seguro: 0, cuotasPagadasPrevias: 0, abonoReduce: 'Cuota', centro: 'c7', cuenta: 'k2', notas: '', activo: true },
      { id: 'pr3', nombre: 'Compra de computador', entidad: 'Banco de Bogotá', tipo: 'Banco', monto: 2000000, fechaDesembolso: C.addMonths(hoy, -5), cuotasTotal: 48, valorCuota: 66390, periodicidadDias: 30, primeraCuotaFecha: C.addMonths(C.addMonths(hoy, -5), 1), diaPago: 16, tasaEA: 23.87, seguro: 3160, cuotasPagadasPrevias: 0, abonoReduce: 'Plazo', centro: 'c11', cuenta: 'k2', notas: 'Cuota del extracto; el banco causa intereses por días', activo: true },
    ];
    // Todas las cuotas ya vencidas están pagadas: las 3 últimas se registran como egresos
    // ligados al préstamo y el resto quedan como "pagadas antes de usar la app".
    prestamos.forEach((pr) => {
      const plan = C.planPrestamo(pr);
      const vencidas = plan.filter((q) => q.fecha <= hoy);
      const conMovimiento = vencidas.slice(-3);
      pr.cuotasPagadasPrevias = vencidas.length - conMovimiento.length;
      conMovimiento.forEach((q) => {
        const mv = add(q.fecha, 'Gasto', pr.centro, pr.cuenta, q.cuota, `Cuota ${q.numero}/${plan.length} · ${pr.nombre}`);
        if (mv) { mv.prestamoId = pr.id; mv.prestamoTipo = 'Cuota'; }
      });
    });
    // Un abono extraordinario a capital pagado en efectivo, para ver el ahorro en intereses.
    const abono = add(C.addDays(hoy, -20), 'Gasto', 'c11', 'k1', 1500000, 'Abono a capital · Crédito de libre inversión');
    if (abono) { abono.prestamoId = 'pr1'; abono.prestamoTipo = 'Abono'; }
    const metas = [
      { id: 'm1', nombre: 'Fondo de emergencia', monto: 500000, frecuenciaDias: 15, proximaFecha: C.addDays(hoy, 2), objetivo: 12000000, centro: 'c10', cuenta: 'k2', activa: true },
      { id: 'm2', nombre: 'Viaje fin de año', monto: 200000, frecuenciaDias: 30, proximaFecha: C.addDays(hoy, -1), objetivo: 2000000, centro: 'c10', cuenta: 'k1', activa: true },
    ];
    return {
      user: { email: 'demo@ejemplo.com', name: 'Demo', picture: '' },
      movimientos: movs, centros, cuentas, metas, prestamos, items,
      config: { moneda: 'COP', locale: 'es-CO', limiteUso: 30, diasAviso: 3, emailAlertas: true },
      ia: { configurada: true, proveedor: 'demo' },
    };
  }

  function scan() {
    return {
      tipo: 'Gasto', fecha: window.FinCalc.today(), comercio: 'Supermercado Ejemplo', descripcion: 'Mercado', total: 87450, moneda: 'COP',
      medioPago: 'Crédito', ultimos4: '', cuotas: 1, centroSugerido: 'Comida', impuestos: 9800, confianza: 'alta', notas: 'Ejemplo del modo demo.',
      items: [
        { descripcion: 'Arroz 5 kg', cantidad: 1, valor: 21900 }, { descripcion: 'Leche x6', cantidad: 1, valor: 24300 },
        { descripcion: 'Huevos x30', cantidad: 1, valor: 18750 }, { descripcion: 'Chocolatina', cantidad: 3, valor: 7500 },
        { descripcion: 'Detergente', cantidad: 1, valor: 15000 },
      ],
    };
  }

  window.FinDemo = { bootstrap, scan };
})();
