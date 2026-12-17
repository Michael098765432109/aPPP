function loadOfflineVideoAssets() {
  if (window.OfflineVideos) return;
  const downloaderScript = document.createElement('script');
  downloaderScript.src = '/assets-offline-videos.js';
  downloaderScript.addEventListener('error', () => {
    console.error('No se pudo cargar el descargador de videos sin conexión.');
  }, { once: true });
  document.head.appendChild(downloaderScript);
}

if (Array.isArray(window.VIDEOS)) {
  loadOfflineVideoAssets();
} else {
  const videoListScript = document.createElement('script');
  videoListScript.src = '/assets-videos-list.js';
  videoListScript.addEventListener('load', loadOfflineVideoAssets, { once: true });
  videoListScript.addEventListener('error', () => {
    console.error('No se pudo cargar la lista de videos.');
  }, { once: true });
  document.head.appendChild(videoListScript);
}

if ('serviceWorker' in navigator) {
  const VERSION_KEY = 'alexandra-sw-version-applied';
  const FALLBACK_VERSION_PARAM = '__sw_version';
  let reloadStarted = false;
  let sessionStorageAvailable = true;

  function getAppliedVersion() {
    try {
      const version = sessionStorage.getItem(VERSION_KEY);
      if (version) return version;
    } catch (error) {
      sessionStorageAvailable = false;
      console.warn('No se pudo leer sessionStorage:', error);
    }

    return new URL(window.location.href).searchParams.get(FALLBACK_VERSION_PARAM);
  }

  function persistVersion(version) {
    let persisted = false;
    try {
      sessionStorage.setItem(VERSION_KEY, version);
      persisted = true;
    } catch (error) {
      sessionStorageAvailable = false;
      console.warn('No se pudo guardar la versión del service worker:', error);
    }

    if (persisted && sessionStorageAvailable) return true;

    try {
      const url = new URL(window.location.href);
      url.searchParams.set(FALLBACK_VERSION_PARAM, version);
      window.history.replaceState(window.history.state, '', url);
      return true;
    } catch (error) {
      console.error('No se pudo evitar una recarga repetida:', error);
      return false;
    }
  }

  function reloadForVersion(version) {
    if (typeof version !== 'string' || !version || reloadStarted) return;
    if (getAppliedVersion() === version) return;
    if (!persistVersion(version)) return;

    reloadStarted = true;
    window.location.reload();
  }

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'ALEXANDRA_SW_ACTIVATED') {
      reloadForVersion(event.data.version);
    }
  });

  async function registerServiceWorker() {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await registration.update();
    } catch (error) {
      console.error('No se pudo registrar el service worker:', error);
    }
  }

  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }
}
