# Portafolio + Finanzas personales privadas

## Arquitectura

```
usuario.github.io (GitHub Pages, público)
├── index.html        → Portafolio: sobre mí, experiencia, educación, habilidades, proyectos
├── finanzas.html     → Login con Google → panel de finanzas
└── js/config.js      → Client ID de Google + URL del Apps Script (no son secretos)

        │  POST { action, payload, token }   (token = ID token de Google)
        ▼
Google Apps Script (Web App)  →  verifica el token con Google:
        │                         firma, expiración, audiencia (tu Client ID)
        │                         y que el correo sea EXACTAMENTE el tuyo
        ▼
Google Sheet privada (solo en tu Drive)  →  hojas "Movimientos" y "Categorias"
```

- El repositorio solo tiene código. **Ningún dato financiero queda en GitHub.**
- Cualquiera puede abrir `finanzas.html`, pero sin tu cuenta de Google el backend responde `unauthorized` y no entrega nada.

## Módulos de la app de finanzas
- **Inicio**: resumen del mes (ingresos, gastos, ahorro, disponible), alertas, topes por centro, estado de tarjetas y próximos ahorros.
- **Movimientos**: lista por día con búsqueda y filtros (mes, tipo, centro, cuenta) y exportación a CSV.
- **Indicadores**: día, 7/15/30 días, semana, mes, año o rango personalizado; comparación con el periodo anterior; ingresos y egresos por centro; topes; recomendaciones; comparar días, meses o años (A vs. B).
- **Tarjetas**: cupo, deuda, disponible, semáforo de uso, cuánto puedes gastar, próximo corte y pago, mejor día para comprar, intereses y cuotas pendientes.
- **Traslados y retiros**: mueve dinero entre cuentas (débito → efectivo, efectivo → Nequi, pago de tarjeta, etc.). Según el canal (cajero, corresponsal, transferencia, consignación) calcula la comisión con las condiciones que configuraste en cada cuenta, incluidos los retiros gratis del mes, y la registra como gasto en "Comisiones bancarias". Cada cuenta muestra su saldo actual.
- **Ahorro**: metas con frecuencia, recordatorio y registro de aportes.
- **Ajustes**: centros de costo (crear, topes, ahorro), cuentas y tarjetas, preferencias, recordatorios y lector de facturas.
- **Demo**: abre `finanzas.html?demo=1` para probar todo con datos de ejemplo (no guarda nada).

## Modelo de datos (Google Sheet)
| Hoja | Columnas |
|---|---|
| Movimientos | id, fecha, tipo (Ingreso/Gasto/Transferencia), centro, cuenta, monto, cuotas, descripcion, notas, metaId, cuentaDestino, canal, refId, creado |
| CentrosCosto | id, nombre, icono, color, topeMensual, esAhorro, activo, orden |
| Cuentas | id, nombre, tipo (Crédito/Débito/Efectivo), cupo, diaCorte, diaPago, tasaEA, cuotaManejo, color, activa, saldoInicial, comCajero, comCorresponsal, comTransferencia, comConsignacion, retirosGratisMes |
| MetasAhorro | id, nombre, monto, frecuenciaDias, proximaFecha, objetivo, centro, cuenta, activa |
| Config | moneda, locale, limiteUso, diasAviso, emailAlertas |

Cómo se calculan las tarjetas: una compra entra al corte siguiente y se paga en la fecha de pago de ese corte. Con 2 o más cuotas se aplica la tasa E.A. convertida a mensual (cuota fija). Se asume que pagas cada cuota a tiempo. "Puedes gastar hasta" es lo menor entre el cupo disponible, el uso sano del cupo (30% por defecto) y tu flujo libre del mes.

## Instalación (unos 20 minutos)

### 1. Hoja de cálculo + Apps Script
1. Crea una Google Sheet nueva (ej. "Finanzas personales").
2. Menú **Extensiones → Apps Script**.
3. Borra el contenido de `Código.gs` y pega `apps-script/Code.gs`.
4. Crea un segundo archivo con **＋ → Secuencia de comandos**, llámalo `FinCalc` y pega `apps-script/FinCalc.gs`.
5. **Configuración del proyecto (⚙️)**: en Zona horaria elige `(GMT-05:00) Bogotá`. Abajo, en **Propiedades del script**, agrega:
   - `OWNER_EMAIL` = tu correo de Google
   - `CLIENT_ID` = lo obtienes en el paso 2
   - (opcional, lector de facturas) `AI_PROVIDER` = `openai` y `OPENAI_API_KEY` = tu clave (paso 3)
6. En el editor elige la función `setup` y pulsa **Ejecutar**. Acepta los permisos (hoja de cálculo, conexiones externas, enviar correo y activadores). Se crean las hojas, los centros de costo iniciales y el recordatorio diario de las 7 a.m.
7. **Implementar → Nueva implementación → Tipo: Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario** (la seguridad la hace la verificación del token de Google)
   - Copia la URL que termina en `/exec`.

### 2. Client ID de Google (gratis)
1. https://console.cloud.google.com/ → crea un proyecto.
2. **APIs y servicios → Pantalla de consentimiento de OAuth**: tipo Externo, nombre de la app y tu correo. Agrégate como usuario de prueba.
3. **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**.
   - Orígenes de JavaScript autorizados: `https://andrias01.github.io` (y `http://localhost:8000` si quieres probar en tu PC).
4. Copia el Client ID y pégalo en la propiedad `CLIENT_ID` del Apps Script.

### 3. Lector de facturas con IA (opcional) — OpenAI
Es lo que permite tomarle foto a una factura y que el formulario se llene solo.

1. Entra a https://platform.openai.com/api-keys e inicia sesión.
2. **Create new secret key**, cópiala (empieza por `sk-...`; solo se muestra una vez).
3. OpenAI es de pago por uso: en **Settings → Billing** carga un saldo mínimo (unos 5 USD alcanzan para cientos de facturas).
4. En Apps Script, **Configuración del proyecto (⚙️) → Propiedades del script**, agrega:
   - `AI_PROVIDER` = `openai`
   - `OPENAI_API_KEY` = la clave que copiaste
   - `OPENAI_MODEL` (opcional) = por defecto `gpt-4o-mini`, que es el más barato con visión. Si quieres otro modelo, pon aquí su id.

La clave queda **solo** en las propiedades de tu Apps Script: nunca viaja al navegador ni se sube a GitHub.
Si no configuras nada, la app funciona igual; simplemente el botón "Escanear" avisará que la IA está sin configurar.

<details>
<summary>Otros proveedores (opcional)</summary>

- **Gemini**: clave en https://aistudio.google.com/apikey → `GEMINI_API_KEY` con `AI_PROVIDER` = `gemini` (modelo: `GEMINI_MODEL`). Tiene nivel gratuito, pero en ese nivel Google puede usar lo que envías para mejorar sus productos.
- **Claude**: clave en https://console.anthropic.com → `ANTHROPIC_API_KEY` con `AI_PROVIDER` = `claude` (modelo: `CLAUDE_MODEL`).
</details>

### 4. Publicar el sitio
Hasta aquí todo fue en Google (la hoja, el Apps Script y el Client ID). Este paso es el de **tu lado**: dejar la página en internet y decirle a dónde llamar.

**4.1. Pega los dos valores en `js/config.js`**

Abre `js/config.js` y reemplaza los dos textos de ejemplo por lo que conseguiste antes:

| En `config.js` | Qué pegar ahí | De dónde salió |
|---|---|---|
| `GOOGLE_CLIENT_ID` | `123456789-abc...apps.googleusercontent.com` | Paso 2 (Google Cloud → Credenciales) |
| `API_URL` | `https://script.google.com/macros/s/AKfy.../exec` | Paso 1.7 (la URL de la implementación, termina en `/exec`) |

Queda así:

```js
window.APP_CONFIG = {
  GOOGLE_CLIENT_ID: '123456789-abc123.apps.googleusercontent.com',
  API_URL: 'https://script.google.com/macros/s/AKfycbx.../exec',
  CURRENCY: 'COP',
  LOCALE: 'es-CO',
};
```

Estos dos valores **no son secretos**: cualquiera puede verlos en el navegador. Quien protege tus datos es el Apps Script, que solo responde si el token de Google pertenece a `OWNER_EMAIL`.

**4.2. Sube los archivos a GitHub**

Tu página vive en un repositorio llamado exactamente `andrias01.github.io` (tu usuario + `.github.io`). Eso es lo que hace que la dirección sea `https://andrias01.github.io`.

- Si **nunca** lo has hecho: sigue `PUBLICAR.md`, que explica crear la cuenta, el repositorio y activar GitHub Pages desde el navegador.
- Si ya lo tienes creado y clonado en tu PC, desde esta carpeta:

```bash
git add .
git commit -m "Configurar finanzas"
git push
```

Lo importante es que `index.html` y `finanzas.html` queden en la **raíz** del repositorio, no dentro de una subcarpeta.

**4.3. Entra y prueba**

Espera 1–3 minutos (GitHub tarda un poco en publicar) y abre `https://andrias01.github.io/finanzas.html`. Pulsa el botón de Google e inicia sesión con el correo que pusiste en `OWNER_EMAIL`.

Si quieres ver cómo se ve antes de configurar nada: `https://andrias01.github.io/finanzas.html?demo=1` usa datos de ejemplo y no guarda nada.

**Si algo falla:**

| Qué ves | Causa casi siempre |
|---|---|
| El botón de Google no aparece o da error de origen | En el Client ID falta `https://andrias01.github.io` en **Orígenes de JavaScript autorizados** |
| `unauthorized` | El correo con el que entraste no es el de `OWNER_EMAIL`, o `CLIENT_ID` en Apps Script no coincide con el de `config.js` |
| Carga pero no trae datos | `API_URL` mal pegada (debe terminar en `/exec`) o la implementación no quedó como "Cualquier usuario" |
| Cambiaste `Code.gs` y no pasa nada | Falta volver a implementar: ver "Actualizar el backend" abajo |

### 5. Icono e instalación en el celular
Ya viene listo: `finanzas.html` trae el icono de pestaña (`img/favicon.svg`) y un `manifest.webmanifest` que la vuelve instalable.

- **Android (Chrome)**: abre `finanzas.html` → menú ⋮ → **Instalar aplicación** / **Agregar a pantalla principal**. Queda con icono propio y abre sin barra del navegador.
- **iPhone (Safari)**: botón **Compartir** → **Agregar a pantalla de inicio**.

Para cambiar el icono reemplaza los archivos de `img/` conservando los nombres y tamaños: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180×180), `icon-192.png` e `icon-512.png`. Los PNG deben ser cuadrados y sin transparencia; Android recorta un círculo del centro, así que deja margen en los bordes.

### Actualizar el backend
Si cambias `Code.gs` o `FinCalc.gs`: **Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar**. Así la URL `/exec` no cambia.
Si vienes de la versión 1, vuelve a ejecutar `setup` una vez.

## Seguridad: qué protege y qué no
- ✅ Solo un ID token válido de Google, emitido para tu Client ID y con tu correo verificado, obtiene datos.
- ✅ Los textos se limpian para que no se inyecten fórmulas en la hoja.
- ✅ `finanzas.html` lleva `noindex` para que los buscadores no la indexen.
- ⚠️ El token se guarda en `sessionStorage` (se borra al cerrar la pestaña) y dura ~1 hora; luego pide login otra vez.
