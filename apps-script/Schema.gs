/**
 * Schema.gs — Instalación y migración automática de hojas y columnas.
 *
 * El objetivo: replicar este proyecto en otra cuenta debe ser
 *   1) pegar los .gs   2) poner OWNER_EMAIL y CLIENT_ID   3) ejecutar setup()   4) desplegar.
 *
 * Nada de crear hojas ni columnas a mano. Después de cada actualización de código, la
 * primera petición compara SCHEMA_VERSION con lo guardado y crea lo que falte.
 *
 * Depende de Modelo.gs. Cocina.gs es opcional: si no está, finanzas funciona igual.
 */

/**
 * Suma al esquema las entidades del recetario (Cocina.gs). Se llama en cada petición:
 * así no importa en qué orden Apps Script evalúe los archivos del proyecto.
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

/** Todas las hojas del esquema actual, incluidas las de configuración. */
function hojasDelEsquema_() {
  registrarCocina_();
  const hojas = Object.keys(ENTITIES).map((k) => ({ clave: k, nombre: ENTITIES[k].sheet, headers: ENTITIES[k].headers }));
  hojas.push({ clave: 'config', nombre: CONFIG_SHEET, headers: ['clave', 'valor'] });
  if (typeof COCINA_CONFIG_SHEET !== 'undefined') hojas.push({ clave: 'cocinaConfig', nombre: COCINA_CONFIG_SHEET, headers: ['clave', 'valor'] });
  return hojas;
}

/**
 * Crea la hoja si falta y agrega al final las columnas que falten.
 * Nunca mueve ni borra una columna existente: si renombras una, quedan las dos.
 */
function ensureSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    return sh;
  }
  const ancho = Math.max(1, sh.getLastColumn());
  const actuales = sh.getRange(1, 1, 1, ancho).getValues()[0].map(String);
  const faltan = headers.filter((h) => actuales.indexOf(h) === -1);
  if (faltan.length) {
    sh.getRange(1, ancho + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
    if (sh.getFrozenRows() === 0) sh.setFrozenRows(1);
  }
  return sh;
}

/** Crea todas las hojas y columnas que falten y marca la versión del esquema. */
function migrarHojas_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cambios = [];
  hojasDelEsquema_().forEach((h) => {
    const sh = ss.getSheetByName(h.nombre);
    const antes = sh ? sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String) : null;
    ensureSheet_(h.nombre, h.headers);
    if (antes === null) { cambios.push('hoja creada: ' + h.nombre); return; }
    const nuevas = h.headers.filter((c) => antes.indexOf(c) === -1);
    if (nuevas.length) cambios.push('columnas en ' + h.nombre + ': ' + nuevas.join(', '));
  });
  PropertiesService.getScriptProperties().setProperty('SCHEMA_VERSION', SCHEMA_VERSION);
  return cambios;
}

/** Migra una sola vez por versión del esquema; después solo cuesta leer una propiedad. */
function migrarSiHaceFalta_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SCHEMA_VERSION') === SCHEMA_VERSION) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return; // otra petición ya está migrando
  try {
    if (props.getProperty('SCHEMA_VERSION') !== SCHEMA_VERSION) {
      const cambios = migrarHojas_();
      if (cambios.length) Logger.log('Esquema v' + SCHEMA_VERSION + ': ' + cambios.join(' | '));
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * Ejecuta UNA vez desde el editor al instalar.
 * Crea hojas y columnas, los datos iniciales y el recordatorio diario.
 * Es idempotente: volver a ejecutarlo no duplica nada.
 */
function setup() {
  registrarCocina_();
  const cambios = migrarHojas_();

  const cfg = ensureSheet_(CONFIG_SHEET, ['clave', 'valor']);
  if (cfg.getLastRow() < 2) {
    const filas = Object.keys(DEFAULT_CONFIG).map((k) => [k, DEFAULT_CONFIG[k]]);
    cfg.getRange(2, 1, filas.length, 2).setValues(filas);
    cambios.push('configuración inicial');
  }

  if (readAll_('centros').length === 0) {
    DEFAULT_CENTROS.forEach((c, i) => upsert_('centros', {
      nombre: c[0], icono: c[1], color: c[2], esAhorro: !!c[3], activo: true, orden: i + 1, topeMensual: 0,
    }));
    cambios.push(DEFAULT_CENTROS.length + ' centros de costo');
  }
  const nombres = readAll_('centros').map((c) => c.nombre);
  CENTROS_SISTEMA.forEach((c) => {
    if (nombres.indexOf(c.nombre) >= 0) return;
    upsert_('centros', { nombre: c.nombre, icono: c.icono, color: c.color, esAhorro: false, activo: true, orden: c.orden, topeMensual: 0 });
    cambios.push('centro «' + c.nombre + '»');
  });

  if (readAll_('cuentas').length === 0) {
    upsert_('cuentas', { nombre: 'Efectivo', tipo: 'Efectivo', activa: true, color: '#9c9c9c' });
    cambios.push('cuenta «Efectivo»');
  }

  // Migración desde la versión 1 (la hoja se llamaba "Categorias").
  const old = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Categorias');
  if (old) { old.setName('Categorias_v1_respaldo'); cambios.push('respaldo de Categorias v1'); }

  installTriggers();
  Logger.log(cambios.length ? '✅ Listo. ' + cambios.join(' | ') : '✅ Listo. Ya estaba todo.');
  Logger.log(textoDiagnostico_(diagnostico()));
  return cambios;
}

/** Crea el recordatorio diario (7 a.m.). Borra el anterior para no duplicarlo. */
function installTriggers() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'dailyAlerts')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyAlerts').timeBased().everyDays(1).atHour(7).create();
}

/**
 * Revisa la instalación sin tocar datos. Ejecútalo desde el editor cuando algo no
 * funcione: dice exactamente qué falta.
 */
function diagnostico() {
  registrarCocina_();
  const props = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const out = {
    esquema: { codigo: SCHEMA_VERSION, hoja: props.getProperty('SCHEMA_VERSION') || '(sin migrar)' },
    zonaHoraria: Session.getScriptTimeZone(),
    propiedades: { faltan: [], puestas: [] },
    hojas: { faltan: [], columnasFaltantes: [] },
    modulos: { cocina: typeof COCINA_ENTITIES !== 'undefined', finCalc: typeof FinCalc !== 'undefined', sanitize: typeof normalize_ === 'function' },
    triggers: ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction()),
    ia: null,
    problemas: [],
  };

  PROPS_REQUERIDAS.forEach((k) => { if (props.getProperty(k)) out.propiedades.puestas.push(k); else out.propiedades.faltan.push(k); });
  PROPS_OPCIONALES.forEach((k) => { if (props.getProperty(k)) out.propiedades.puestas.push(k); });

  hojasDelEsquema_().forEach((h) => {
    const sh = ss.getSheetByName(h.nombre);
    if (!sh) { out.hojas.faltan.push(h.nombre); return; }
    const actuales = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    const faltan = h.headers.filter((c) => actuales.indexOf(c) === -1);
    if (faltan.length) out.hojas.columnasFaltantes.push({ hoja: h.nombre, columnas: faltan });
  });

  const prov = (props.getProperty('AI_PROVIDER') || AI_DEFAULT_PROVIDER).toLowerCase();
  out.ia = { proveedor: prov, configurada: !!(AI_KEY_PROP[prov] && props.getProperty(AI_KEY_PROP[prov])) };

  if (out.propiedades.faltan.length) out.problemas.push('Faltan propiedades del script: ' + out.propiedades.faltan.join(', ') + '. Ponlas en Configuración del proyecto ⚙️ → Propiedades del script.');
  if (out.hojas.faltan.length) out.problemas.push('Faltan hojas: ' + out.hojas.faltan.join(', ') + '. Ejecuta setup().');
  if (out.hojas.columnasFaltantes.length) out.problemas.push('Faltan columnas. Sube SCHEMA_VERSION o ejecuta setup().');
  if (out.esquema.codigo !== out.esquema.hoja) out.problemas.push('El esquema migrará en la próxima petición (código v' + out.esquema.codigo + ', hoja v' + out.esquema.hoja + ').');
  if (!out.modulos.finCalc) out.problemas.push('Falta FinCalc.gs: los recordatorios diarios no van a funcionar.');
  if (!out.modulos.sanitize) out.problemas.push('Falta Sanitize.gs: el backend no puede validar nada. Pégalo antes de usar la app.');
  if (!out.modulos.cocina) out.problemas.push('Falta Cocina.gs (opcional): cocina.html responderá «unknown_action».');
  if (out.triggers.indexOf('dailyAlerts') < 0) out.problemas.push('Falta el recordatorio diario. Ejecuta installTriggers().');
  if (String(out.zonaHoraria).indexOf('Bogota') < 0) out.problemas.push('La zona horaria es ' + out.zonaHoraria + '. Debería ser America/Bogota: Configuración del proyecto ⚙️ → Zona horaria.');

  return out;
}

/** Versión legible del diagnóstico, para Logger.log. */
function textoDiagnostico_(d) {
  const l = [];
  l.push('— Diagnóstico —');
  l.push('Esquema: código v' + d.esquema.codigo + ' / hoja v' + d.esquema.hoja);
  l.push('Zona horaria: ' + d.zonaHoraria);
  l.push('Propiedades: ' + (d.propiedades.puestas.join(', ') || 'ninguna'));
  l.push('Módulos: ' + Object.keys(d.modulos).filter((k) => d.modulos[k]).join(', '));
  l.push('IA: ' + (d.ia.configurada ? d.ia.proveedor : 'sin configurar'));
  l.push(d.problemas.length ? '⚠️ ' + d.problemas.join('\n⚠️ ') : '✅ Todo en orden.');
  return l.join('\n');
}
