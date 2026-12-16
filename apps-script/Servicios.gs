/**
 * Servicios.gs — Todo lo que sale a internet: lector de facturas con IA y tasa de cambio.
 *
 * Las claves viven SOLO en Propiedades del script. Nunca se devuelven al navegador:
 * bootstrap_ solo informa si hay IA configurada y con qué proveedor.
 *
 * Depende de Datos.gs (readAll_) y Modelo.gs.
 */

const AI_DEFAULT_PROVIDER = 'openai';
const AI_KEY_PROP = { openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', claude: 'ANTHROPIC_API_KEY' };
const AI_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const AI_MAX_BYTES = 8 * 1024 * 1024;

// ================= Lectura de facturas con IA =================

function scanReceipt_(imageB64, mime) {
  if (!imageB64) throw new Error('imagen requerida');
  if (AI_MIMES.indexOf(mime) < 0) throw new Error('formato no soportado');
  if (imageB64.length > AI_MAX_BYTES) throw new Error('imagen muy grande');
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

  return jsonDeIa_(llamarIa_(p, prov, prompt, imageB64, mime), 'La IA no devolvió datos legibles');
}

/** Elige el proveedor y hace la llamada. Un solo punto de entrada para los tres. */
function llamarIa_(p, prov, prompt, b64, mime) {
  const fn = { openai: callOpenAI_, gemini: callGemini_, claude: callClaude_ }[prov];
  if (!fn) throw new Error('AI_PROVIDER inválido: usa openai, gemini o claude');
  return fn(p, prompt, b64, mime);
}

/** Extrae el primer objeto JSON de la respuesta (los modelos a veces lo envuelven en ```). */
function jsonDeIa_(text, mensajeError) {
  const m = String(text).replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error(mensajeError);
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
  const model = p.getProperty('CLAUDE_MODEL') || 'claude-haiku-4-5-20251001';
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
  if (!AI_KEY_PROP[prov] || !p.getProperty(AI_KEY_PROP[prov])) throw new Error('No pude consultar la tasa y no hay IA configurada.');
  const out = jsonDeIa_(
    llamarIa_(p, prov, 'Hoy es ' + hoy + '. ¿Cuánto vale aproximadamente 1 dólar estadounidense en pesos colombianos? ' +
      'Responde SOLO con JSON válido: {"tasa":number,"fecha":"YYYY-MM-DD","nota":string}. La tasa es un número sin separadores de miles.', '', ''),
    'La IA no devolvió una tasa legible');
  const v = Number(out.tasa);
  if (!(v > 0)) throw new Error('La IA no devolvió una tasa válida');
  return {
    tasa: Math.round(v * 100) / 100,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(out.fecha || '') ? out.fecha : hoy,
    fuente: 'IA (' + prov + ', aproximada)',
  };
}
