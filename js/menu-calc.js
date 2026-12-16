/* Cálculos del recetario: menús, escalado de recetas y lista de mercado. Sin DOM, se puede probar con Node. */
(function (root) {
  'use strict';

  // ---------- Fechas (siempre 'YYYY-MM-DD', hora local) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const daysInMonth = (y, m0) => new Date(y, m0 + 1, 0).getDate();
  const addMonths = (s, n) => { const d = parse(s); const y = d.getFullYear(), m = d.getMonth() + n; return ymd(new Date(y, m, Math.min(d.getDate(), daysInMonth(y, m)))); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const startOfWeek = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ymd(d); }; // lunes
  const monthKey = (s) => String(s).slice(0, 7);
  const mesRange = (k) => { const [y, m] = String(k).split('-').map(Number); return { desde: `${k}-01`, hasta: `${k}-${pad(daysInMonth(y, m - 1))}` }; };
  const semana = (s) => { const l = startOfWeek(s); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(l, i)); };
  const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  const normTxt = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
  const inRange = (rows, desde, hasta) => rows.filter((r) => r.fecha >= desde && r.fecha <= hasta);

  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const COMIDAS = ['Desayuno', 'Almuerzo', 'Cena'];
  const TIPOS = ['Desayuno', 'Principal', 'Acompañamiento', 'Postre', 'Bebida'];
  const PROTEINAS = ['Pollo', 'Res', 'Cerdo', 'Pescado', 'Granos', 'Huevo', 'Vegetariano', 'Otro'];

  // Orden de los pasillos del supermercado: así se recorre el mercado sin dar vueltas.
  const CATEGORIAS = [
    { id: 'Carnes', nombre: 'Carnes y pescados', icono: '🥩' },
    { id: 'Verduras', nombre: 'Frutas y verduras', icono: '🥬' },
    { id: 'Lacteos', nombre: 'Lácteos y huevos', icono: '🥛' },
    { id: 'Granos', nombre: 'Granos y abarrotes', icono: '🌾' },
    { id: 'Condimentos', nombre: 'Condimentos y salsas', icono: '🧂' },
    { id: 'Panaderia', nombre: 'Panadería', icono: '🍞' },
    { id: 'Congelados', nombre: 'Congelados', icono: '🧊' },
    { id: 'Bebidas', nombre: 'Bebidas', icono: '🥤' },
    { id: 'Otros', nombre: 'Aseo y otros', icono: '🧴' },
    // No se compra: sale de lo que quedó del día anterior (arroz, frijoles, carne).
    { id: 'Sobras', nombre: 'De las sobras del día anterior', icono: '♻️', noSeCompra: true },
  ];
  const catById = {};
  CATEGORIAS.forEach((c, i) => { catById[c.id] = Object.assign({ orden: i }, c); });
  const categoria = (id) => catById[id] || { id: 'Otros', nombre: 'Aseo y otros', icono: '🧴', orden: 99 };

  /**
   * Unidades. "base" es la unidad en la que se suma todo (gramos, mililitros o la unidad misma)
   * y "factor" cuánto vale 1 de esta unidad en la base. La libra es la del mercado: 500 g.
   */
  const UNIDADES = [
    { id: 'g', label: 'gramos (g)', base: 'g', factor: 1 },
    { id: 'kg', label: 'kilos (kg)', base: 'g', factor: 1000 },
    { id: 'lb', label: 'libras (500 g)', base: 'g', factor: 500 },
    { id: 'ml', label: 'mililitros (ml)', base: 'ml', factor: 1 },
    { id: 'L', label: 'litros (L)', base: 'ml', factor: 1000 },
    { id: 'taza', label: 'tazas', base: 'ml', factor: 240 },
    { id: 'cda', label: 'cucharadas', base: 'ml', factor: 15 },
    { id: 'cdta', label: 'cucharaditas', base: 'ml', factor: 5 },
    { id: 'unidad', label: 'unidades', base: 'unidad', factor: 1 },
    { id: 'diente', label: 'dientes', base: 'diente', factor: 1 },
    { id: 'rama', label: 'ramas', base: 'rama', factor: 1 },
    { id: 'hoja', label: 'hojas', base: 'hoja', factor: 1 },
    { id: 'atado', label: 'atados', base: 'atado', factor: 1 },
    { id: 'tajada', label: 'tajadas', base: 'tajada', factor: 1 },
    { id: 'sobre', label: 'sobres', base: 'sobre', factor: 1 },
    { id: 'al gusto', label: 'al gusto', base: 'al gusto', factor: 0 },
  ];
  const uById = {};
  UNIDADES.forEach((u) => { uById[u.id] = u; });
  // Lo que se escribe de otras formas pero es la misma unidad.
  const ALIAS = { u: 'unidad', und: 'unidad', unidades: 'unidad', gr: 'g', gramos: 'g', kilo: 'kg', kilos: 'kg', libra: 'lb', libras: 'lb', l: 'L', lt: 'L', litro: 'L', litros: 'L', tazas: 'taza', cucharada: 'cda', cucharadas: 'cda', cucharadita: 'cdta', cucharaditas: 'cdta', dientes: 'diente', ramas: 'rama', atados: 'atado', tajadas: 'tajada', sobres: 'sobre', pizca: 'al gusto', '': 'unidad' };
  function unidad(id) {
    if (uById[id]) return uById[id];
    const n = normTxt(id);
    return uById[n] || uById[ALIAS[n]] || { id: String(id), label: String(id), base: String(id), factor: 1 };
  }

  /** Pasa una cantidad a su unidad base, para poder sumar peras con peras. */
  function aBase(cantidad, uid) {
    const u = unidad(uid);
    if (u.base === 'al gusto') return { q: 0, u: 'al gusto' };
    return { q: (Number(cantidad) || 0) * u.factor, u: u.base };
  }

  /** 1250 g -> "1,25 kg". Devuelve texto corto y legible para la lista de mercado. */
  function fmtCant(q, base, locale) {
    const loc = locale || 'es-CO';
    const n = Number(q) || 0;
    const nf = (x, d) => new Intl.NumberFormat(loc, { maximumFractionDigits: d == null ? 2 : d }).format(x);
    if (base === 'al gusto') return 'al gusto';
    if (base === 'g') return n >= 1000 ? `${nf(n / 1000)} kg` : `${nf(Math.round(n), 0)} g`;
    if (base === 'ml') return n >= 1000 ? `${nf(n / 1000)} L` : `${nf(Math.round(n), 0)} ml`;
    const par = PLURAL[base] || [base, base];
    return `${nf(n)} ${n === 1 ? par[0] : par[1]}`;
  }
  const PLURAL = {
    unidad: ['unidad', 'unidades'], diente: ['diente', 'dientes'], rama: ['rama', 'ramas'],
    hoja: ['hoja', 'hojas'], atado: ['atado', 'atados'], tajada: ['tajada', 'tajadas'], sobre: ['sobre', 'sobres'],
  };

  // ---------- Recetas ----------
  const ingsPorReceta = (ings) => {
    const by = {};
    (ings || []).forEach((x) => { (by[x.recetaId] || (by[x.recetaId] = [])).push(x); });
    Object.keys(by).forEach((k) => by[k].sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0)));
    return by;
  };
  // Un paso por línea. Se le quita la numeración o la viñeta con la que venga escrito
  // ("1.", "2)", "- ", "• "), porque la app ya numera los pasos al pintarlos.
  const pasosDe = (receta) => String((receta && receta.pasos) || '').split(/\r?\n/).map((s) => s.replace(/^\s*(?:\d+[.)\-]|[-*•])\s+/, '').trim()).filter(Boolean);
  const tagsDe = (receta) => String((receta && receta.tags) || '').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const factorPorciones = (receta, porciones) => (Number(porciones) || 4) / (Number(receta && receta.porciones) || 4);

  /** Ingredientes de una receta escalados a las porciones que vas a cocinar. */
  function escalar(ings, receta, porciones) {
    const f = factorPorciones(receta, porciones);
    return (ings || []).map((x) => Object.assign({}, x, { cantidad: (Number(x.cantidad) || 0) * f, factor: f }));
  }

  // ---------- Menú ----------
  /** { 'Desayuno': fila, 'Almuerzo': fila, 'Cena': fila } de un día. */
  function diaDeMenu(fecha, menu) {
    const out = {};
    (menu || []).forEach((m) => { if (m.fecha === fecha) out[m.comida] = m; });
    return out;
  }

  /** Última fecha en la que se usó cada receta. */
  function ultimoUso(menu) {
    const by = {};
    (menu || []).forEach((m) => { if (m.recetaId && (!by[m.recetaId] || m.fecha > by[m.recetaId])) by[m.recetaId] = m.fecha; });
    return by;
  }

  /** Cuántas veces se usó cada receta (para ver las favoritas y las olvidadas). */
  function vecesUsada(menu) {
    const by = {};
    (menu || []).forEach((m) => { if (m.recetaId) by[m.recetaId] = (by[m.recetaId] || 0) + 1; });
    return by;
  }

  /**
   * Arma un menú variado para los días que le pases.
   * Evita repetir la misma receta y la misma proteína en días seguidos, limita las sopas
   * y prefiere lo que hace más tiempo no se cocina. Devuelve [{ fecha, asignaciones }].
   */
  function generarMenu(opts) {
    const o = opts || {};
    const dias = o.dias || [];
    const recetas = (o.recetas || []).filter((r) => r.activa !== false);
    const porciones = Number(o.porciones) || 4;
    const cenaIgual = o.cenaIgualAlmuerzo !== false;
    const rnd = o.rnd || Math.random;
    const usos = Object.assign({}, ultimoUso(o.menu || []));
    const desayunos = recetas.filter((r) => r.tipo === 'Desayuno');
    const principales = recetas.filter((r) => r.tipo === 'Principal');
    const prevProt = [];      // proteínas de los días ya asignados, el último primero
    const protSemana = {};    // cuántas veces va cada proteína en esta tanda
    let sopas = 0;

    const elegir = (cands, fecha, esPrincipal) => {
      if (!cands.length) return null;
      let mejor = null, mejorPunto = -Infinity;
      cands.forEach((r) => {
        const ult = usos[r.id];
        const dias_ = ult ? diffDays(ult, fecha) : 120;
        if (esPrincipal && dias_ >= 0 && dias_ < 4) return;   // nada de repetir el plato en la misma semana
        if (!esPrincipal && dias_ >= 0 && dias_ < 2) return;
        let p = Math.min(Math.abs(dias_), 45) + rnd() * 6;
        if (esPrincipal) {
          const prot = r.proteina || 'Otro';
          if (prevProt[0] === prot) p -= 14;                   // dos días seguidos de lo mismo, no
          if (prevProt[1] === prot) p -= 6;
          const n = protSemana[prot] || 0;
          p -= n * 7;                                          // reparte las proteínas
          if (!n) p += 8;                                      // premia la que todavía no sale
          if (tagsDe(r).indexOf('sopa') >= 0) p -= sopas * 16; // máximo un par de sopas por semana
          if (Number(r.tiempoMin) > 90) p -= 4;                // los platos largos, de vez en cuando
        }
        if (p > mejorPunto) { mejorPunto = p; mejor = r; }
      });
      return mejor || cands[Math.floor(rnd() * cands.length)];
    };

    return dias.map((fecha) => {
      const asignaciones = [];
      const des = elegir(desayunos, fecha, false);
      if (des) { asignaciones.push({ comida: 'Desayuno', recetaId: des.id, porciones: porciones }); usos[des.id] = fecha; }
      const pri = elegir(principales, fecha, true);
      if (pri) {
        asignaciones.push({ comida: 'Almuerzo', recetaId: pri.id, porciones: porciones });
        if (cenaIgual) asignaciones.push({ comida: 'Cena', recetaId: pri.id, porciones: porciones, notas: 'Lo mismo del almuerzo' });
        usos[pri.id] = fecha;
        const prot = pri.proteina || 'Otro';
        prevProt.unshift(prot);
        protSemana[prot] = (protSemana[prot] || 0) + 1;
        if (tagsDe(pri).indexOf('sopa') >= 0) sopas++;
      }
      return { fecha: fecha, asignaciones: asignaciones };
    });
  }

  // ---------- Lista de mercado ----------
  /**
   * Suma los ingredientes de todo lo planeado entre dos fechas, descuenta lo que ya hay
   * en la despensa y lo agrupa por pasillo del supermercado.
   * opts: { menu, recetas, ingredientes, despensa, desde, hasta, previos (lista guardada) }
   */
  function listaMercado(opts) {
    const o = opts || {};
    const recetasById = {};
    (o.recetas || []).forEach((r) => { recetasById[r.id] = r; });
    const ings = ingsPorReceta(o.ingredientes);
    const filas = inRange(o.menu || [], o.desde, o.hasta);
    const acc = {};
    let comidas = 0, sinReceta = 0;

    filas.forEach((m) => {
      const r = recetasById[m.recetaId];
      if (!r) { sinReceta++; return; }
      comidas++;
      const f = factorPorciones(r, m.porciones);
      (ings[r.id] || []).forEach((x) => {
        const b = aBase((Number(x.cantidad) || 0) * f, x.unidad);
        const clave = normTxt(x.nombre) + '|' + b.u;
        const it = acc[clave] || (acc[clave] = {
          clave: clave, nombre: String(x.nombre || '').trim(), base: b.u,
          categoria: categoria(x.categoria).id, cantidad: 0, veces: 0, recetas: [], notas: [],
        });
        it.cantidad += b.q;
        it.veces++;
        if (it.recetas.indexOf(r.nombre) < 0) it.recetas.push(r.nombre);
        if (x.nota && it.notas.indexOf(x.nota) < 0) it.notas.push(x.nota);
      });
    });

    // Lo que ya está en la casa no se vuelve a comprar.
    (o.despensa || []).forEach((d) => {
      const b = aBase(d.cantidad, d.unidad);
      const it = acc[normTxt(d.nombre) + '|' + b.u];
      if (!it || !b.q) return;
      it.enCasa = (it.enCasa || 0) + b.q;
    });

    // Precio y visto bueno de la lista guardada del mismo periodo.
    const prev = {};
    (o.previos || []).forEach((x) => { prev[normTxt(x.nombre) + '|' + (x.unidad || '')] = x; });

    const todos = Object.keys(acc).map((k) => {
      const it = acc[k];
      const falta = Math.max(0, it.cantidad - (it.enCasa || 0));
      const p = prev[normTxt(it.nombre) + '|' + it.base] || {};
      // El precio se guarda por la cantidad de la lista anterior: se reusa como precio unitario.
      const precioUnit = Number(p.precio) > 0 && Number(p.cantidad) > 0 ? Number(p.precio) / Number(p.cantidad) : 0;
      return Object.assign(it, {
        unidad: it.base,
        comprar: falta,
        precio: precioUnit ? Math.round(precioUnit * falta) : 0,
        precioUnit: precioUnit,
        comprado: p.comprado === true,
      });
    });

    // Lo que sale de las sobras del día anterior no se compra: se avisa aparte.
    const sobras = todos.filter((it) => categoria(it.categoria).noSeCompra);
    const compra = todos.filter((it) => !categoria(it.categoria).noSeCompra);
    // Lo que ya está completo en la despensa sale de la lista, pero se reporta.
    const items = compra.filter((it) => it.comprar > 0 || it.base === 'al gusto');
    const cubiertos = compra.filter((it) => it.comprar <= 0 && it.base !== 'al gusto');
    items.sort((a, b) => (categoria(a.categoria).orden - categoria(b.categoria).orden) || a.nombre.localeCompare(b.nombre, 'es'));
    const grupos = CATEGORIAS.map((c) => Object.assign({}, c, { items: items.filter((x) => x.categoria === c.id) })).filter((g) => g.items.length);
    sobras.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return {
      items: items, grupos: grupos, cubiertos: cubiertos, sobras: sobras, comidas: comidas, sinReceta: sinReceta,
      total: sum(items, (x) => x.precio || 0),
      conPrecio: items.filter((x) => x.precio > 0).length,
      sinPrecio: items.filter((x) => !x.precio && x.base !== 'al gusto').length,
    };
  }

  /** Resumen de lo planeado en un rango: comidas cubiertas y reparto de proteínas. */
  function resumenMenu(opts) {
    const o = opts || {};
    const recetasById = {};
    (o.recetas || []).forEach((r) => { recetasById[r.id] = r; });
    const filas = inRange(o.menu || [], o.desde, o.hasta);
    const dias = diffDays(o.desde, o.hasta) + 1;
    const porProt = {};
    const porReceta = {};
    let tiempo = 0;
    filas.forEach((m) => {
      const r = recetasById[m.recetaId];
      if (!r) return;
      porReceta[r.id] = (porReceta[r.id] || 0) + 1;
      if (r.tipo === 'Principal') {
        const p = r.proteina || 'Otro';
        porProt[p] = (porProt[p] || 0) + 1;
      }
      if (m.comida !== 'Cena' || !/mismo/i.test(m.notas || '')) tiempo += Number(r.tiempoMin) || 0;
    });
    const totalProt = sum(Object.keys(porProt), (k) => porProt[k]);
    return {
      dias: dias, comidas: filas.length, posibles: dias * COMIDAS.length,
      cobertura: dias ? filas.length / (dias * COMIDAS.length) : 0,
      proteinas: Object.keys(porProt).map((k) => ({ id: k, n: porProt[k], pct: totalProt ? porProt[k] / totalProt : 0 })).sort((a, b) => b.n - a.n),
      distintas: Object.keys(porReceta).length,
      tiempoCocina: tiempo,
    };
  }

  const MenuCalc = {
    ymd, parse, today, addDays, addMonths, diffDays, startOfWeek, monthKey, daysInMonth, mesRange, semana, sum, normTxt, inRange,
    DIAS, COMIDAS, TIPOS, PROTEINAS, CATEGORIAS, UNIDADES, categoria, unidad, aBase, fmtCant,
    ingsPorReceta, pasosDe, tagsDe, factorPorciones, escalar,
    diaDeMenu, ultimoUso, vecesUsada, generarMenu, listaMercado, resumenMenu,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MenuCalc;
  else root.MenuCalc = MenuCalc;
})(typeof window !== 'undefined' ? window : globalThis);
