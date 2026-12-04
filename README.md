# Dulce Balance

App web (PWA) para administrar una repostería: recetas y costos, precios, cotizaciones con PDF, pedidos, agenda, inventario y reportes.

- Es un sitio estático: `index.html` + `core/` (lógica) + `ui/` (interfaz Preact + htm) + `lib/` (librerías incluidas, sin CDN).
- Instalable en el teléfono (manifest + service worker) y funciona sin internet después de la primera visita.
- Los datos se guardan sólo en el navegador de cada dispositivo (IndexedDB). Usa **Configuración → Exportar respaldo** para respaldarlos o pasarlos a otro dispositivo.

## Pruebas

```
node tests/core.test.js
```

## Sincronización entre dispositivos (opcional)

Usa Firebase (plan gratuito Spark): inicio de sesión con Google o correo, y los datos de cada usuario en Firestore bajo `users/{uid}/docs`.

1. Crea un proyecto en https://console.firebase.google.com
2. Authentication → activa **Google** y **Correo electrónico/contraseña**; en Settings → Authorized domains agrega `dasfggl.github.io`.
3. Firestore Database → crea la base en modo producción y publica las reglas de `firestore.rules`.
4. Registra una app Web y pega su `firebaseConfig` en `firebase-config.js`.

Sin configuración, la app funciona sólo con datos locales. Pruebas de la lógica: `node tests/sync.test.js`.
