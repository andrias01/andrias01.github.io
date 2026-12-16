/**
 * Sanitize.gs — La única puerta de entrada de datos.
 *
 * Nada llega a una celda sin pasar por aquí. Este archivo es *puro*: no usa
 * SpreadsheetApp, PropertiesService ni ninguna API de Google, para que las mismas
 * reglas se puedan ejecutar con Node (tests/sanitize.test.js).
 *
 * Depende de Modelo.gs (ENTITIES, NUMERIC, BOOLEAN, DATES, LONGTEXT, TIPOS_*, MAX_*).
 * Reglas del recetario: Cocina.gs las agrega vía validarCocina_().
 */

// Caracteres con los que una celda se convierte en fórmula. Incluye TAB y CR porque
// Sheets también los interpreta al pegar. OWASP: "CSV/Formula injection".
const INICIO_FORMULA = /^[=+\-@\t\r]/;
// Caracteres de control que no deben llegar a una celda (los saltos de línea se
// conservan aparte, solo en las columnas de texto largo).
// OJO: NO se tocan U+200C (ZWNJ) ni U+200D (ZWJ). El ZWJ es lo que une los emojis
// compuestos: quitarlo convierte 👨‍👩‍👧 en tres emojis sueltos, y los iconos de los
// centros de costo y de las recetas son emojis.
const CONTROL = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F-\\u009F\\u200B\\u200E\\u200F\\u2028\\u2029\\uFEFF]', 'g');

/**
 * Texto seguro para una celda: recorta espacios, quita caracteres de control,
 * neutraliza fórmulas y limita la longitud.
 * @param {*} v valor crudo
 * @param {number} [max] longitud máxima (por defecto MAX_TEXTO)
 * @param {boolean} [multilinea] conserva los saltos de línea (columnas de LONGTEXT)
 */
function sanTexto_(v, max, multilinea) {
  const tope = max || MAX_TEXTO;
  let s = String(v == null ? '' : v);
  s = s.replace(CONTROL, '');
  if (multilinea) s = s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n');
  else s = s.replace(/[\n\r\t]+/g, ' ');
  s = s.trim();
  if (INICIO_FORMULA.test(s)) s = "'" + s;
  return s.slice(0, tope);
}

/** Número finito. Fuera de rango o no numérico → `def` (0 por defecto). */
function sanNumero_(v, opts) {
  const o = opts || {};
  let n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/\s/g, ''));
  if (!isFinite(n)) n = o.def || 0;
  if (o.entero) n = Math.round(n);
  if (o.min != null && n < o.min) n = o.min;
  if (o.max != null && n > o.max) n = o.max;
  return n;
}

/** Booleano tolerante con lo que devuelve Sheets ('TRUE'/'true'/true). */
function sanBool_(v) {
  return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1';
}

/**
 * Fecha 'YYYY-MM-DD' real (no solo con el formato correcto: 2025-02-30 se rechaza).
 * Cadena vacía se permite: la obligatoriedad la decide cada entidad.
 */
function sanFecha_(v, campo) {
  const s = String(v == null ? '' : v).trim().slice(0, 10);
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('fecha inválida en ' + (campo || 'fecha') + ': ' + s);
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) throw new Error('fecha inexistente en ' + (campo || 'fecha') + ': ' + s);
  if (y < 1900 || y > 2200) throw new Error('fecha fuera de rango en ' + (campo || 'fecha') + ': ' + s);
  return s;
}

/** Valor de una lista cerrada. */
function sanEnum_(v, permitidos, campo) {
  const s = String(v == null ? '' : v).trim();
  if (permitidos.indexOf(s) < 0) throw new Error((campo || 'valor') + ' inválido: usa ' + permitidos.join(', '));
  return s;
}

/** Correo en minúsculas, o '' si no lo parece. */
function sanEmail_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s.slice(0, 254) : '';
}

/**
 * Rangos por columna. Evita datos imposibles (un día de corte 47, 900 cuotas)
 * que después revientan los cálculos.
 */
const RANGOS = {
  monto: { min: 0 },
  montoDivisa: { min: 0 },
  tasa: { min: 0 },
  tasaCambio: { min: 0 },
  cuotas: { min: 1, max: 120, entero: true, def: 1 },
  cuotasTotal: { min: 1, max: 600, entero: true },
  cuotasPagadasPrevias: { min: 0, max: 600, entero: true },
  periodicidadDias: { min: 1, max: 365, entero: true },
  diaCorte: { min: 0, max: 31, entero: true },
  diaPago: { min: 0, max: 31, entero: true },
  tasaEA: { min: 0, max: 500 },
  cupo: { min: 0 },
  cuotaManejo: { min: 0 },
  topeMensual: { min: 0 },
  objetivo: { min: 0 },
  frecuenciaDias: { min: 1, max: 3650, entero: true, def: 30 },
  retirosGratisMes: { min: 0, max: 99, entero: true },
  comCajero: { min: 0 },
  comCorresponsal: { min: 0 },
  comTransferencia: { min: 0 },
  comConsignacion: { min: 0 },
  orden: { min: 0, max: 9999, entero: true },
  cantidad: { min: 0 },
  // Sin min: 1 a propósito. Un 0 significa «no lo llenaron» y validarCocina_ (Cocina.gs)
  // lo convierte en las 4 porciones por defecto; un min aquí borraría esa señal.
  porciones: { min: 0, max: 100, entero: true },
  tiempoMin: { min: 0, max: 2880, entero: true },
  precio: { min: 0 },
  seguro: { min: 0 },
  valorCuota: { min: 0 },
  saldoInicial: {}, // puede ser negativo (sobregiro)
  valor: {},        // los ítems de nómina pueden ser negativos (deducciones)
};

/**
 * Topes de las claves numéricas de la configuración, por clave.
 * Están aquí y no sueltos en normalizeConfig_ para que agregar un umbral nuevo sea una
 * línea en DEFAULT_CONFIG y otra aquí.
 * OJO: un 0 vuelve al valor por defecto a propósito (lo hace normalizeConfig_). Un
 * umbral en 0 dispararía su recomendación siempre, y no hay forma de distinguir
 * «lo puse en 0» de «el campo llegó vacío».
 */
const RANGOS_CONFIG = {
  diasAviso: { max: 30, entero: true }, // días, no porcentaje: más de un mes no avisa de nada
  limiteUso: { max: 100 },
  metaAhorro: { max: 100 },
  metaAhorroBuena: { max: 100 },
  maxGastoIngreso: { max: 500 },   // se puede gastar más de lo que se gana
  usoTarjetaCritico: { max: 100 },
  avisoTope: { max: 100 },
  maxCuotaIngreso: { max: 100 },
  avisoCuotaIngreso: { max: 100 },
  subidaGastos: { max: 1000 },     // de un mes a otro los gastos sí pueden multiplicarse
  concentracionCentro: { max: 100 },
};

/** Columnas de lista cerrada, por nombre. `null` = se valida por entidad, no aquí. */
function enumDe_(col) {
  if (col === 'moneda') return MONEDAS;
  // Vacío se deja pasar (normalize_ solo llama a sanEnum_ si hay contenido):
  // un movimiento viejo sin prestamoTipo cuenta como 'Cuota', y un préstamo sin
  // abonoReduce como 'Plazo'.
  if (col === 'prestamoTipo') return TIPOS_PAGO_PRESTAMO;
  if (col === 'abonoReduce') return MODOS_ABONO;
  if (col === 'tipo') return null; // depende de la entidad
  return null;
}

/**
 * Convierte un registro crudo del cliente en una fila lista para la hoja.
 * Solo deja pasar las columnas declaradas en ENTITIES: cualquier campo extra se descarta.
 * Lanza Error con un mensaje en español si algo no cumple.
 */
function normalize_(ent, rec) {
  if (!ENTITIES[ent]) throw new Error('entidad inválida');
  const r = rec || {};
  const out = {};

  ENTITIES[ent].headers.forEach((h) => {
    if (!(h in r)) return;
    if (NUMERIC.indexOf(h) >= 0) {
      out[h] = sanNumero_(r[h], RANGOS[h]);
    } else if (BOOLEAN.indexOf(h) >= 0) {
      out[h] = sanBool_(r[h]);
    } else if (DATES.indexOf(h) >= 0) {
      out[h] = sanFecha_(r[h], h);
    } else {
      const lista = enumDe_(h);
      if (lista && String(r[h] || '').trim()) out[h] = sanEnum_(r[h], lista, h);
      else out[h] = sanTexto_(r[h], LONGTEXT.indexOf(h) >= 0 ? MAX_TEXTO_LARGO : MAX_TEXTO, LONGTEXT.indexOf(h) >= 0);
    }
  });

  validarEntidad_(ent, r, out);
  if (typeof validarCocina_ === 'function') validarCocina_(ent, r, out); // reglas del recetario
  return out;
}

/** Reglas propias de cada hoja de finanzas. */
function validarEntidad_(ent, r, out) {
  if (ent === 'movimientos') {
    out.tipo = sanEnum_(r.tipo, TIPOS_MOV, 'tipo');
    if (!(sanNumero_(r.monto) > 0)) throw new Error('monto inválido');
    if (!out.fecha) throw new Error('fecha requerida');
    if (!out.cuotas) out.cuotas = 1;
    // Un pago marcado como cuota o abono tiene que decir a qué préstamo va: sin el
    // préstamo, el cálculo no sabría de qué saldo descontarlo. Es un bug del cliente.
    if (String(out.prestamoTipo || '').trim() && !String(out.prestamoId || r.prestamoId || '').trim()) {
      throw new Error('un abono o cuota necesita el préstamo al que va');
    }
    if (out.tipo === 'Transferencia') {
      const origen = String(r.cuenta || '').trim();
      const destino = String(r.cuentaDestino || '').trim();
      if (!origen || !destino || origen === destino) throw new Error('elige cuentas de origen y destino distintas');
    }
  }

  if (ent === 'cuentas') {
    if (String(r.tipo || '').trim()) out.tipo = sanEnum_(r.tipo, TIPOS_CUENTA, 'tipo de cuenta');
    if (out.tipo === 'Crédito' && !(out.cupo > 0)) throw new Error('una tarjeta de crédito necesita cupo');
    if (out.moneda === 'USD' && 'tasaCambio' in out && !(out.tasaCambio > 0)) throw new Error('una cuenta en dólares necesita la tasa de cambio');
  }

  if (ent === 'metas') {
    if (!(sanNumero_(r.monto) > 0)) throw new Error('¿de cuánto es el aporte?');
    if ('proximaFecha' in out && !out.proximaFecha) throw new Error('¿cuándo toca el próximo aporte?');
  }

  if (ent === 'prestamos') {
    if (!(sanNumero_(r.monto) > 0)) throw new Error('¿cuánto pediste prestado?');
    if (!(sanNumero_(r.cuotasTotal) > 0)) throw new Error('¿a cuántas cuotas?');
    if (!out.primeraCuotaFecha) throw new Error('¿cuándo te cobran la primera cuota?');
    // Si el formulario manda la casilla vacía, se guarda el comportamiento más común
    // de las entidades: el abono a capital acorta el plazo y la cuota no cambia.
    if ('abonoReduce' in out && !out.abonoReduce) out.abonoReduce = 'Plazo';
  }

  if (ent === 'items') {
    if (!String(out.descripcion || '').trim()) throw new Error('el ítem necesita descripción');
    if (!out.cantidad) out.cantidad = 1;
  }

  if (['centros', 'cuentas', 'metas', 'prestamos'].indexOf(ent) >= 0 && !String(out.nombre || '').trim()) {
    throw new Error('nombre requerido');
  }
}

/**
 * Sanea el objeto de configuración contra DEFAULT_CONFIG: respeta el tipo de cada
 * clave, le aplica su tope de RANGOS_CONFIG y descarta las que no existan.
 * Un número inválido, negativo o 0 cae al valor por defecto: ver la nota de RANGOS_CONFIG.
 */
function normalizeConfig_(base, nuevo) {
  const merged = Object.assign({}, base);
  Object.keys(DEFAULT_CONFIG).forEach((k) => {
    if (!(k in (nuevo || {}))) return;
    const t = typeof DEFAULT_CONFIG[k];
    if (t === 'number') {
      const rango = Object.assign({ min: 0, def: DEFAULT_CONFIG[k] }, RANGOS_CONFIG[k] || {});
      merged[k] = sanNumero_(nuevo[k], rango) || DEFAULT_CONFIG[k];
    } else if (t === 'boolean') merged[k] = sanBool_(nuevo[k]);
    else merged[k] = sanTexto_(nuevo[k], 60);
  });
  return merged;
}

// Compatibilidad: el nombre corto que usaba el código anterior.
function clean_(v, max) { return sanTexto_(v, max); }
