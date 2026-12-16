/**
 * Code.gs — Punto de entrada: autenticación y enrutamiento HTTP.
 *
 * Backend de Finanzas Personales v2 + Recetario (Google Apps Script + Google Sheets).
 *
 * Archivos del proyecto (pégalos todos; el orden en el editor da igual):
 *   Modelo.gs     -> esquema de hojas y columnas (declarativo)
 *   Sanitize.gs   -> saneado y validación de todo lo que entra
 *   Schema.gs     -> setup(), migración automática y diagnostico()
 *   Datos.gs      -> acceso a la hoja (CRUD, desglose, configuración)
 *   Servicios.gs  -> lector de facturas con IA y tasa de cambio
 *   Alertas.gs    -> recordatorio diario por correo
 *   Code.gs       -> este archivo
 *   FinCalc.gs    -> copia byte a byte de js/fin-calc.js
 *   Cocina.gs     -> recetario semanal (OPCIONAL: si no está, finanzas funciona igual)
 *
 * Propiedades del script (Configuración del proyecto ⚙️ → Propiedades del script):
 *   OWNER_EMAIL        tu correo de Google (el único que entra a Finanzas)
 *   CLIENT_ID          ID de cliente OAuth web (…apps.googleusercontent.com)
 *   COCINA_EMAILS      otros correos que pueden entrar al Recetario, separados por coma
 *   AI_PROVIDER        'openai' (por defecto), 'gemini' o 'claude'
 *   OPENAI_API_KEY / GEMINI_API_KEY / ANTHROPIC_API_KEY   según el proveedor
 *   OPENAI_MODEL / GEMINI_MODEL / CLAUDE_MODEL            opcionales
 *
 * Instalación: ejecuta setup() UNA vez y despliega como aplicación web
 * (Ejecutar como: Yo · Acceso: Cualquier usuario). La seguridad la hace la
 * verificación del ID token de Google, no el permiso de la implementación.
 * ¿Algo no funciona? Ejecuta diagnostico() desde el editor.
 */

// ================= HTTP =================

function doGet() {
  return json_({ ok: true, service: 'finanzas-v2', esquema: SCHEMA_VERSION });
}

/**
 * Único punto de entrada. El ORDEN de los pasos es parte de la seguridad:
 * nunca leas la hoja antes de verificar el token.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    registrarCocina_();                       // 1. esquema completo (finanzas + recetario)
    const user = verifyToken_(body.token);    // 2. ¿quién es? ¿está autorizado?
    if (!user) return json_({ ok: false, error: 'unauthorized' });
    migrarSiHaceFalta_();                     // 3. hojas y columnas al día
    const p = body.payload || {};

    // 4. Recetario: lo pueden usar el dueño y los correos de COCINA_EMAILS.
    if (typeof COCINA_ACTIONS !== 'undefined' && COCINA_ACTIONS.indexOf(body.action) >= 0) {
      return json_({ ok: true, data: cocinaDispatch_(body.action, p, user) });
    }

    // 5. Finanzas: solo el dueño.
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
      case 'diagnostico': return json_({ ok: true, data: diagnostico() });
      default: return json_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Rechaza cualquier entidad que no esté declarada en el modelo. */
function entity_(name) {
  if (!ENTITIES[name]) throw new Error('entidad inválida');
  // Las entidades del recetario no se tocan desde las acciones de finanzas.
  if (typeof COCINA_ENTITIES !== 'undefined' && COCINA_ENTITIES[name]) throw new Error('entidad inválida');
  return name;
}

/** Todo lo que la app de finanzas necesita para arrancar, en una sola petición. */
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
    prestamos: readAll_('prestamos'),
    items: readAll_('items'),
    config: readConfig_(),
    ia: { configurada: !!(prov && key), proveedor: prov || null }, // nunca la clave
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

/**
 * Verifica el ID token contra Google: firma, emisor, audiencia (= CLIENT_ID),
 * expiración, correo verificado y lista blanca. Devuelve null si algo no cuadra.
 * El resultado se cachea hasta que el token expire (máximo 10 min).
 */
function verifyToken_(token) {
  if (!token || typeof token !== 'string') return null;
  const props = PropertiesService.getScriptProperties();
  const aut = autorizados_();
  const owner = aut.owner;
  const todos = aut.todos;
  const clientId = (props.getProperty('CLIENT_ID') || '').trim();
  if (!owner || !clientId) throw new Error('server_not_configured');

  const cache = CacheService.getScriptCache();
  // La lista de autorizados entra en la clave: si cambia, la caché anterior deja de servir.
  const key = 'tok_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token + '|' + todos.join(','))
  ).slice(0, 40);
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
