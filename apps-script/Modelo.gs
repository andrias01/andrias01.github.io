/**
 * Modelo.gs — Esquema de datos. La única fuente de verdad de hojas y columnas.
 *
 * Este archivo es declarativo: solo constantes, ninguna función, ningún acceso a la hoja.
 * Si cambias algo aquí, sube SCHEMA_VERSION: la siguiente petición crea las hojas y
 * columnas que falten (nunca mueve ni borra las que ya existen).
 *
 * Las entidades del recetario viven en Cocina.gs y se suman a estas listas en
 * tiempo de ejecución (registrarCocina_ en Schema.gs).
 */

// ===== Hojas y columnas =====
// El orden de "headers" es el orden en que se crean las columnas de una hoja nueva.
// Las columnas nuevas van SIEMPRE al final.
const ENTITIES = {
  movimientos: { sheet: 'Movimientos', headers: ['id', 'fecha', 'tipo', 'centro', 'cuenta', 'monto', 'cuotas', 'descripcion', 'notas', 'metaId', 'prestamoId', 'cuentaDestino', 'canal', 'refId', 'montoDivisa', 'tasa', 'creado'] },
  centros: { sheet: 'CentrosCosto', headers: ['id', 'nombre', 'icono', 'color', 'topeMensual', 'esAhorro', 'activo', 'orden'] },
  cuentas: { sheet: 'Cuentas', headers: ['id', 'nombre', 'tipo', 'cupo', 'diaCorte', 'diaPago', 'tasaEA', 'cuotaManejo', 'color', 'activa', 'saldoInicial', 'comCajero', 'comCorresponsal', 'comTransferencia', 'comConsignacion', 'retirosGratisMes', 'moneda', 'tasaCambio', 'tasaFecha', 'tasaFuente'] },
  metas: { sheet: 'MetasAhorro', headers: ['id', 'nombre', 'monto', 'frecuenciaDias', 'proximaFecha', 'objetivo', 'centro', 'cuenta', 'activa'] },
  prestamos: { sheet: 'Prestamos', headers: ['id', 'nombre', 'entidad', 'tipo', 'monto', 'fechaDesembolso', 'cuotasTotal', 'valorCuota', 'periodicidadDias', 'primeraCuotaFecha', 'diaPago', 'tasaEA', 'seguro', 'cuotasPagadasPrevias', 'centro', 'cuenta', 'notas', 'activo'] },
  items: { sheet: 'MovItems', headers: ['id', 'movId', 'fecha', 'tipo', 'centro', 'cuenta', 'descripcion', 'cantidad', 'valor', 'origen'] },
};

// ===== Tipo de cada columna (por nombre, compartido entre todas las hojas) =====
const NUMERIC = ['monto', 'cuotas', 'topeMensual', 'orden', 'cupo', 'diaCorte', 'diaPago', 'tasaEA', 'cuotaManejo', 'frecuenciaDias', 'objetivo', 'saldoInicial', 'comCajero', 'comCorresponsal', 'comTransferencia', 'comConsignacion', 'retirosGratisMes', 'montoDivisa', 'tasa', 'tasaCambio', 'cantidad', 'valor', 'cuotasTotal', 'valorCuota', 'periodicidadDias', 'seguro', 'cuotasPagadasPrevias'];
const BOOLEAN = ['esAhorro', 'activo', 'activa'];
const DATES = ['fecha', 'proximaFecha', 'tasaFecha', 'fechaDesembolso', 'primeraCuotaFecha'];
const LONGTEXT = []; // columnas que admiten textos largos (Cocina.gs agrega "pasos" y "tips")

// ===== Valores permitidos (los valida Sanitize.gs) =====
const TIPOS_MOV = ['Ingreso', 'Gasto', 'Transferencia'];
const TIPOS_CUENTA = ['Crédito', 'Débito', 'Efectivo'];
const MONEDAS = ['COP', 'USD'];

// ===== Topes de tamaño (protegen las cuotas de Apps Script) =====
const MAX_TEXTO = 300;      // caracteres de un texto corto
const MAX_TEXTO_LARGO = 12000; // caracteres de una columna de LONGTEXT
const MAX_ITEMS = 200;      // ítems de desglose por movimiento

// ===== Versión del esquema =====
// Súbela cada vez que cambien ENTITIES o COCINA_ENTITIES: la siguiente petición
// crea las hojas y columnas que falten. Si no la subes, la migración no corre.
const SCHEMA_VERSION = '6';

// ===== Configuración de la app (hoja "Config", formato clave/valor) =====
const CONFIG_SHEET = 'Config';
const DEFAULT_CONFIG = { moneda: 'COP', locale: 'es-CO', limiteUso: 30, diasAviso: 3, emailAlertas: true };

// ===== Datos iniciales (solo los crea setup() en una instalación nueva) =====
const DEFAULT_CENTROS = [
  ['Casa', '🏠', '#338ced'], ['Familia', '👨‍👩‍👧', '#e24d8b'], ['Universidad', '🎓', '#9887ef'],
  ['Trabajo', '💼', '#00a888'], ['Paseo', '🏖️', '#d28e05'], ['Comida', '🍽️', '#e76624'],
  ['Moto', '🏍️', '#eb6263'], ['Antojos', '🍦', '#e24d8b'], ['Salud', '🩺', '#00a888'],
  ['Ahorro', '🐷', '#0aac23', true], ['Otros', '📦', '#9c9c9c'],
];
// Centros que la app necesita sí o sí para registrar movimientos automáticos.
const CENTROS_SISTEMA = [
  { nombre: 'Comisiones bancarias', icono: '🏦', color: '#9c9c9c', orden: 99 },
  { nombre: 'Préstamos', icono: '🏦', color: '#eb6263', orden: 98 },
];

// ===== Propiedades del script =====
const PROPS_REQUERIDAS = ['OWNER_EMAIL', 'CLIENT_ID'];
const PROPS_OPCIONALES = ['COCINA_EMAILS', 'AI_PROVIDER', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_MODEL', 'GEMINI_MODEL', 'CLAUDE_MODEL'];
