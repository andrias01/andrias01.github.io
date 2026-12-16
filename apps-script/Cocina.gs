/**
 * Recetario semanal (hojas del recetario dentro de la MISMA hoja de cálculo de finanzas).
 *
 * Este archivo es independiente: Code.gs lo detecta solo (registrarCocina_) y, si no existe,
 * la app de finanzas sigue funcionando igual.
 *
 * Hojas que crea:
 *   Recetas       una fila por receta, con el paso a paso completo en la columna "pasos"
 *   RecetaIng     ingredientes de cada receta (para las porciones base de esa receta)
 *   Menu          qué se come cada día: una fila por fecha + comida (Desayuno/Almuerzo/Cena)
 *   Despensa      lo que ya hay en casa (se descuenta de la lista de mercado)
 *   Mercado       la lista de compras guardada de cada mes, con precios y lo ya comprado
 *   CocinaConfig  preferencias (personas en casa, etc.)
 *
 * Quién puede entrar: el dueño (OWNER_EMAIL) y los correos de la propiedad COCINA_EMAILS
 * (separados por coma). Esos correos NO tienen acceso a finanzas.
 */

const COCINA_ENTITIES = {
  recetas: { sheet: 'Recetas', headers: ['id', 'nombre', 'tipo', 'proteina', 'porciones', 'tiempoMin', 'dificultad', 'icono', 'tags', 'pasos', 'tips', 'activa', 'creado'] },
  recetaIng: { sheet: 'RecetaIng', headers: ['id', 'recetaId', 'nombre', 'cantidad', 'unidad', 'categoria', 'nota', 'orden'] },
  menu: { sheet: 'Menu', headers: ['id', 'fecha', 'comida', 'recetaId', 'porciones', 'notas', 'creado'] },
  despensa: { sheet: 'Despensa', headers: ['id', 'nombre', 'cantidad', 'unidad', 'categoria', 'actualizado'] },
  mercado: { sheet: 'Mercado', headers: ['id', 'periodo', 'nombre', 'cantidad', 'unidad', 'categoria', 'precio', 'comprado', 'nota', 'creado'] },
};
const COCINA_NUMERIC = ['porciones', 'tiempoMin', 'cantidad', 'precio', 'orden'];
const COCINA_BOOLEAN = ['comprado'];
const COCINA_DATES = ['actualizado'];
const COCINA_LONGTEXT = ['pasos', 'tips'];
const COCINA_CONFIG_SHEET = 'CocinaConfig';
const COCINA_DEFAULT_CONFIG = { personas: 4, cenaIgualAlmuerzo: true, moneda: 'COP' };

const COCINA_TIPOS = ['Desayuno', 'Principal', 'Acompañamiento', 'Postre', 'Bebida'];
const COCINA_COMIDAS = ['Desayuno', 'Almuerzo', 'Cena'];
const MAX_ING = 80;       // ingredientes por receta
const MAX_MERCADO = 500;  // items en la lista de un mes
const MAX_SEED = 40;      // recetas por llamada al cargar el recetario base

const COCINA_ACTIONS = ['cocinaBootstrap', 'cocinaSave', 'cocinaDelete', 'cocinaIngs', 'cocinaPlan', 'cocinaLista', 'cocinaSeed', 'cocinaConfig', 'cocinaEmail'];

function cocinaDispatch_(action, p, user) {
  switch (action) {
    case 'cocinaBootstrap': return cocinaBootstrap_(user);
    case 'cocinaSave': return upsert_(cocinaEnt_(p.entity), p.record || {});
    case 'cocinaDelete': return cocinaBorrar_(cocinaEnt_(p.entity), p.id);
    case 'cocinaIngs': return cocinaGuardarIngs_(p.recetaId, p.ingredientes || []);
    case 'cocinaPlan': return cocinaPlan_(p.dias || []);
    case 'cocinaLista': return cocinaLista_(p.periodo, p.items || []);
    case 'cocinaSeed': return cocinaSeed_(p.recetas || []);
    case 'cocinaConfig': return saveCocinaConfig_(p.config || {});
    case 'cocinaEmail': return cocinaEmail_(user, p.asunto, p.texto);
    default: throw new Error('unknown_action');
  }
}

function cocinaEnt_(name) {
  if (!COCINA_ENTITIES[name]) throw new Error('entidad inválida');
  return name;
}

function cocinaBootstrap_(user) {
  return {
    user: user,
    recetas: readAll_('recetas'),
    recetaIng: readAll_('recetaIng'),
    menu: readAll_('menu'),
    despensa: readAll_('despensa'),
    mercado: readAll_('mercado'),
    config: readCocinaConfig_(),
    tipos: COCINA_TIPOS,
    comidas: COCINA_COMIDAS,
  };
}

/** Reglas propias de las hojas del recetario (lo llama normalize_ en Sanitize.gs). */
function validarCocina_(ent, rec, out) {
  if (ent === 'recetas') {
    if ('nombre' in out && !String(out.nombre).trim()) throw new Error('la receta necesita un nombre');
    if ('tipo' in out && COCINA_TIPOS.indexOf(out.tipo) < 0) throw new Error('tipo de receta inválido');
    if ('porciones' in out && !(out.porciones > 0)) out.porciones = 4;
  }
  if (ent === 'menu') {
    if (!out.fecha) throw new Error('fecha requerida');
    if (COCINA_COMIDAS.indexOf(out.comida) < 0) throw new Error('comida inválida');
    if (!(out.porciones > 0)) out.porciones = 4;
  }
  if (ent === 'recetaIng') {
    if (!String(rec.recetaId || '').trim()) throw new Error('falta la receta del ingrediente');
    if ('nombre' in out && !String(out.nombre).trim()) throw new Error('el ingrediente necesita un nombre');
  }
  if ((ent === 'despensa' || ent === 'mercado') && 'nombre' in out && !String(out.nombre).trim()) throw new Error('nombre requerido');
}

/** Borra las filas de una hoja cuyo valor en "col" coincide. Devuelve cuántas borró. */
function cocinaBorrarPor_(ent, col, valor) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(COCINA_ENTITIES[ent].sheet);
  if (!sh || sh.getLastRow() < 2) return 0;
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const c = headers.indexOf(col) + 1;
  if (c < 1) return 0;
  const vals = sh.getRange(2, c, sh.getLastRow() - 1, 1).getValues();
  let n = 0;
  for (let i = vals.length - 1; i >= 0; i--) if (String(vals[i][0]) === String(valor)) { sh.deleteRow(i + 2); n++; }
  return n;
}

/** Al borrar una receta se van con ella sus ingredientes y los días del menú que la usaban. */
function cocinaBorrar_(ent, id) {
  const res = remove_(ent, id);
  if (ent === 'recetas') {
    res.ingredientes = cocinaBorrarPor_('recetaIng', 'recetaId', id);
    res.menu = cocinaBorrarPor_('menu', 'recetaId', id);
  }
  return res;
}

/** Añade varias filas de una vez (mucho más rápido que appendRow en bucle). */
function cocinaInsertar_(ent, registros) {
  if (!registros.length) return [];
  const sh = ensureSheet_(COCINA_ENTITIES[ent].sheet, COCINA_ENTITIES[ent].headers);
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const filas = registros.map((r) => headers.map((h) => (h in r ? r[h] : '')));
  sh.getRange(sh.getLastRow() + 1, 1, filas.length, headers.length).setValues(filas);
  return registros;
}

/** Reemplaza de una sola vez todos los ingredientes de una receta. */
function cocinaGuardarIngs_(recetaId, ingredientes) {
  if (!recetaId) throw new Error('falta la receta');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    cocinaBorrarPor_('recetaIng', 'recetaId', recetaId);
    const limpios = (ingredientes || []).filter((x) => String((x && x.nombre) || '').trim() !== '').slice(0, MAX_ING);
    const regs = limpios.map((x, i) => {
      const rec = normalize_('recetaIng', {
        recetaId: recetaId,
        nombre: x.nombre,
        cantidad: Number(x.cantidad) || 0,
        unidad: x.unidad || '',
        categoria: x.categoria || '',
        nota: x.nota || '',
        orden: i + 1,
      });
      rec.id = Utilities.getUuid();
      return rec;
    });
    cocinaInsertar_('recetaIng', regs);
    return { recetaId: recetaId, ingredientes: regs };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Guarda el menú de uno o varios días. Cada día reemplaza por completo lo que tuviera.
 * dias = [{ fecha, asignaciones: [{ comida, recetaId, porciones, notas }] }]
 */
function cocinaPlan_(dias) {
  if (!dias.length) return { dias: 0, filas: [] };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureSheet_(COCINA_ENTITIES.menu.sheet, COCINA_ENTITIES.menu.headers);
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const colF = headers.indexOf('fecha') + 1;
    const fechas = {};
    dias.forEach((d) => { fechas[fmtDate_(d.fecha)] = 1; });
    // Borra de una pasada los días que se van a reescribir.
    if (sh.getLastRow() > 1 && colF > 0) {
      const vals = sh.getRange(2, colF, sh.getLastRow() - 1, 1).getValues();
      for (let i = vals.length - 1; i >= 0; i--) if (fechas[fmtDate_(vals[i][0])]) sh.deleteRow(i + 2);
    }
    const regs = [];
    dias.forEach((d) => {
      (d.asignaciones || []).forEach((a) => {
        if (!a || !a.recetaId) return;
        const rec = normalize_('menu', {
          fecha: fmtDate_(d.fecha),
          comida: a.comida,
          recetaId: a.recetaId,
          porciones: Number(a.porciones) || 4,
          notas: a.notas || '',
        });
        rec.id = Utilities.getUuid();
        rec.creado = new Date();
        regs.push(rec);
      });
    });
    cocinaInsertar_('menu', regs);
    return { dias: Object.keys(fechas).length, filas: regs };
  } finally {
    lock.releaseLock();
  }
}

/** Reemplaza la lista de mercado de un periodo (YYYY-MM) completa. */
function cocinaLista_(periodo, items) {
  const per = String(periodo || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(per)) throw new Error('periodo inválido (usa YYYY-MM)');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    cocinaBorrarPor_('mercado', 'periodo', per);
    const limpios = (items || []).filter((x) => String((x && x.nombre) || '').trim() !== '').slice(0, MAX_MERCADO);
    const regs = limpios.map((x) => {
      const rec = normalize_('mercado', {
        periodo: per,
        nombre: x.nombre,
        cantidad: Number(x.cantidad) || 0,
        unidad: x.unidad || '',
        categoria: x.categoria || '',
        precio: Number(x.precio) || 0,
        comprado: x.comprado === true,
        nota: x.nota || '',
      });
      rec.id = x.id ? String(x.id) : Utilities.getUuid();
      rec.creado = new Date();
      return rec;
    });
    cocinaInsertar_('mercado', regs);
    return { periodo: per, items: regs };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Carga recetas del recetario base. Omite las que ya existan con el mismo nombre,
 * así se puede volver a ejecutar sin duplicar nada.
 * recetas = [{ receta: {...}, ingredientes: [...] }]
 */
function cocinaSeed_(recetas) {
  const lote = (recetas || []).slice(0, MAX_SEED);
  if (!lote.length) return { creadas: 0, omitidas: 0, nombres: [] };
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const existentes = {};
    readAll_('recetas').forEach((r) => { existentes[cocinaNorm_(r.nombre)] = r.id; });
    const nuevas = [], ings = [], nombres = [];
    let omitidas = 0;
    lote.forEach((x) => {
      const r = x && x.receta;
      if (!r || !String(r.nombre || '').trim()) return;
      if (existentes[cocinaNorm_(r.nombre)]) { omitidas++; return; }
      const rec = normalize_('recetas', {
        nombre: r.nombre, tipo: r.tipo || 'Principal', proteina: r.proteina || '',
        porciones: Number(r.porciones) || 4, tiempoMin: Number(r.tiempoMin) || 0,
        dificultad: r.dificultad || 'Fácil', icono: r.icono || '🍽️', tags: r.tags || '',
        pasos: r.pasos || '', tips: r.tips || '', activa: true,
      });
      rec.id = Utilities.getUuid();
      rec.creado = new Date();
      existentes[cocinaNorm_(r.nombre)] = rec.id;
      nuevas.push(rec);
      nombres.push(rec.nombre);
      (x.ingredientes || []).slice(0, MAX_ING).forEach((ing, i) => {
        if (!String((ing && ing.nombre) || '').trim()) return;
        const ir = normalize_('recetaIng', {
          recetaId: rec.id, nombre: ing.nombre, cantidad: Number(ing.cantidad) || 0,
          unidad: ing.unidad || '', categoria: ing.categoria || 'Otros', nota: ing.nota || '', orden: i + 1,
        });
        ir.id = Utilities.getUuid();
        ings.push(ir);
      });
    });
    cocinaInsertar_('recetas', nuevas);
    cocinaInsertar_('recetaIng', ings);
    return { creadas: nuevas.length, omitidas: omitidas, nombres: nombres };
  } finally {
    lock.releaseLock();
  }
}

function cocinaNorm_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// ================= Preferencias =================

function readCocinaConfig_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(COCINA_CONFIG_SHEET);
  const cfg = Object.assign({}, COCINA_DEFAULT_CONFIG);
  if (sh && sh.getLastRow() > 1) sh.getDataRange().getValues().slice(1).forEach((r) => { if (r[0] !== '') cfg[String(r[0])] = r[1]; });
  cfg.personas = Math.max(1, Math.min(20, Number(cfg.personas) || 4));
  cfg.cenaIgualAlmuerzo = cfg.cenaIgualAlmuerzo === true || cfg.cenaIgualAlmuerzo === 'TRUE' || cfg.cenaIgualAlmuerzo === 'true';
  return cfg;
}

function saveCocinaConfig_(newCfg) {
  const merged = readCocinaConfig_();
  Object.keys(COCINA_DEFAULT_CONFIG).forEach((k) => {
    if (!(k in newCfg)) return;
    const t = typeof COCINA_DEFAULT_CONFIG[k];
    merged[k] = t === 'number' ? Number(newCfg[k]) || COCINA_DEFAULT_CONFIG[k]
      : t === 'boolean' ? newCfg[k] === true || newCfg[k] === 'true'
        : clean_(newCfg[k]);
  });
  merged.personas = Math.max(1, Math.min(20, Number(merged.personas) || 4));
  const sh = ensureSheet_(COCINA_CONFIG_SHEET, ['clave', 'valor']);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  const rows = Object.keys(COCINA_DEFAULT_CONFIG).map((k) => [k, merged[k]]);
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  return merged;
}

// ================= Correo =================

/** Manda el menú o la lista de mercado al correo del usuario que está usando la app. */
function cocinaEmail_(user, asunto, texto) {
  const to = String((user && user.email) || '').trim();
  if (!to) throw new Error('no sé a qué correo enviarlo');
  const t = String(texto || '').slice(0, 20000);
  if (!t.trim()) throw new Error('no hay nada que enviar');
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">' +
    t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div>';
  MailApp.sendEmail({ to: to, subject: String(asunto || 'Recetario').slice(0, 150), htmlBody: html });
  return { enviado: true, to: to };
}
