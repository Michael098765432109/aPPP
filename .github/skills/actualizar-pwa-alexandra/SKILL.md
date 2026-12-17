# Actualizar PWA Alexandra

## Videos sin conexión

La lista única de videos está en `react/public/assets-videos-list.js` y la usan
la página de videos y el descargador `assets-offline-videos.js`. Los archivos
completos se guardan en la caché separada `videos-v1`, que se conserva al
actualizar la caché principal. El service worker sirve los videos guardados y
genera respuestas `206` para solicitudes `Range`; los videos no forman parte
del precache de instalación.

La lista selecciona MP4 con AAC cuando el navegador puede reproducirlo; si no,
usa una versión MP4 con video H.264 y audio MP3 cuando el navegador admite ese
formato.
