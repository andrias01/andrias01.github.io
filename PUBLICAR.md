# Cómo publicar tu portafolio en GitHub Pages (paso a paso)

Al final tendrás tu página en `https://TU-USUARIO.github.io`.

## 1. Crear la cuenta de GitHub (si no tienes)
1. Entra a https://github.com/signup y crea tu cuenta.
2. Elige bien tu **nombre de usuario**: será parte de la dirección de tu página.

## 2. Crear el repositorio
1. Entra a https://github.com/new
2. En **Repository name** escribe exactamente: `TU-USUARIO.github.io`
   (por ejemplo, si tu usuario es `andrias01`, escribe `andrias01.github.io`).
3. Déjalo en **Public**. Con una cuenta gratuita, GitHub Pages solo funciona con repositorios públicos.
   Esto no es un problema: el repositorio solo tiene código, tus finanzas quedan en tu Google Sheet.
4. Marca **Add a README file** y pulsa **Create repository**.

## 3. Subir los archivos (opción fácil, desde el navegador)
1. En tu repositorio pulsa **Add file → Upload files**.
2. Abre en el Explorador de Windows la carpeta
   `C:\Users\andre\Documents\Aplicacion de mi vida\Portafolio`
3. Selecciona **todo lo que hay dentro** (Ctrl + A): `index.html`, `finanzas.html`, `cocina.html`,
   los `.webmanifest`, `README.md`, `PUBLICAR.md` y las carpetas `css`, `js`, `img` y `apps-script`.
   Arrástralo a la página de GitHub.
   Importante: arrastra el contenido, no la carpeta "Portafolio" entera, para que `index.html` quede en la raíz.
4. Abajo, en **Commit changes**, escribe "Primera versión del portafolio" y pulsa **Commit changes**.
   Si GitHub pregunta por el README, acepta reemplazarlo.

## 4. Activar GitHub Pages
1. En el repositorio ve a **Settings → Pages** (menú de la izquierda).
2. En **Build and deployment → Source** elige **Deploy from a branch**.
3. En **Branch** elige `main` y la carpeta `/ (root)`, y pulsa **Save**.
4. Espera 1 a 3 minutos y abre `https://TU-USUARIO.github.io`.
   Arriba en esa misma pantalla aparece el enlace cuando esté listo.

## 5. Personalizar tu hoja de vida
- Edita `js/cv-data.js` con tu nombre, experiencia, estudios, habilidades y enlaces.
- Para editar en GitHub: abre el archivo, pulsa el lápiz ✏️, cambia el texto y pulsa **Commit changes**.
  La página se actualiza sola en un minuto.
- Si quieres foto: sube una imagen (ej. `img/foto.jpg`) y pon `foto: 'img/foto.jpg'` en `cv-data.js`.

## 6. Activar las apps privadas (finanzas y recetario)
Sigue la sección **Instalación** del `README.md` (Google Sheet + Apps Script + Client ID).
Las dos apps usan la misma hoja y el mismo Apps Script, así que se instalan de una sola vez:
`finanzas.html` queda solo para ti y `cocina.html` (el recetario de la semana) también para los
correos que pongas en la propiedad `COCINA_EMAILS`.
En el Client ID de Google, en **Orígenes de JavaScript autorizados**, pon `https://TU-USUARIO.github.io`.
Luego pega tus dos valores en `js/config.js` y súbelo de nuevo.
Si quieres el lector de facturas con foto, agrega también `AI_PROVIDER` = `openai` y tu `OPENAI_API_KEY`
en las Propiedades del script (paso 3 del `README.md`).

## Más adelante: trabajar con Git desde tu PC (opcional)
Cuando te sientas cómodo, instala **GitHub Desktop** (https://desktop.github.com), usa
**File → Clone repository** para traer tu repositorio a tu PC, copia allí los archivos y
publica cambios con **Commit** y **Push**. Así no tienes que subir archivos a mano.
