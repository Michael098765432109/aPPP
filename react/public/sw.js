// Sube esta versión manualmente cada vez que publiques cambios.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `para-alexandra-${CACHE_VERSION}`;

const PRECACHE_URLS = [
  './',
  './index.html',
  './cartas.html',
  './galeria.html',
  './musica.html',
  './manifest.webmanifest',
  './sw.js',
  './favicon.ico',
  './logo.png',
  './icons/favicon-16.png',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png',
  './img/01-luz-atardecer.jpg',
  './img/02-luz-hora-dorada.jpg',
  './img/03-calma-playa.jpg',
  './img/04-noche-estrellas.jpg',
  './img/05-noche-galaxia.jpg',
  './img/06-noche-ciudad.jpg',
  './img/07-noche-luces.jpg',
  './img/08-detalle-flor.jpg',
  './img/09-calma-oceano.jpg',
  './audio/hasta-ese-entonces.mp3',
  './packages/audio/shared-music.js',
  './apps/tokens.css',
  './apps/base.css',
  './apps/cartas.css',
  './apps/musica.css',
  './apps/galeria.css',
  './apps/romantic-extras.css',
  './apps/1-arbol-alexandra/index.html',
  './apps/2-regalos-alexandra/index.html',
  './apps/3-galaxia-corazon-alexandra/index.html',
  './apps/4-universo-3d-alexandra/index.html',
  './apps/5-historia-huella-alexandra/index.html',
  './apps/cartas/index.html',
  './apps/musica/index.html',
  './apps/galeria/index.html',
  './apps/musica/assets/js/musica.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    }))
  );
});
