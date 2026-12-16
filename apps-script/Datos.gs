/**
 * Datos.gs — Acceso a la hoja de cálculo. El único archivo que habla con SpreadsheetApp.
 *
 * Reglas de la casa:
 *  - Toda escritura toma LockService: las hojas no son transaccionales.
 *  - Se lee y se escribe por bloques (getValues/setValues), nunca celda por celda
 *    dentro de un bucle.
 *  - Todo lo que entra pasa antes por normalize_() (Sanitize.gs). Sin excepciones.
 *
 * Depende de Modelo.gs, Sanitize.gs y Schema.gs.
 */

const LOCK_MS = 15000;

function sheetOf_(ent) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES[ent].sheet);
  if (!sh) throw new Error('Ejecuta setup() primero');
  return sh;
}

/** Nombres de las columnas tal como están HOY en la hoja (no las del esquema). */
function headersDe_(sh) {
  return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
}

function fmtDate_(d) {
  if (d instanceof Date) return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(d || '').slice(0, 10);
}

/** Lee una hoja entera y la convierte a objetos con los tipos del modelo. */
function readAll_(ent) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES[ent].sheet);
  if (!sh || sh.getLastRow() < 1) return []; // hoja todavía sin crear
  const values = sh.getDataRange().getValues();
  const headers = values.shift().map(String);
  return values.filter((r) => r[0] !== '').map((r) => {
    const o = {};
    headers.forEach((h, i) => {
      let v = r[i];
      if (DATES.indexOf(h) >= 0) v = fmtDate_(v);
      else if (NUMERIC.indexOf(h) >= 0) v = v === '' ? 0 : Number(v);
      else if (BOOLEAN.indexOf(h) >= 0) v = v === true || v === 'TRUE' || v === 'true';
      else if (v instanceof Date) v = v.toISOString();
      else v = String(v);
      o[h] = v;
    });
    o.id = String(o.id);
    return o;
  });
}

/** Crea o actualiza una fila por id. Devuelve { id }. */
function upsert_(ent, rec) {
  const lock = LockService.getScriptLock();
  lock.waitLock(LOCK_MS);
  try {
    const sh = ensureSheet_(ENTITIES[ent].sheet, ENTITIES[ent].headers); // agrega columnas nuevas si faltan
    const headers = headersDe_(sh);
    const data = normalize_(ent, rec);
    let id = rec && rec.id ? String(rec.id) : '';
    let rowIdx = -1;
    if (id && sh.getLastRow() > 1) {
      const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { rowIdx = i + 2; break; }
    }
    if (!id) id = Utilities.getUuid();
    data.id = id;
    if (rowIdx === -1) {
      if (headers.indexOf('creado') >= 0) data.creado = new Date();
      sh.appendRow(headers.map((h) => (h in data ? data[h] : '')));
    } else {
      const row = sh.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
      headers.forEach((h, i) => { if (h in data && h !== 'creado') row[i] = data[h]; });
      sh.getRange(rowIdx, 1, 1, headers.length).setValues([row]);
    }
    return { id: id };
  } finally {
    lock.releaseLock();
  }
}

/** Borra una fila por id. Un movimiento se lleva su desglose. */
function remove_(ent, id) {
  if (!id) throw new Error('id requerido');
  const lock = LockService.getScriptLock();
  lock.waitLock(LOCK_MS);
  try {
    const sh = sheetOf_(ent);
    if (sh.getLastRow() < 2) throw new Error('no encontrado');
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) {
      sh.deleteRow(i + 2);
      if (ent === 'movimientos') borrarItemsDe_(id); // el desglose se va con su movimiento
      // El borrado en cascada del recetario lo hace cocinaBorrar_ (Cocina.gs), que llama
      // a esta función. No lo invoques desde aquí: sería recursión infinita.
      return { deleted: id };
    }
    throw new Error('no encontrado');
  } finally {
    lock.releaseLock();
  }
}

// ================= Desglose de facturas (MovItems) =================

/** Borra las filas de MovItems que pertenecen a un movimiento. Devuelve cuántas borró. */
function borrarItemsDe_(movId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES.items.sheet);
  if (!sh || sh.getLastRow() < 2) return 0;
  const col = headersDe_(sh).indexOf('movId') + 1;
  if (col < 1) return 0;
  const vals = sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues();
  let n = 0;
  for (let i = vals.length - 1; i >= 0; i--) if (String(vals[i][0]) === String(movId)) { sh.deleteRow(i + 2); n++; }
  return n;
}

/** Reemplaza todo el desglose de un movimiento en una sola llamada. */
function saveItems_(movId, base, items) {
  if (!movId) throw new Error('movId requerido');
  const lock = LockService.getScriptLock();
  lock.waitLock(LOCK_MS);
  try {
    const sh = ensureSheet_(ENTITIES.items.sheet, ENTITIES.items.headers);
    const headers = headersDe_(sh);
    borrarItemsDe_(movId);
    const b = base || {};
    const limpios = (items || [])
      .filter((it) => String((it && it.descripcion) || '').trim() !== '')
      .slice(0, MAX_ITEMS);
    const guardados = limpios.map((it) => {
      const rec = normalize_('items', {
        movId: movId,
        fecha: b.fecha || '',
        tipo: b.tipo || '',
        centro: b.centro || '',
        cuenta: b.cuenta || '',
        descripcion: it.descripcion,
        cantidad: Number(it.cantidad) > 0 ? Number(it.cantidad) : 1,
        valor: Number(it.valor) || 0,
        origen: it.origen || b.origen || '',
      });
      rec.id = Utilities.getUuid();
      return rec;
    });
    if (guardados.length) {
      const filas = guardados.map((r) => headers.map((h) => (h in r ? r[h] : '')));
      sh.getRange(sh.getLastRow() + 1, 1, filas.length, headers.length).setValues(filas);
    }
    return { movId: movId, items: guardados };
  } finally {
    lock.releaseLock();
  }
}

// ================= Configuración (hoja clave/valor) =================

function readConfig_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG_SHEET);
  const cfg = Object.assign({}, DEFAULT_CONFIG);
  if (sh && sh.getLastRow() > 1) {
    sh.getDataRange().getValues().slice(1).forEach((r) => { if (r[0] !== '') cfg[String(r[0])] = r[1]; });
  }
  // La hoja devuelve cada celda como Number, Boolean, Date o String según lo que Sheets
  // crea que es, así que se coacciona por el tipo declarado en DEFAULT_CONFIG. Así un
  // umbral nuevo solo se agrega en Modelo.gs, no aquí.
  // Un número vacío, de texto o 0 vuelve a su valor por defecto; el texto se fuerza a
  // String porque un Date en la respuesta del web app revienta la serialización.
  Object.keys(DEFAULT_CONFIG).forEach((k) => {
    const t = typeof DEFAULT_CONFIG[k];
    if (t === 'number') cfg[k] = Number(cfg[k]) || DEFAULT_CONFIG[k];
    else if (t === 'boolean') cfg[k] = cfg[k] === true || cfg[k] === 'TRUE' || cfg[k] === 'true';
    else cfg[k] = String(cfg[k] == null ? '' : cfg[k]);
  });
  return cfg;
}

function saveConfig_(newCfg) {
  const merged = normalizeConfig_(readConfig_(), newCfg || {});
  const sh = ensureSheet_(CONFIG_SHEET, ['clave', 'valor']);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  const rows = Object.keys(DEFAULT_CONFIG).map((k) => [k, merged[k]]);
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  return merged;
}
