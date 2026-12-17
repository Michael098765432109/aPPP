const CACHE_VERSION = "para-alexandra-v9";
const CACHE_NAME = `${CACHE_VERSION}-static`;
const VIDEO_CACHE = "videos-v1";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./logo.png",
  "./icons/favicon-16.png",
  "./icons/favicon-32.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-192-maskable.png",
  "./icons/icon-512-maskable.png",
  "./assets/css/tokens.css",
  "./assets/css/base.css",
  "./assets/css/hub.css",
  "./assets/js/hub.js",
  "./assets/js/register-sw.js",
  "./assets/audio/hasta-ese-entonces.mp3",
  "./packages/audio/shared-music.js",
  "./apps/1-arbol-alexandra/index.html",
  "./apps/2-regalos-alexandra/index.html",
  "./apps/3-galaxia-corazon-alexandra/index.html",
  "./apps/4-universo-3d-alexandra/index.html",
  "./apps/5-historia-huella-alexandra/index.html",
  "./apps/cartas/index.html",
  "./apps/cartas/assets/css/cartas.css",
  "./apps/cartas/assets/js/cartas.js",
  "./apps/musica/index.html",
  "./apps/musica/assets/css/musica.css",
  "./apps/musica/assets/js/musica.js",
  "./apps/galeria/index.html",
  "./apps/galeria/assets/css/galeria.css",
  "./apps/galeria/assets/js/galeria.js",
  "./apps/videos/index.html",
  "./react/public/assets-videos-list.js",
  "./react/public/assets-offline-videos.js",
  "./react/public/apps/videos.css"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key !== VIDEO_CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function createVideoRangeResponse(response, rangeHeader) {
  return response.arrayBuffer().then((body) => {
    const size = body.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader || "");
    if (!match || size === 0) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" }
      });
    }

    let start;
    let end;
    if (!match[1]) {
      const suffixLength = Number(match[2]);
      if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" }
        });
      }
      start = Math.max(size - suffixLength, 0);
      end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] ? Number(match[2]) : size - 1;
    }

    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || start >= size || start > end) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" }
      });
    }

    end = Math.min(end, size - 1);
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Content-Type": response.headers.get("Content-Type") || "video/mp4"
    });
    return new Response(body.slice(start, end + 1), { status: 206, headers });
  });
}

function unavailableVideoResponse() {
  return new Response("Este video no está disponible sin conexión. Conéctate para descargarlo.", {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8"
    }
  });
}

async function handleVideoRequest(request) {
  const cache = await caches.open(VIDEO_CACHE);
  const cacheRequest = new Request(request.url, { method: "GET" });
  const cached = await cache.match(cacheRequest);

  if (cached && cached.status === 200) {
    if (request.headers.has("range")) {
      return createVideoRangeResponse(cached, request.headers.get("range"));
    }
    return cached;
  }

  try {
    return await fetch(request);
  } catch {
    return unavailableVideoResponse();
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin === self.location.origin &&
    requestUrl.pathname.startsWith("/react/public/videos/")) {
    event.respondWith(handleVideoRequest(event.request));
    return;
  }

  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok && response.status !== 206 && requestUrl.origin === self.location.origin) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }).catch(() =>
      caches.match(event.request).then((cached) =>
        cached || caches.match("./index.html")
      )
    )
  );
});
