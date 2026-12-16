# Portafolio + aplicaciones privadas (finanzas y recetario)

## Arquitectura

```
usuario.github.io (GitHub Pages, público)
├── index.html        → Portafolio: sobre mí, experiencia, educación, habilidades, proyectos
├── finanzas.html     → Login con Google → panel de finanzas      (solo el dueño)
├── cocina.html       → Login con Google → recetario de la semana (el dueño + COCINA_EMAILS)
└── js/config.js      → Client ID de Google + URL del Apps Script (no son secretos)

        │  POST { action, payload, token }   (token = ID token de Google)
        ▼
Google Apps Script (Web App)  →  verifica el token con Google: firma, expiración,
        │                         audiencia (tu Client ID) y que el correo esté
        │                         autorizado. Las acciones de finanzas exigen
        │                         además que sea el correo del dueño.
        ▼
Una sola Google Sheet privada (solo en tu Drive)
        ├── finanzas:  Movimientos, CentrosCosto, Cuentas, MetasAhorro, Prestamos, MovItems, Config
        └── recetario: Recetas, RecetaIng, Menu, Despensa, Mercado, CocinaConfig
```

- El repositorio solo tiene código. **Ningún dato tuyo queda en GitHub.**
- Las dos apps comparten el mismo Apps Script, la misma hoja de cálculo y el mismo Client ID: una sola instalación.
- Cualquiera puede abrir las páginas, pero sin una cuenta autorizada el backend responde `unauthorized` y no entrega nada.

## Módulos de la app de finanzas
- **Inicio**: resumen del mes (ingresos, gastos, ahorro, disponible), alertas, topes por centro, estado de tarjetas y próximos ahorros.
- **Movimientos**: lista por día con búsqueda y filtros (mes, tipo, centro, cuenta) y exportación a CSV (movimientos y desglose).
- **Indicadores**: día, 7/15/30 días, semana, mes, año o rango personalizado; comparación con el periodo anterior; ingresos y egresos por centro; topes; recomendaciones; comparar días, meses o años (A vs. B); y **en qué exactamente se va el dinero**, a partir del desglose de las facturas.
- **Tarjetas**: cupo, deuda, disponible, semáforo de uso, cuánto puedes gastar, próximo corte y pago, mejor día para comprar, intereses y cuotas pendientes. Las cuentas en dólares muestran su saldo en US$ con el equivalente en pesos y un botón para actualizar la tasa.
- **Traslados y retiros**: mueve dinero entre cuentas (débito → efectivo, efectivo → Nequi, pago de tarjeta, etc.). Según el canal (cajero, corresponsal, transferencia, consignación) calcula la comisión con las condiciones que configuraste en cada cuenta, incluidos los retiros gratis del mes, y la registra como gasto en "Comisiones bancarias". Cada cuenta muestra su saldo actual.
- **Préstamos**: cuánto pediste, con qué entidad, a cuántas cuotas y de cuánto, cada cuánto y qué día te cobran. Muestra el saldo que falta, el plan de cuotas completo (capital, interés y saldo de cada una), el costo total del crédito, cuánto se te va en cuotas este mes y en los próximos 30 días, y avisa cuando se acerca o se pasa un cobro. El botón **✓ Registrar cuota** guarda el pago como egreso y avanza el plan.
- **Ahorro**: metas con frecuencia, recordatorio y registro de aportes.
- **Ajustes**: centros de costo (crear, topes, ahorro), cuentas y tarjetas, preferencias, recordatorios y lector de facturas.
- **Demo**: abre `finanzas.html?demo=1` para probar todo con datos de ejemplo (no guarda nada).

### Al registrar un movimiento
- **Descripción con autocompletado**: mientras escribes se filtran las descripciones que ya usaste (ordenadas por frecuencia) y debajo dice si es una que ya existe o una nueva. Al elegir una sugerencia se propone el centro de costo que sueles usar con ella. Lo que escribas y no exista simplemente se guarda al dar **Guardar**, y queda disponible para la próxima vez.
- **Separador de miles**: el valor agrupa los miles mientras lo escribes (`1.234.567`). El punto que se escribe por costumbre se toma como separador de miles y la coma como decimal.
- **Desglose por ítems**: cada gasto o ingreso puede guardar su detalle línea por línea (producto, cantidad y valor). Al escanear una factura o un desprendible de nómina la IA lo llena solo; también se puede escribir a mano con **＋ Ítem**. **Usar suma** pone el total del desglose como valor del movimiento. Ese detalle alimenta el indicador "En qué exactamente se va el dinero".
- **Cuentas en dólares**: si el medio de pago es una cuenta en USD, el valor se escribe en dólares y debajo se ve el equivalente en pesos con la tasa aplicada. El libro siempre guarda pesos en `monto` (así los indicadores siguen siendo comparables) y además el valor original en `montoDivisa` y la `tasa` usada.

## Recetario de la semana (`cocina.html`)

Qué se come cada día de la semana (desayuno, almuerzo y cena), con el paso a paso de cada plato, y **qué hay que mercar** el mes que viene.

- **Semana**: los 7 días con sus tres comidas. Toca una comida vacía para elegir el plato; toca una ya puesta y se abre la receta con sus ingredientes y su paso a paso (quien esté cocinando la tiene ahí mismo en el celular).
  - **Armar la semana** la llena sola: no repite el mismo plato ni la misma proteína en días seguidos, no mete más de un par de sopas y prefiere lo que hace más tiempo no cocinas. Se puede aplicar solo a los días vacíos o a toda la semana.
  - **Almuerzo y cena de una sola olla**: al elegir el almuerzo viene marcado "también para la cena", así que se cocina una vez y la lista de mercado cuenta las dos comidas (4 porciones + 4 porciones = 8).
  - **Copiar semana anterior** para las semanas que se repiten, y un resumen abajo: comidas planeadas, platos distintos, horas de cocina y reparto de proteínas.
- **Recetas**: el recetario completo, con búsqueda por nombre, por etiqueta y **dentro del paso a paso** (busca "hogao" y salen todas las que lo usan). Cada receta guarda tipo, proteína, porciones que rinde, tiempo, dificultad, ingredientes y pasos; se crean y se editan desde la app.
  - En el detalle, los botones **− / ＋ porciones** reescalan todos los ingredientes al instante (de 4 a 6 personas, por ejemplo) y los pasos se van tachando al tocarlos.
- **Mercado**: elige el mes y la lista sale sola sumando los ingredientes de todo lo planeado. Agrupada por pasillo del supermercado (carnes, verduras, lácteos, granos, condimentos...), con la cantidad total ya convertida (1.250 g pasa a 1,25 kg) y diciendo para qué recetas es cada cosa.
  - Marca lo que vayas echando al carro y escribe el precio: se guarda solo y la próxima lista ya viene con el costo estimado.
  - **Copiar texto** (para mandarla por WhatsApp), **CSV** y **A mi correo**.
  - Lo que sale de las sobras del día anterior (el arroz del calentado, por ejemplo) se muestra aparte y **no se compra**.
- **Despensa**: lo que ya hay en casa se resta de la lista. Es opcional, pero evita volver a comprar el arroz que todavía tienes.
- **Ajustes**: personas en casa, si la cena es lo mismo del almuerzo, y el botón para cargar el recetario base.

### Recetario base
Un clic carga **33 platos caseros** calculados para 4 personas, cada uno con su paso a paso detallado (tiempos, fuego y cómo saber que ya está) y su lista de ingredientes con categoría de mercado:

- **10 desayunos**: arepa con quesito y chocolate, arroz con huevo y maduro, calentado paisa, huevos pericos, changua, caldo de costilla, arepa de chócolo, avena con banano, patacón con huevo y queso, fruta con yogur.
- **23 principales**: lentejas guisadas, frijoles antioqueños, chicharrón crocante, sopa de pollo, sopa de hueso, sancocho de gallina, ajiaco, arroz con pollo, pollo sudado, pollo al horno, costillas en BBQ con aguacate, cerdo asado con yuca y ají, carne asada, sudado de res, carne molida guisada, albóndigas, espagueti a la boloñesa, mojarra frita con arroz de coco, tilapia en leche de coco, garbanzos con costilla, sopa de lentejas, pasta con atún y arroz al wok.

Se puede volver a cargar sin miedo: las que ya tengas no se duplican. Y se editan o se borran como cualquier receta propia.

## Modelo de datos (Google Sheet)
| Hoja | Columnas |
|---|---|
| Movimientos | id, fecha, tipo (Ingreso/Gasto/Transferencia), centro, cuenta, monto, cuotas, descripcion, notas, metaId, prestamoId, prestamoTipo (Cuota/Abono), cuentaDestino, canal, refId, montoDivisa, tasa, creado |
| CentrosCosto | id, nombre, icono, color, topeMensual, esAhorro, activo, orden |
| Cuentas | id, nombre, tipo (Crédito/Débito/Efectivo), cupo, diaCorte, diaPago, tasaEA, cuotaManejo, color, activa, saldoInicial, comCajero, comCorresponsal, comTransferencia, comConsignacion, retirosGratisMes, moneda, tasaCambio, tasaFecha, tasaFuente |
| MovItems | id, movId, fecha, tipo, centro, cuenta, descripcion, cantidad, valor, origen |
| MetasAhorro | id, nombre, monto, frecuenciaDias, proximaFecha, objetivo, centro, cuenta, activa |
| Prestamos | id, nombre, entidad, tipo (Banco/Cooperativa/Fintech/Empresa/Familiar o amigo/Otro), monto, fechaDesembolso, cuotasTotal, valorCuota, periodicidadDias, primeraCuotaFecha, diaPago, tasaEA, seguro, cuotasPagadasPrevias, centro, cuenta, notas, activo, abonoReduce (Plazo/Cuota) |
| Config | moneda, locale, diasAviso, emailAlertas y los umbrales de las recomendaciones: limiteUso, usoTarjetaCritico, metaAhorro, metaAhorroBuena, maxGastoIngreso, subidaGastos, concentracionCentro, avisoTope, avisoCuotaIngreso, maxCuotaIngreso (todos en % entero) |
| Recetas | id, nombre, tipo (Desayuno/Principal/Acompañamiento/Postre/Bebida), proteina, porciones, tiempoMin, dificultad, icono, tags, pasos, tips, activa, creado |
| RecetaIng | id, recetaId, nombre, cantidad, unidad, categoria, nota, orden |
| Menu | id, fecha, comida (Desayuno/Almuerzo/Cena), recetaId, porciones, notas, creado |
| Despensa | id, nombre, cantidad, unidad, categoria, actualizado |
| Mercado | id, periodo (YYYY-MM), nombre, cantidad, unidad, categoria, precio, comprado, nota, creado |
| CocinaConfig | personas, cenaIgualAlmuerzo, moneda |

Del recetario: `pasos` guarda el paso a paso completo, **un paso por línea**. `RecetaIng.cantidad` es para las `porciones` que rinde esa receta y la app la escala sola según las porciones de cada día del menú. `Menu` tiene una fila por fecha y comida, así que el mismo plato puesto en almuerzo y en cena suma el doble de ingredientes en el mercado. `Mercado` es la lista guardada de cada mes: al volver a generarla se reusan los precios (como precio unitario) y las marcas de comprado. Las unidades se suman en gramos, mililitros o unidades (la libra son 500 g, 1 taza 240 ml, 1 cucharada 15 ml); la categoría `Sobras` nunca entra a la lista de compras.

`MovItems` guarda el desglose de cada factura: una fila por producto o concepto, con el centro, la cuenta y la fecha del movimiento al que pertenece (así los indicadores no tienen que cruzar hojas). Se reemplaza completo cada vez que guardas el movimiento y se borra solo cuando lo eliminas.

Cuentas en dólares: `moneda` = `USD`, `tasaCambio` = cuántos pesos vale 1 US$, y `tasaFecha`/`tasaFuente` dicen de cuándo y de dónde salió esa tasa. `saldoInicial` de esa cuenta va en dólares. El botón **🤖 Actualizar equivalente** consulta, en este orden: la TRM oficial de Colombia (datos.gov.co), una tasa de mercado y, si ninguna responde, la IA que tengas configurada.

Cómo se calculan los préstamos: amortización francesa (cuota fija). El formulario solo pregunta lo que viene en el papel del banco — cuánto te desembolsaron, cuándo, a cuántas cuotas, cada cuánto, qué día del mes te cobran y la tasa — y **deduce todo lo demás**.

**La tasa y el valor de la cuota hacen cosas distintas y conviene llenar las dos:**

- La **tasa** reparte cada cuota entre intereses y capital.
- El **valor de la cuota** dice cuánto pagas. Es el **total del extracto, con el seguro ya incluido**.

No se contradicen. Y hace falta poder escribir la cuota porque casi todos los bancos **causan los intereses por días reales** (un mes de 31 días cuesta más que uno de 30), mientras que la amortización de libro usa periodos parejos. Para un crédito real de $2.000.000 al 23,87 % E.A. a 48 cuotas, el banco cobra $66.390 y la fórmula da $65.737: la app muestra lo que dice tu extracto y te explica la diferencia en vez de disimularla.

Si dejas la cuota en 0, se calcula con la tasa. Si dejas la tasa en 0, la app **deduce la tasa** a partir de lo que pediste, la cuota y el número de cuotas, y la muestra como "deducida de tu cuota".

La tasa se puede escribir **anual o mensual**: los bancos suelen imprimir las dos (23,87 % E.A. ≈ 1,80 % E.M.) y la app convierte una en otra mientras escribes. Se guarda siempre la anual.

Lo que se deduce solo, a partir de la fecha de desembolso y del día de cobro:

| | Cómo sale |
|---|---|
| `primeraCuotaFecha` | La primera fecha de cobro que cae en o después de `fechaDesembolso + periodicidadDias`. Desembolso el 16 de julio con cobro el día 16 → primera cuota el 16 de agosto. En los planes mensuales, si el mes es más corto que el día de cobro, se cobra el último día. |
| `cuotasPagadasPrevias` | Las cuotas que ya se cobraron entre el desembolso y hoy, menos las que ya registraste en la app (si no, se contarían dos veces). Por eso puedes registrar un préstamo que empezaste hace meses sin meter una por una las cuotas viejas. **Una cuota que vence hoy no cuenta como pagada**, que es justo lo que dice tu extracto. La casilla **«Estoy al día»** lo desactiva: con ella apagada esas cuotas salen como atrasadas. |

De ahí en adelante, cada cuota que registras queda como un movimiento con `prestamoId`, y es eso lo que hace avanzar el plan. `seguro` es lo que te suman a cada cuota aparte del capital y los intereses.

#### Cómo copiar un extracto

Con un extracto de Bancolombia delante, esto es lo que va en cada campo:

| Extracto | Campo |
|---|---|
| FECHA DE DESEMBOLSO `7/16/2026` | ¿Cuándo empezó el préstamo? |
| VALOR INICIAL `2.000.000` | ¿Cuánto te desembolsaron? |
| TASA DE INTERÉS E.A. `23,87` | Tasa efectiva anual |
| SEGURO VIDA `3.160` | Seguro o administración por cuota |
| TOTAL de la cuota a pagar `66.390` | ¿Cuánto te cobran en total cada cuota? (ya incluye el seguro) |
| El día del mes en que te cobran | ¿Qué día del mes te cobran? |

Con eso la app reproduce el extracto línea por línea. Sobre el ejemplo de arriba, con la cuota 5 recién facturada:

| | App | Extracto |
|---|---|---|
| Interés corriente | 33.983 | 33.990 |
| Abono a capital | 29.247 | 29.240 |
| Saldo de capital | 1.888.092 | 1.888.313 |

Los pesos de diferencia son la causación diaria del banco. No se replican a propósito: afinar eso ensuciaría el cálculo para ganar menos de un 0,02 %.

### Pagar y abonar

Las cuotas y los abonos se pagan desde **cualquier cuenta: débito, efectivo o tarjeta de crédito**. Si pagas con tarjeta, la app te avisa de que la deuda no desaparece sino que se mueve al cupo de la tarjeta, que casi siempre cobra más interés.

Hay dos clases de pago, y es la columna `prestamoTipo` la que las distingue:

| | Qué hace |
|---|---|
| **Cuota** | Avanza el plan una cuota. Es el pago normal del mes. Un movimiento con `prestamoId` y sin `prestamoTipo` cuenta como cuota (así siguen valiendo los que ya tenías registrados). |
| **Abono** | Abono extraordinario **a capital**. No avanza el contador de cuotas: baja el saldo y recalcula el plan. |

Qué pasa con un abono depende de `abonoReduce`, que configuras por préstamo porque cada entidad lo hace distinto:

- **Plazo** (por defecto): la cuota sigue igual y pagas menos cuotas. Es lo que más intereses ahorra.
- **Cuota**: el plazo sigue igual y la cuota baja.

Antes de guardar un abono la app te dice cuánto quedarías debiendo, cuántos intereses te ahorras y en qué fecha terminarías de pagar.

Cómo se calculan las tarjetas: una compra entra al corte siguiente y se paga en la fecha de pago de ese corte. Con 2 o más cuotas se aplica la tasa E.A. convertida a mensual (cuota fija). Se asume que pagas cada cuota a tiempo. "Puedes gastar hasta" es lo menor entre el cupo disponible, el uso sano del cupo y tu flujo libre del mes.

### Preferencias y recomendaciones

Los umbrales con los que la app decide qué aconsejarte **no están quemados en el código**: se editan en **Ajustes → Preferencias y recomendaciones** y se guardan en la hoja `Config`. Son cuánto esperas ahorrar, cuánto puedes gastar de lo que ganas, cuánto pueden subir tus gastos de un periodo a otro, cuánta concentración aceptas en un solo centro de costo, a qué porcentaje de un tope te aviso, el uso sano y el uso crítico del cupo de las tarjetas, y cuánto pueden pesar las cuotas de tus préstamos sobre tus ingresos.

Los valores por defecto viven en un solo sitio, `FinCalc.UMBRALES` (`js/fin-calc.js`), y de ahí los toman la app, la hoja y el correo diario, para que los tres digan siempre lo mismo. El botón **Restablecer recomendados** vuelve a esos valores, y la pantalla no te deja guardar combinaciones incoherentes (por ejemplo un uso crítico del cupo por debajo del uso sano).

## Instalación (unos 20 minutos)

### 1. Hoja de cálculo + Apps Script
1. Crea una Google Sheet nueva (ej. "Finanzas personales").
2. Menú **Extensiones → Apps Script**.
3. **Borra el archivo `Código.gs`** que viene por defecto: pasa el mouse sobre él en la
   lista de la izquierda → menú **⋮** → **Eliminar**.

   > ⚠️ Esto no es opcional. Todos los archivos comparten un único ámbito global, así que
   > si dejas el `Código.gs` viejo junto a los nuevos, el proyecto entero falla al
   > arrancar con `SyntaxError: Identifier 'ENTITIES' has already been declared`.

4. Crea un archivo por cada uno de los de abajo con **＋ → Secuencia de comandos** y pega
   su contenido. El nombre debe ser el mismo **sin la extensión** (`Code`, `Modelo`,
   `Sanitize`, …). El orden en el editor da igual.

   | Archivo | ¿Obligatorio? | Qué hace |
   |---|---|---|
   | `Code` | sí | recibe las peticiones de la web y revisa quién entra |
   | `Modelo` | sí | las hojas y columnas que se van a crear |
   | `Sanitize` | sí | revisa y limpia todo lo que entra |
   | `Schema` | sí | `setup()`, columnas automáticas y `diagnostico()` |
   | `Datos` | sí | leer y escribir en la hoja |
   | `Servicios` | sí | lector de facturas con IA y tasa del dólar |
   | `Alertas` | sí | el correo de recordatorios |
   | `FinCalc` | sí | los cálculos (copia exacta de `js/fin-calc.js`) |
   | `Cocina` | no | el recetario. Si no lo pones, finanzas funciona igual |

   > ¿Prefieres no copiar y pegar nueve archivos? Con `clasp` es un solo comando.
   > Está explicado en `apps-script/LEEME.md`.

5. **Configuración del proyecto (⚙️)**: en Zona horaria elige `(GMT-05:00) Bogotá`. Abajo, en **Propiedades del script**, agrega:
   - `OWNER_EMAIL` = tu correo de Google (el único que entra a finanzas)
   - `CLIENT_ID` = lo obtienes en el paso 2
   - `COCINA_EMAILS` = los otros correos que pueden usar el recetario, separados por coma (ej. `alzateana1993@gmail.com`). Déjalo vacío si vas a ser el único.
   - (opcional, lector de facturas) `AI_PROVIDER` = `openai` y `OPENAI_API_KEY` = tu clave (paso 3)
6. En el editor elige la función `setup` y pulsa **Ejecutar**. Acepta los permisos (hoja de cálculo, conexiones externas, enviar correo y activadores). Se crean las hojas de las dos apps, los centros de costo iniciales y el recordatorio diario de las 7 a.m. Al terminar, **Ver → Registros** muestra un diagnóstico con lo que falte.
7. **Implementar → Nueva implementación → Tipo: Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario** (la seguridad la hace la verificación del token de Google)
   - Copia la URL que termina en `/exec`.

> **¿Algo no cuadra más adelante?** Elige la función `diagnostico` y pulsa **Ejecutar**:
> en **Ver → Registros** te dice exactamente qué propiedad, hoja, columna, archivo o
> activador falta, sin tocar tus datos.

### 2. Client ID de Google (gratis)
1. https://console.cloud.google.com/ → crea un proyecto.
2. **APIs y servicios → Pantalla de consentimiento de OAuth**: tipo Externo, nombre de la app y tu correo. En **Usuarios de prueba** agrégate tú **y también cada correo que vaya a usar el recetario** (los mismos de `COCINA_EMAILS`). Si falta ahí, Google no deja iniciar sesión aunque el Apps Script lo tenga autorizado.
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

Espera 1–3 minutos (GitHub tarda un poco en publicar) y abre:

- `https://andrias01.github.io/finanzas.html` → inicia sesión con el correo de `OWNER_EMAIL`.
- `https://andrias01.github.io/cocina.html` → el recetario; entra el dueño o cualquier correo de `COCINA_EMAILS`. La primera vez te ofrece cargar el recetario base.

Si quieres ver cómo se ven las finanzas antes de configurar nada: `https://andrias01.github.io/finanzas.html?demo=1` usa datos de ejemplo y no guarda nada.

**Si algo falla:**

| Qué ves | Causa casi siempre |
|---|---|
| El botón de Google no aparece o da error de origen | En el Client ID falta `https://andrias01.github.io` en **Orígenes de JavaScript autorizados** |
| `unauthorized` en finanzas | El correo con el que entraste no es el de `OWNER_EMAIL`, o `CLIENT_ID` en Apps Script no coincide con el de `config.js`. Los correos de `COCINA_EMAILS` **no** entran a finanzas: es a propósito |
| `unauthorized` en el recetario | Ese correo no está en `COCINA_EMAILS` (sepáralos con coma) |
| Google no deja iniciar sesión a la otra persona | Falta agregar su correo en **Usuarios de prueba** de la pantalla de consentimiento de OAuth (paso 2) |
| El recetario dice que el backend no lo tiene | Falta el archivo `Cocina.gs` en el Apps Script, o volver a implementar |
| Carga pero no trae datos | `API_URL` mal pegada (debe terminar en `/exec`) o la implementación no quedó como "Cualquier usuario" |
| Cambiaste un archivo del backend y no pasa nada | Falta volver a implementar: ver "Actualizar el backend" abajo |
| Dice "Ejecuta setup() primero" | Ejecuta `setup` una vez desde el editor de Apps Script |
| `SyntaxError: Identifier 'ENTITIES' has already been declared` | Quedó el `Código.gs` viejo junto a los archivos nuevos. Bórralo (⋮ → Eliminar). Pasa lo mismo si pegaste el contenido de un archivo en dos sitios |
| Cualquier otra cosa rara | Ejecuta la función `diagnostico` en el editor y mira **Ver → Registros**: dice qué falta |

### 5. Icono e instalación en el celular
Ya viene listo: cada app trae su icono de pestaña (`img/favicon.svg` y `img/cocina.svg`) y su manifest (`manifest.webmanifest` y `cocina.webmanifest`), así que las dos se instalan por separado.

- **Android (Chrome)**: abre `finanzas.html` o `cocina.html` → menú ⋮ → **Instalar aplicación** / **Agregar a pantalla principal**. Queda con icono propio y abre sin barra del navegador.
- **iPhone (Safari)**: botón **Compartir** → **Agregar a pantalla de inicio**.

Para la otra persona lo más cómodo es mandarle el enlace de `cocina.html` y que lo instale así: le queda como una app más en el celular.

Para cambiar el icono reemplaza los archivos de `img/` conservando los nombres y tamaños: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180×180), `icon-192.png` e `icon-512.png`. Los PNG deben ser cuadrados y sin transparencia; Android recorta un círculo del centro, así que deja margen en los bordes.

### Actualizar el backend
Si cambias cualquier archivo de `apps-script/`: pégalo en el editor y haz **Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar**. Así la URL `/exec` no cambia. Eso es todo: **las hojas y columnas nuevas se crean solas**.

La primera petición después de actualizar compara `SCHEMA_VERSION` (en `Modelo.gs`) con lo guardado en las propiedades del script y, si cambió, crea las hojas que falten y agrega al final las columnas nuevas de las que ya existen (nunca mueve ni borra las que tienes). Después solo cuesta leer una propiedad. Si llegas a agregar columnas a `ENTITIES`, súbele el número a `SCHEMA_VERSION` y se repite el proceso.

Solo necesitas ejecutar `setup` a mano la primera vez que instalas (crea además los centros de costo iniciales y el recordatorio diario) o si vienes de la versión 1. Si algo no funciona, ejecuta `diagnostico`.

**Si vienes de la versión con un solo `Code.gs`**: ese archivo se dividió en siete
(`Modelo`, `Sanitize`, `Schema`, `Datos`, `Servicios`, `Alertas` y `Code`). Reemplaza el
contenido de `Code.gs` por el nuevo y crea los otros seis; `FinCalc` y `Cocina` no cambian.
Tus datos no se tocan: el esquema es el mismo. Después vuelve a implementar.

**Si ya tenías finanzas funcionando y ahora quieres el recetario**: pega `Cocina.gs` como un archivo más, agrega la propiedad `COCINA_EMAILS`, vuelve a implementar y listo. Las hojas del recetario se crean solas en la siguiente petición (`SCHEMA_VERSION` ya va en `6`) y tus datos de finanzas no se tocan.

**Si ya la tenías y actualizas a la versión con préstamos**: solo vuelve a implementar. La hoja `Prestamos` y la columna `prestamoId` de `Movimientos` se crean solas en la siguiente petición; tus movimientos quedan intactos.

**Si actualizas a la versión con abonos a capital**: igual, solo vuelve a implementar. Las columnas `prestamoTipo` (en `Movimientos`) y `abonoReduce` (en `Prestamos`) se crean solas con la migración v7, y las filas que ya tenías quedan como estaban: un pago sin `prestamoTipo` sigue contando como cuota y un préstamo sin `abonoReduce` acorta el plazo. No hay que ejecutar `setup()`.

## Seguridad: qué protege y qué no
- ✅ Solo un ID token válido de Google, emitido para tu Client ID y con un correo verificado de la lista de autorizados, obtiene datos.
- ✅ **Las dos apps están separadas por permisos**: los correos de `COCINA_EMAILS` solo pueden usar las acciones del recetario; si intentan cualquier acción de finanzas el backend responde `unauthorized` sin leer la hoja. Y el recetario tampoco puede escribir en las hojas de finanzas: solo acepta sus propias entidades.
- ✅ El botón "A mi correo" del mercado envía únicamente al correo de quien está usando la app, no a uno escrito a mano.
- ✅ Los textos se limpian para que no se inyecten fórmulas en la hoja.
- ✅ `finanzas.html` y `cocina.html` llevan `noindex` para que los buscadores no las indexen.
- ⚠️ Las dos personas comparten el mismo recetario, el mismo menú y la misma lista de mercado (es el punto: es la comida de la casa). Cualquiera de las dos puede editar o borrar recetas.
- ⚠️ El token se guarda en `sessionStorage` (se borra al cerrar la pestaña) y dura ~1 hora; luego pide login otra vez.
