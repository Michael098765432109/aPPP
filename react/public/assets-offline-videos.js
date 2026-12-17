(() => {
  const VIDEO_CACHE = 'videos-v1';
  const videos = Array.isArray(window.VIDEOS) ? window.VIDEOS : [];
  const statuses = new Map(videos.map((video) => [video.src, { status: 'pending', progress: 0 }]));
  let activeDownload = null;
  let activeController = null;
  let connectionLost = !navigator.onLine;
  let autoScheduled = false;
  let persistRequested = false;

  function publish(type, detail) {
    window.dispatchEvent(new CustomEvent(`alexandra-video-${type}`, { detail }));
  }

  function setStatus(src, status, extra = {}) {
    const value = { status, progress: status === 'ready' ? 100 : 0, ...extra };
    statuses.set(src, value);
    publish('status', { src, ...value });
  }

  function isSaveDataEnabled() {
    return Boolean(navigator.connection && navigator.connection.saveData);
  }

  function idle(callback) {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(callback, { timeout: 1500 });
    } else {
      window.setTimeout(callback, 350);
    }
  }

  async function getAvailableBytes() {
    if (!navigator.storage || typeof navigator.storage.estimate !== 'function') {
      return null;
    }
    const estimate = await navigator.storage.estimate();
    if (!Number.isFinite(estimate.quota) || !Number.isFinite(estimate.usage)) return null;
    return Math.max(0, estimate.quota - estimate.usage);
  }

  async function prepareStorage() {
    if (persistRequested) return;
    persistRequested = true;
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const persisted = await navigator.storage.persist();
      if (!persisted) {
        console.warn('El sistema no confirmó el almacenamiento persistente para los videos.');
      }
    }
  }

  async function initialize() {
    if (!('caches' in window)) {
      throw new Error('Este navegador no permite guardar videos para ver sin conexión.');
    }
    const cache = await caches.open(VIDEO_CACHE);
    const wanted = new Set(videos.map((video) => new URL(video.src, location.origin).href));
    const entries = await cache.keys();
    await Promise.all(entries
      .filter((request) => !wanted.has(request.url))
      .map((request) => cache.delete(request)));

    await Promise.all(videos.map(async (video) => {
      if (await cache.match(new URL(video.src, location.origin).href)) {
        setStatus(video.src, 'ready');
      }
    }));
  }

  async function downloadVideo(video) {
    const url = new URL(video.src, location.origin).href;
    const cache = await caches.open(VIDEO_CACHE);
    if (await cache.match(url)) {
      setStatus(video.src, 'ready');
      return;
    }
    if (!navigator.onLine || connectionLost) return;

    const availableBefore = await getAvailableBytes();
    activeController = new AbortController();
    setStatus(video.src, 'downloading', { progress: 0 });

    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: activeController.signal
    });
    if (response.status !== 200) {
      throw new Error(`El servidor respondió ${response.status} al descargar ${video.title}.`);
    }
    if (!response.body || typeof response.body.getReader !== 'function') {
      throw new Error(`El navegador no permite calcular el progreso de ${video.title}.`);
    }

    const contentLength = Number(response.headers.get('Content-Length'));
    const availableAfter = await getAvailableBytes();
    const available = availableAfter === null ? availableBefore : availableAfter;
    if (Number.isFinite(contentLength) && contentLength > 0 &&
      Number.isFinite(available) && contentLength > available) {
      await response.body.cancel();
      throw new Error(`No hay espacio suficiente para guardar ${video.title}.`);
    }

    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        const progress = Number.isFinite(contentLength) && contentLength > 0
          ? Math.min(99, Math.floor((loaded / contentLength) * 100))
          : 0;
        setStatus(video.src, 'downloading', { progress });
      }
    } finally {
      reader.releaseLock();
      activeController = null;
    }

    const blob = new Blob(chunks, { type: response.headers.get('Content-Type') || 'video/mp4' });
    const headers = new Headers({
      'Content-Type': blob.type || 'video/mp4',
      'Content-Length': String(blob.size)
    });
    await cache.put(url, new Response(blob, { status: 200, headers }));
    setStatus(video.src, 'ready');
  }

  async function runQueue() {
    if (isSaveDataEnabled()) {
      publish('paused', { reason: 'save-data' });
      return;
    }
    if (!navigator.onLine || connectionLost) return;

    await prepareStorage();
    for (const video of videos) {
      if (!navigator.onLine || connectionLost) break;
      try {
        await downloadVideo(video);
      } catch (error) {
        activeController = null;
        if (!navigator.onLine || connectionLost || error.name === 'AbortError') {
          connectionLost = true;
          setStatus(video.src, 'pending');
          break;
        }
        console.error(error);
        setStatus(video.src, 'error', { message: error.message });
      }
    }
  }

  function downloadAll() {
    if (activeDownload) return activeDownload;
    activeDownload = runQueue()
      .catch((error) => {
        console.error('No se pudieron preparar las descargas de video:', error);
        publish('error', { message: error.message });
      })
      .finally(() => {
        activeDownload = null;
      });
    return activeDownload;
  }

  function scheduleAutomaticDownload() {
    if (isSaveDataEnabled()) {
      publish('paused', { reason: 'save-data' });
      return;
    }
    if (autoScheduled || !navigator.onLine || connectionLost) return;
    autoScheduled = true;
    idle(() => {
      autoScheduled = false;
      downloadAll().catch((error) => console.error(error));
    });
  }

  window.addEventListener('offline', () => {
    connectionLost = true;
    if (activeController) activeController.abort();
  });
  window.addEventListener('online', () => {
    Promise.resolve(activeDownload).finally(() => {
      connectionLost = false;
      scheduleAutomaticDownload();
    });
  });
  if (navigator.connection && typeof navigator.connection.addEventListener === 'function') {
    navigator.connection.addEventListener('change', scheduleAutomaticDownload);
  }

  const ready = initialize();
  ready.then(() => {
    if (document.readyState === 'complete') {
      scheduleAutomaticDownload();
    } else {
      window.addEventListener('load', scheduleAutomaticDownload, { once: true });
    }
  }).catch((error) => {
    console.error('No se pudo preparar la caché de videos:', error);
    publish('error', { message: error.message });
  });

  window.OfflineVideos = {
    ready,
    downloadAll,
    getStatuses: () => Object.fromEntries(statuses),
    getStatus: (src) => statuses.get(src) || { status: 'pending', progress: 0 },
    cacheName: VIDEO_CACHE
  };
})();
