# apps-script/ — el backend

Son archivos de Google Apps Script: **no se ejecutan en este repositorio**. Viven dentro
del proyecto de Apps Script que está unido a tu Google Sheet.

## Orden de responsabilidades

```
Modelo.gs      esquema de hojas y columnas (solo constantes)
   ↓
Sanitize.gs    saneado y validación — puro, sin APIs de Google (se prueba con Node)
   ↓
Schema.gs      setup(), migración automática, diagnostico()
   ↓
Datos.gs       acceso a la hoja: CRUD, desglose de facturas, configuración
   ↓
Servicios.gs   lector de facturas con IA, tasa de cambio del dólar
Alertas.gs     recordatorio diario por correo (usa FinCalc.gs)
   ↓
Code.gs        doPost: autenticación y enrutamiento  ← punto de entrada

Cocina.gs      recetario semanal (OPCIONAL, se auto-registra)
FinCalc.gs     copia byte a byte de ../js/fin-calc.js — NO lo edites aquí
appsscript.json  manifiesto (zona horaria, permisos, web app)
```

## Cómo subirlos

**Opción A — a mano (sin instalar nada).** En el editor de Apps Script crea un archivo
por cada `.gs` con **＋ → Secuencia de comandos** y pega el contenido. El nombre debe
coincidir (sin la extensión). El orden en el editor **no importa**: Apps Script comparte
un único ámbito global y nada se ejecuta al cargar.

**Opción B — con clasp (recomendada si vas a tocar el backend seguido).**

```bash
npm install -g @google/clasp
clasp login
# dentro de la hoja: Extensiones → Apps Script → Configuración del proyecto → ID
clasp clone <SCRIPT_ID> --rootDir apps-script
clasp push        # sube todos los .gs y appsscript.json de golpe
```

`clasp clone` crea `.clasp.json` con tu `scriptId`; está en `.gitignore` a propósito.
Si `clasp push` se queja del manifiesto, activa **Mostrar el archivo appsscript.json**
en Configuración del proyecto.

## Después de cualquier cambio

**Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar.**
Sin eso la URL `/exec` sigue sirviendo el código viejo. La URL no cambia.

Las hojas y columnas nuevas **se crean solas** en la siguiente petición (si subiste
`SCHEMA_VERSION` en `Modelo.gs`). `setup()` solo hace falta la primera vez.

## ¿Algo no funciona?

Ejecuta `diagnostico()` desde el editor y mira el registro (Ver → Registros): dice qué
propiedad, hoja, columna, módulo o activador falta.
