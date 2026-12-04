# Dulce Balance

App web (PWA) para administrar una repostería: recetas y costos, precios, cotizaciones con PDF, pedidos, agenda, inventario y reportes.

- Es un sitio estático: `index.html` + `core/` (lógica) + `ui/` (interfaz Preact + htm) + `lib/` (librerías incluidas, sin CDN).
- Instalable en el teléfono (manifest + service worker) y funciona sin internet después de la primera visita.
- Los datos se guardan sólo en el navegador de cada dispositivo (IndexedDB). Usa **Configuración → Exportar respaldo** para respaldarlos o pasarlos a otro dispositivo.

## Pruebas

```
node tests/core.test.js
```
