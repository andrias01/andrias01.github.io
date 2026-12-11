/**
 * Backend de Finanzas Personales v2 + Recetario (Google Apps Script + Google Sheets)
 *
 * Archivos del proyecto de Apps Script:
 *   Code.gs     -> este archivo
 *   FinCalc.gs  -> copia exacta de js/fin-calc.js (los mismos cálculos de la web, para los recordatorios)
 *   Cocina.gs   -> hojas y acciones del recetario semanal (opcional: si no está, finanzas funciona igual)
 *
 * Propiedades del script (Configuración del proyecto > Propiedades del script):
 *   OWNER_EMAIL        tu correo de Google (el único que entra a Finanzas)
 *   COCINA_EMAILS      otros correos que pueden entrar al Recetario, separados por coma (opcional)
 *   CLIENT_ID          ID de cliente OAuth web (…apps.googleusercontent.com)
 *   AI_PROVIDER        'openai' (por defecto), 'gemini' o 'claude' (para leer facturas con foto)
 *   OPENAI_API_KEY     si usas OpenAI
 *   GEMINI_API_KEY     si usas Gemini
 *   ANTHROPIC_API_KEY  si usas Claude
 *   OPENAI_MODEL       opcional, por defecto 'gpt-4o-mini'
 *   GEMINI_MODEL       opcional, por defecto 'gemini-flash-latest'
 *   CLAUDE_MODEL       opcional, por defecto 'claude-haiku-5-5'
 *
 * Hojas de finanzas: Movimientos, CentrosCosto, Cuentas, MetasAhorro, MovItems (desglose de facturas) y Config.
 * Hojas del recetario (las crea Cocina.gs): Recetas, RecetaIng, Menu, Despensa, Mercado y CocinaConfig.
 * Vuelve a ejecutar setup() después de actualizar este archivo: crea las hojas y columnas nuevas.
 */

const ENTITIES = {
  movimientos: { sheet: 'Movimientos', headers: ['id', 'fecha', 'tipo', 'centro', 'cuenta', 'monto', 'cuotas', 'descripcion', 'notas', 'metaId', 'cuentaDestino', 'canal', 'refId', 'montoDivisa', 'tasa', 'creado'] },
  centros: { sheet: 'CentrosCosto', headers: ['id', 'nombre', 'icono', 'color', 'topeMensual', 'esAhorro', 'activo', 'orden'] },
  cuentas: { sheet: 'Cuentas', headers: ['id', 'nombre', 'tipo', 'cupo', 'diaCorte', 'diaPago', 'tasaEA', 'cuotaManejo', 'color', 'activa', 'saldoInicial', 'comCajero', 'comCorresponsal', 'comTransferencia', 'comConsignacion', 'retirosGratisMes', 'moneda', 'tasaCambio', 'tasaFecha', 'tasaFuente'] },
  metas: { sheet: 'MetasAhorro', headers: ['id', 'nombre', 'monto', 'frecuenciaDias', 'proximaFecha', 'objetivo', 'centro', 'cuenta', 'activa'] },
  items: { sheet: 'MovItems', headers: ['id', 'movId', 'fecha', 'tipo', 'centro', 'cuenta', 'descripcion', 'cantidad', 'valor', 'origen'] },
};
const NUMERIC = ['monto', 'cuotas', 'topeMensual', 'orden', 'cupo', 'diaCorte', 'diaPago', 'tasaEA', 'cuotaManejo', 'frecuenciaDias', 'objetivo', 'saldoInicial', 'comCajero', 'comCorresponsal', 'comTransferencia', 'comConsignacion', 'retirosGratisMes', 'montoDivisa', 'tasa', 'tasaCambio', 'cantidad', 'valor'];
const BOOLEAN = ['esAhorro', 'activo', 'activa'];
const DATES = ['fecha', 'proximaFecha', 'tasaFecha'];
const LONGTEXT = []; // columnas que admiten textos largos (Cocina.gs agrega "pasos" y "tips")
const MAX_ITEMS = 200; // maximo de items de desglose por movimiento
// Súbela cada vez que cambien ENTITIES: la siguiente petición crea hojas y columnas que falten.
const SCHEMA_VERSION = '4';
const CONFIG_SHEET = 'Config';
const DEFAULT_CONFIG = { moneda: 'COP', locale: 'es-CO', limiteUso: 30, diasAviso: 3, emailAlertas: true };

const DEFAULT_CENTROS = [
  ['Casa', '🏠', '#338ced'], ['Familia', '👨‍👩‍👧', '#e24d8b'], ['Universidad', '🎓', '#9887ef'],
  ['Trabajo', '💼', '#00a888'], ['Paseo', '🏖️', '#d28e05'], ['Comida', '🍽️', '#e76624'],
  ['Moto', '🏍️', '#eb6263'], ['Antojos', '🍦', '#e24d8b'], ['Salud', '🩺', '#00a888'],
  ['Ahorro', '🐷', '#0aac23', true], ['Otros', '📦', '#9c9c9c'],
];

// ================= Instalación =================

/**
 * Suma al esquema las entidades del recetario (Cocina.gs). Se llama en cada petición:
 * así no importa en qué orden Apps Script evalúe los archivos del proyecto.
 * Si Cocina.gs no existe, finanzas sigue funcionando igual.
 */
function registrarCocina_() {
  if (typeof COCINA_ENTITIES === 'undefined' || ENTITIES.recetas) return;
  Object.keys(COCINA_ENTITIES).forEach((k) => { ENTITIES[k] = COCINA_ENTITIES[k]; });
  const push = (arr, xs) => xs.forEach((x) => { if (arr.indexOf(x) < 0) arr.push(x); });
  push(NUMERIC, COCINA_NUMERIC);
  push(BOOLEAN, COCINA_BOOLEAN);
  push(DATES, COCINA_DATES);
  push(LONGTEXT, COCINA_LONGTEXT);
}

/** Ejecuta UNA vez desde el editor. Crea/actualiza hojas, datos iniciales y el recordatorio diario. */
function setup() {
  registrarCocina_();
  migrarHojas_();
  const cfg = ensureSheet_(CONFIG_SHEET, ['clave', 'valor']);
  if (cfg.getLastRow() < 2) cfg.getRange(2, 1, Object.keys(DEFAULT_CONFIG).length, 2).setValues(Object.entries(DEFAULT_CONFIG));

  if (readAll_('centros').length === 0) {
    DEFAULT_CENTROS.forEach((c, i) => upsert_('centros', { nombre: c[0], icono: c[1], color: c[2], esAhorro: !!c[3], activo: true, orden: i + 1, topeMensual: 0 }));
  }
  if (!readAll_('centros').some((c) => c.nombre === 'Comisiones bancarias')) {
    upsert_('centros', { nombre: 'Comisiones bancarias', icono: '🏦', color: '#9c9c9c', esAhorro: false, activo: true, orden: 99, topeMensual: 0 });
  }
  if (readAll_('cuentas').length === 0) {
    upsert_('cuentas', { nombre: 'Efectivo', tipo: 'Efectivo', activa: true, color: '#9c9c9c' });
  }
  // Migración desde la versión 1 (hoja "Categorias").
  const old = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Categorias');
  if (old) old.setName('Categorias_v1_respaldo');

  installTriggers();
  const p = PropertiesService.getScriptProperties();
  ['OWNER_EMAIL', 'CLIENT_ID'].forEach((k) => { if (!p.getProperty(k)) Logger.log('⚠️ Falta la propiedad ' + k); });
  Logger.log('✅ Listo.');
}

/** Crea el recordatorio diario (7 a.m.). */
function installTriggers() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'dailyAlerts').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyAlerts').timeBased().everyDays(1).atHour(7).create();
}

/**
 * Crea las hojas y columnas que falten. Se ejecuta sola en la primera petición
 * después de actualizar el código, así no hay que volver a correr setup() a mano.
 */
function migrarHojas_() {
  registrarCocina_();
  Object.keys(ENTITIES).forEach((k) => ensureSheet_(ENTITIES[k].sheet, ENTITIES[k].headers));
  ensureSheet_(CONFIG_SHEET, ['clave', 'valor']);
  if (typeof COCINA_CONFIG_SHEET !== 'undefined') ensureSheet_(COCINA_CONFIG_SHEET, ['clave', 'valor']);
  PropertiesService.getScriptProperties().setProperty('SCHEMA_VERSION', SCHEMA_VERSION);
}

/** Migra una sola vez por versión del esquema; después solo cuesta leer una propiedad. */
function migrarSiHaceFalta_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SCHEMA_VERSION') === SCHEMA_VERSION) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return; // otra petición ya está migrando
  try {
    if (props.getProperty('SCHEMA_VERSION') !== SCHEMA_VERSION) migrarHojas_();
  } finally {
    lock.releaseLock();
  }
}

function ensureSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); return sh; }
  const current = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
  headers.filter((h) => current.indexOf(h) === -1).forEach((h) => { sh.getRange(1, sh.getLastColumn() + 1).setValue(h); });
  return sh;
}

// ================= HTTP =================

function doGet() { return json_({ ok: true, service: 'finanzas-v2' }); }

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    registrarCocina_();
    const user = verifyToken_(body.token);
    if (!user) return json_({ ok: false, error: 'unauthorized' });
    migrarSiHaceFalta_();
    const p = body.payload || {};
    // Recetario: lo pueden usar el dueño y los correos de COCINA_EMAILS.
    if (typeof COCINA_ACTIONS !== 'undefined' && COCINA_ACTIONS.indexOf(body.action) >= 0) {
      return json_({ ok: true, data: cocinaDispatch_(body.action, p, user) });
    }
    // Finanzas: solo el dueño.
    if (!user.owner) return json_({ ok: false, error: 'unauthorized' });
    switch (body.action) {
      case 'bootstrap': return json_({ ok: true, data: bootstrap_(user) });
      case 'save': return json_({ ok: true, data: upsert_(entity_(p.entity), p.record || {}) });
      case 'delete': return json_({ ok: true, data: remove_(entity_(p.entity), p.id) });
      case 'saveConfig': return json_({ ok: true, data: saveConfig_(p.config || {}) });
      case 'saveItems': return json_({ ok: true, data: saveItems_(p.movId, p.base || {}, p.items || []) });
      case 'scanReceipt': return json_({ ok: true, data: scanReceipt_(p.image, p.mime) });
      case 'fxRate': return json_({ ok: true, data: fxRate_(p.moneda) });
      case 'testAlerts': return json_({ ok: true, data: dailyAlerts(true) });
      default: return json_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function entity_(name) { if (!ENTITIES[name]) throw new Error('entidad inválida'); return name; }

function bootstrap_(user) {
  const p = PropertiesService.getScriptProperties();
  const prov = (p.getProperty('AI_PROVIDER') || AI_DEFAULT_PROVIDER).toLowerCase();
  const key = AI_KEY_PROP[prov] ? p.getProperty(AI_KEY_PROP[prov]) : null;
  return {
    user: user,
    movimientos: readAll_('movimientos'),
    centros: readAll_('centros'),
    cuentas: readAll_('cuentas'),
    metas: readAll_('metas'),
    items: readAll_('items'),
    config: readConfig_(),
    ia: { configurada: !!(prov && key), proveedor: prov || null },
  };
}

// ================= Autenticación =================

/** Correos autorizados: el dueño (todo) y los de COCINA_EMAILS (solo el recetario). */
function autorizados_() {
  const props = PropertiesService.getScriptProperties();
  const owner = (props.getProperty('OWNER_EMAIL') || '').toLowerCase().trim();
  const extra = String(props.getProperty('COCINA_EMAILS') || '').toLowerCase().split(/[,;\s]+/)
    .map((x) => x.trim()).filter((x) => x && x !== owner);
  return { owner: owner, todos: owner ? [owner].concat(extra) : [] };
}

function verifyToken_(token) {
  if (!token || typeof token !== 'string') return null;
  const props = PropertiesService.getScriptProperties();
  const { owner, todos } = autorizados_();
  const clientId = (props.getProperty('CLIENT_ID') || '').trim();
  if (!owner || !clientId) throw new Error('server_not_configured');

  const cache = CacheService.getScriptCache();
  // La lista de autorizados entra en la clave: si cambia, la caché anterior deja de servir.
  const key = 'tok_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token + '|' + todos.join(','))).slice(0, 40);
  const cached = cache.get(key);
  if (cached) return JSON.parse(cached);

  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  const info = JSON.parse(res.getContentText());
  const email = String(info.email || '').toLowerCase();
  const ok = (info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com') &&
    info.aud === clientId &&
    todos.indexOf(email) >= 0 &&
    (info.email_verified === true || info.email_verified === 'true') &&
    Number(info.exp) * 1000 > Date.now();
  if (!ok) return null;

  const user = { email: info.email, name: info.name || '', picture: info.picture || '', owner: email === owner };
  const ttl = Math.max(0, Math.min(600, Number(info.exp) - Math.floor(Date.now() / 1000) - 30));
  if (ttl > 0) cache.put(key, JSON.stringify(user), ttl);
  return user;
}

// ================= Datos =================

function sheetOf_(ent) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES[ent].sheet);
  if (!sh) throw new Error('Ejecuta setup() primero');
  return sh;
}

function fmtDate_(d) {
  if (d instanceof Date) return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(d || '').slice(0, 10);
}

function readAll_(ent) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES[ent].sheet);
  if (!sh || sh.getLastRow() < 1) return []; // hoja nueva todavía sin crear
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

function clean_(v, max) { return String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, max || 300); }

function normalize_(ent, rec) {
  const out = {};
  ENTITIES[ent].headers.forEach((h) => {
    if (!(h in rec)) return;
    let v = rec[h];
    if (NUMERIC.indexOf(h) >= 0) { v = Number(v); if (!isFinite(v)) v = 0; }
    else if (BOOLEAN.indexOf(h) >= 0) v = v === true || v === 'true' || v === 'TRUE';
    else if (DATES.indexOf(h) >= 0) { v = String(v || ''); if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('fecha inválida'); }
    else v = clean_(v, LONGTEXT.indexOf(h) >= 0 ? 12000 : 300);
    out[h] = v;
  });
  if (ent === 'movimientos') {
    if (['Ingreso', 'Gasto', 'Transferencia'].indexOf(rec.tipo) < 0) throw new Error('tipo inválido');
    if (rec.tipo === 'Transferencia' && (!rec.cuenta || !rec.cuentaDestino || rec.cuenta === rec.cuentaDestino)) throw new Error('elige cuentas de origen y destino distintas');
    if (!(Number(rec.monto) > 0)) throw new Error('monto inválido');
    if (!out.fecha) throw new Error('fecha requerida');
    if (!out.cuotas) out.cuotas = 1;
  }
  if ((ent === 'centros' || ent === 'cuentas' || ent === 'metas') && !String(rec.nombre || '').trim()) throw new Error('nombre requerido');
  if (typeof validarCocina_ === 'function') validarCocina_(ent, rec, out); // reglas de las hojas del recetario
  return out;
}

function upsert_(ent, rec) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureSheet_(ENTITIES[ent].sheet, ENTITIES[ent].headers); // agrega columnas nuevas si faltan
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const data = normalize_(ent, rec);
    let id = rec.id ? String(rec.id) : '';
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

function remove_(ent, id) {
  if (!id) throw new Error('id requerido');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheetOf_(ent);
    if (sh.getLastRow() < 2) throw new Error('no encontrado');
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) {
      sh.deleteRow(i + 2);
      if (ent === 'movimientos') borrarItemsDe_(id); // el desglose se va con su movimiento
      return { deleted: id };
    }
    throw new Error('no encontrado');
  } finally {
    lock.releaseLock();
  }
}

// ================= Desglose de facturas (items) =================

/** Borra las filas de MovItems que pertenecen a un movimiento. */
function borrarItemsDe_(movId) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ENTITIES.items.sheet);
  if (!sh || sh.getLastRow() < 2) return 0;
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const col = headers.indexOf('movId') + 1;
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
  lock.waitLock(15000);
  try {
    const sh = ensureSheet_(ENTITIES.items.sheet, ENTITIES.items.headers);
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    borrarItemsDe_(movId);
    const limpios = (items || []).filter((it) => String((it && it.descripcion) || '').trim() !== '').slice(0, MAX_ITEMS);
    const guardados = limpios.map((it) => {
      const rec = normalize_('items', {
        movId: movId,
        fecha: base.fecha || '',
        tipo: base.tipo || '',
        centro: base.centro || '',
        cuenta: base.cuenta || '',
        descripcion: it.descripcion,
        cantidad: Number(it.cantidad) > 0 ? Number(it.cantidad) : 1,
        valor: Number(it.valor) || 0,
        origen: it.origen || base.origen || '',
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

function readConfig_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG_SHEET);
  const cfg = Object.assign({}, DEFAULT_CONFIG);
  if (sh) sh.getDataRange().getValues().slice(1).forEach((r) => { if (r[0] !== '') cfg[String(r[0])] = r[1]; });
  cfg.limiteUso = Number(cfg.limiteUso) || 30;
  cfg.diasAviso = Number(cfg.diasAviso) || 3;
  cfg.emailAlertas = cfg.emailAlertas === true || cfg.emailAlertas === 'TRUE' || cfg.emailAlertas === 'true';
  return cfg;
}

function saveConfig_(newCfg) {
  const merged = readConfig_();
  Object.keys(DEFAULT_CONFIG).forEach((k) => {
    if (!(k in newCfg)) return;
    const t = typeof DEFAULT_CONFIG[k];
    merged[k] = t === 'number' ? Number(newCfg[k]) || DEFAULT_CONFIG[k] : t === 'boolean' ? newCfg[k] === true || newCfg[k] === 'true' : clean_(newCfg[k]);
  });
  const sh = ensureSheet_(CONFIG_SHEET, ['clave', 'valor']);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  const rows = Object.keys(DEFAULT_CONFIG).map((k) => [k, merged[k]]);
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  return merged;
}

// ================= Lectura de facturas con IA =================

const AI_DEFAULT_PROVIDER = 'openai';
const AI_KEY_PROP = { openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', claude: 'ANTHROPIC_API_KEY' };

function scanReceipt_(imageB64, mime) {
  if (!imageB64) throw new Error('imagen requerida');
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) < 0) throw new Error('formato no soportado');
  if (imageB64.length > 8 * 1024 * 1024) throw new Error('imagen muy grande');
  const p = PropertiesService.getScriptProperties();
  const prov = (p.getProperty('AI_PROVIDER') || AI_DEFAULT_PROVIDER).toLowerCase();
  const centros = readAll_('centros').filter((c) => c.activo !== false).map((c) => c.nombre);
  const hoy = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

  const prompt =
    'Eres un asistente contable. Analiza la imagen: puede ser una factura, recibo o tiquete de compra (egreso) ' +
    'o un comprobante/desprendible de pago de nómina o transferencia recibida (ingreso). Responde SOLO con JSON válido, sin texto extra, con esta forma: ' +
    '{"tipo":"Gasto"|"Ingreso","fecha":"YYYY-MM-DD","comercio":string,"descripcion":string,"total":number,"moneda":string,' +
    '"medioPago":"Efectivo"|"Débito"|"Crédito"|"Desconocido","ultimos4":string,"cuotas":number,"centroSugerido":string,' +
    '"items":[{"descripcion":string,"cantidad":number,"valor":number}],"impuestos":number,"confianza":"alta"|"media"|"baja","notas":string}. ' +
    'Reglas: montos como números sin separadores de miles ni símbolo (ej. 125000.5); "valor" de cada ítem es el total de esa línea. ' +
    'Incluye SIEMPRE el detalle línea por línea en "items" (es lo que permite saber en qué exactamente se va el dinero); ' +
    'usa nombres cortos y genéricos para cada ítem (ej. "Arroz" en vez de "ARROZ DIANA X 5000G PROMO"), sin códigos ni referencias. ' +
    'Para nómina, total = neto pagado e items = devengados y deducciones (deducciones con valor negativo). ' +
    'Si no ves la fecha usa ' + hoy + '. Si el recibo muestra número de cuotas, ponlo; si no, 1. ' +
    'centroSugerido debe ser uno de: ' + JSON.stringify(centros) + '. Si algo no es legible, déjalo vacío y explícalo en notas.';

  const fn = { openai: callOpenAI_, gemini: callGemini_, claude: callClaude_ }[prov];
  if (!fn) throw new Error('AI_PROVIDER inválido: usa openai, gemini o claude');
  const text = fn(p, prompt, imageB64, mime);
  const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('La IA no devolvió datos legibles');
  return JSON.parse(m[0]);
}

function callOpenAI_(p, prompt, b64, mime) {
  const key = p.getProperty('OPENAI_API_KEY');
  if (!key) throw new Error('Falta OPENAI_API_KEY en Propiedades del script');
  const model = p.getProperty('OPENAI_MODEL') || 'gpt-4o-mini';
  const res = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + key },
    payload: JSON.stringify({
      model: model, max_completion_tokens: 4000,
      response_format: { type: 'json_object' },
      messages: [{
        role: 'user',
        content: [{ type: 'text', text: prompt }].concat(b64 ? [{ type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64, detail: 'high' } }] : []),
      }],
    }),
  });
  const data = JSON.parse(res.getContentText());
  if (res.getResponseCode() !== 200) throw new Error('OpenAI: ' + ((data.error && data.error.message) || res.getResponseCode()));
  return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
}

function callGemini_(p, prompt, b64, mime) {
  const key = p.getProperty('GEMINI_API_KEY');
  if (!key) throw new Error('Falta GEMINI_API_KEY en Propiedades del script');
  const model = p.getProperty('GEMINI_MODEL') || 'gemini-flash-latest';
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({
      contents: [{ parts: [{ text: prompt }].concat(b64 ? [{ inline_data: { mime_type: mime, data: b64 } }] : []) }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }),
  });
  const data = JSON.parse(res.getContentText());
  if (res.getResponseCode() !== 200) throw new Error('Gemini: ' + ((data.error && data.error.message) || res.getResponseCode()));
  return data.candidates[0].content.parts.map((x) => x.text || '').join('');
}

function callClaude_(p, prompt, b64, mime) {
  const key = p.getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Falta ANTHROPIC_API_KEY en Propiedades del script');
  const model = p.getProperty('CLAUDE_MODEL') || 'claude-haiku-5-5';
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({
      model: model, max_tokens: 2000,
      messages: [{ role: 'user', content: (b64 ? [{ type: 'image', source: { type: 'base64', media_type: mime, data: b64 } }] : []).concat([{ type: 'text', text: prompt }]) }],
    }),
  });
  const data = JSON.parse(res.getContentText());
  if (res.getResponseCode() !== 200) throw new Error('Claude: ' + ((data.error && data.error.message) || res.getResponseCode()));
  return data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
}

// ================= Tasa de cambio (dólar) =================

/**
 * Valor de 1 USD en pesos. Intenta, en orden: TRM oficial de Colombia,
 * tasa de mercado y, si ninguna responde, le pregunta a la IA configurada.
 */
function fxRate_(moneda) {
  const cur = String(moneda || 'USD').toUpperCase();
  if (cur !== 'USD') throw new Error('Por ahora solo se actualiza el dólar (USD).');
  const hoy = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

  // 1) TRM oficial (Datos Abiertos de Colombia).
  try {
    const res = UrlFetchApp.fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC', { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      const row = JSON.parse(res.getContentText())[0] || {};
      const v = Number(row.valor);
      if (v > 0) return { tasa: Math.round(v * 100) / 100, fecha: String(row.vigenciadesde || hoy).slice(0, 10), fuente: 'TRM oficial' };
    }
  } catch (err) { /* sigue con la siguiente fuente */ }

  // 2) Tasa de mercado.
  try {
    const res = UrlFetchApp.fetch('https://open.er-api.com/v6/latest/USD', { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      const data = JSON.parse(res.getContentText());
      const v = Number(data && data.rates && data.rates.COP);
      if (v > 0) return { tasa: Math.round(v * 100) / 100, fecha: hoy, fuente: 'Tasa de mercado' };
    }
  } catch (err) { /* sigue con la IA */ }

  // 3) IA (aproximada).
  const p = PropertiesService.getScriptProperties();
  const prov = (p.getProperty('AI_PROVIDER') || AI_DEFAULT_PROVIDER).toLowerCase();
  const fn = { openai: callOpenAI_, gemini: callGemini_, claude: callClaude_ }[prov];
  if (!fn) throw new Error('No pude consultar la tasa y no hay IA configurada.');
  const text = fn(p, 'Hoy es ' + hoy + '. ¿Cuánto vale aproximadamente 1 dólar estadounidense en pesos colombianos? ' +
    'Responde SOLO con JSON válido: {"tasa":number,"fecha":"YYYY-MM-DD","nota":string}. La tasa es un número sin separadores de miles.', '', '');
  const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('La IA no devolvió una tasa legible');
  const out = JSON.parse(m[0]);
  const v = Number(out.tasa);
  if (!(v > 0)) throw new Error('La IA no devolvió una tasa válida');
  return { tasa: Math.round(v * 100) / 100, fecha: /^\d{4}-\d{2}-\d{2}$/.test(out.fecha || '') ? out.fecha : hoy, fuente: 'IA (' + prov + ', aproximada)' };
}

// ================= Recordatorios diarios por correo =================

/** Se ejecuta todos los días a las 7 a.m. (y desde Ajustes > "Enviar prueba"). */
function dailyAlerts(forzar) {
  forzar = forzar === true;
  migrarSiHaceFalta_();
  const cfg = readConfig_();
  if (!cfg.emailAlertas && !forzar) return { enviado: false, motivo: 'desactivado' };
  const owner = PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL');
  const C = FinCalc; // definido en FinCalc.gs
  const hoy = C.today();
  const aviso = cfg.diasAviso;
  const movs = readAll_('movimientos');
  const centros = readAll_('centros');
  const fmt = (n) => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const alertas = [];

  C.estadoMetas(readAll_('metas'), movs, hoy).forEach((m) => {
    if (m.vencida) alertas.push('🐷 Ahorro atrasado: <b>' + m.nombre + '</b> (' + fmt(m.monto) + ') tocaba el ' + m.proximaFecha + '.');
    else if (m.diasParaAporte <= aviso) alertas.push('🐷 Ahorro: <b>' + m.nombre + '</b> (' + fmt(m.monto) + ') ' + (m.hoyToca ? '<b>hoy</b>' : 'en ' + m.diasParaAporte + ' día(s), el ' + m.proximaFecha) + '.');
  });

  readAll_('cuentas').filter((c) => c.tipo === 'Crédito' && c.activa !== false).forEach((t) => {
    const e = C.estadoTarjeta(t, movs, { hoy: hoy, limiteUso: cfg.limiteUso });
    if (e.diasAlPago <= aviso && e.valorProximoPago > 0) alertas.push('💳 <b>' + t.nombre + '</b>: paga ' + fmt(e.valorProximoPago) + (e.diasAlPago === 0 ? ' <b>hoy</b>' : ' antes del ' + e.proximoPago) + '.');
    if (e.diasAlCorte === 0) alertas.push('💳 <b>' + t.nombre + '</b>: hoy es el corte. Desde mañana tus compras se pagan en ~' + e.diasFinanciacionMejor + ' días.');
    else if (e.diasAlCorte <= aviso) alertas.push('💳 <b>' + t.nombre + '</b>: corte en ' + e.diasAlCorte + ' día(s). Si puedes, espera al ' + e.mejorDia + ' para comprar.');
    if (e.uso >= 0.7) alertas.push('⚠️ <b>' + t.nombre + '</b>: usas el ' + Math.round(e.uso * 100) + '% del cupo.');
  });

  const mes = hoy.slice(0, 7);
  const delMes = movs.filter((m) => m.fecha.slice(0, 7) === mes && m.tipo === 'Gasto');
  centros.filter((c) => Number(c.topeMensual) > 0).forEach((c) => {
    const g = C.sum(delMes.filter((m) => m.centro === c.id), (m) => m.monto);
    const u = g / c.topeMensual;
    if (u >= 1) alertas.push('🚨 ' + c.icono + ' <b>' + c.nombre + '</b> superó su tope del mes: ' + fmt(g) + ' de ' + fmt(c.topeMensual) + '.');
    else if (u >= 0.8) alertas.push('⚠️ ' + c.icono + ' <b>' + c.nombre + '</b> va en el ' + Math.round(u * 100) + '% de su tope del mes.');
  });

  if (!alertas.length && !forzar) return { enviado: false, motivo: 'sin alertas' };
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px"><h2>Recordatorios de tus finanzas</h2>' +
    (alertas.length ? '<ul><li>' + alertas.join('</li><li>') + '</li></ul>' : '<p>Prueba enviada: hoy no tienes alertas. ✅</p>') + '</div>';
  MailApp.sendEmail({ to: owner, subject: '💰 Finanzas: ' + (alertas.length ? alertas.length + ' recordatorio(s)' : 'prueba de recordatorios'), htmlBody: html });
  return { enviado: true, alertas: alertas.length };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
