importScripts('/assets-videos-list.js');

// Sube esta versión manualmente cada vez que publiques cambios.
const CACHE_VERSION = 'v11';
const CACHE_NAME = `para-alexandra-${CACHE_VERSION}`;
const VIDEO_CACHE = 'videos-v1';
const VIDEO_POSTERS = (self.VIDEOS || []).map((video) => video.poster).filter(Boolean);

const PRECACHE_URLS = [
  './',
  './index.html',
  './sw.js',
  './assets-register-sw.js',
  './assets-videos-list.js',
  './assets-offline-videos.js',
  './assets-music.js',
  './favicon.ico',
  './logo.png',
  './manifest.webmanifest',
  '/audio/hasta-ese-entonces.mp3',
  '/icons/favicon-16.png',
  '/icons/favicon-32.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192-maskable.png',
  '/icons/icon-192.png',
  '/icons/icon-512-maskable.png',
  '/icons/icon-512.png',
  '/img/01-luz-atardecer.jpg',
  '/img/02-luz-hora-dorada.jpg',
  '/img/03-calma-playa.jpg',
  '/img/04-noche-estrellas.jpg',
  '/img/05-noche-galaxia.jpg',
  '/img/06-noche-ciudad.jpg',
  '/img/07-noche-luces.jpg',
  '/img/08-detalle-flor.jpg',
  '/img/09-calma-oceano.jpg',
  '/img/aquella_tarde.jpeg',
  '/img/con_cariño_para_ti.jpeg',
  '/img/esa_tarde.jpeg',
  '/img/la_primera_vez.jpeg',
  '/img/momentos_juntos.jpeg',
  '/img/tus_ojos.jpeg',
  '/img/una_sonrisa_tuya.jpeg',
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
  './apps/videos/index.html',
  './apps/videos.css',
  ...VIDEO_POSTERS,
  './apps/musica/assets/js/musica.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key !== VIDEO_CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'ALEXANDRA_SW_ACTIVATED', version: CACHE_VERSION });
        });
      })
  );
});

async function createRangeResponse(response, rangeHeader) {
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader || '');
  if (!match || size === 0) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' }
    });
  }

  let start = Number(match[1]);
  let end = match[2] ? Number(match[2]) : size - 1;
  if (!match[1]) {
    const suffixLength = end;
    if (!suffixLength) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' }
      });
    }
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' }
    });
  }

  end = Math.min(end, size - 1);
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  headers.delete('Content-Range');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers });
}

async function handleRangeRequest(request) {
  const rangeHeader = request.headers.get('range');
  if (request.headers.has('if-range') || !/^bytes=(?:\d+-\d*|-\d+)$/i.test(rangeHeader || '')) {
    return fetch(request);
  }

  const cache = await caches.open(CACHE_NAME);
  const cacheRequest = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheRequest);
  if (cached?.status === 200) return createRangeResponse(cached, rangeHeader);

  try {
    const response = await fetch(request);
    if (response.status === 206 || !response.ok || response.status !== 200) return response;
    try {
      await cache.put(cacheRequest, response.clone());
    } catch (error) {
      console.warn('No se pudo guardar la pista completa en caché:', error);
    }
    return createRangeResponse(response, rangeHeader);
  } catch (error) {
    if (cached?.status === 200) return createRangeResponse(cached, rangeHeader);
    throw error;
  }
}

function unavailableVideoResponse() {
  return new Response('Este video no está disponible sin conexión. Conéctate para descargarlo.', {
    status: 503,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8'
    }
  });
}

async function handleVideosListRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkRequest = new Request(request, { cache: 'no-cache' });
    const response = await fetch(networkRequest);
    if (response.status === 200) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function handleVideoRequest(request) {
  const cache = await caches.open(VIDEO_CACHE);
  const cacheRequest = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheRequest);

  if (cached?.status === 200) {
    if (request.headers.has('range')) {
      return createRangeResponse(cached, request.headers.get('range'));
    }
    return cached;
  }

  try {
    return await fetch(request);
  } catch (error) {
    return unavailableVideoResponse();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (new URL(request.url).pathname.startsWith('/videos/')) {
    event.respondWith(handleVideoRequest(request));
    return;
  }

  if (new URL(request.url).pathname === '/assets-videos-list.js') {
    event.respondWith(handleVideosListRequest(request));
    return;
  }

  if (request.headers.has('range')) {
    event.respondWith(handleRangeRequest(request));
    return;
  }

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.status !== 206) {
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
            );
          }
          return response;
        })
        .catch(async () =>
          (await caches.match(request, { cacheName: CACHE_NAME })) ||
          (await caches.match('./index.html', { cacheName: CACHE_NAME }))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request, { cacheName: CACHE_NAME }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.status !== 206) {
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
          );
        }
        return response;
      });
    })
  );
});
