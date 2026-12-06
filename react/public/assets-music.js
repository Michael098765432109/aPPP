/* Reproductor compartido. La canción elegida se guarda en IndexedDB. */
(function () {
  if (window.AlexandraMusic) return;

  const DB_NAME = "para-alexandra-audio";
  const DB_VERSION = 1;
  const STORE = "tracks";
  const TRACK_KEY = "selected";
  const STATE_KEY = "alexandra-music-session";
  const DEFAULT_TRACK_PATH = "/audio/hasta-ese-entonces.mp3";
  let databasePromise;
  let initPromise = null;
  let sourceInitialized = false;
  let objectUrl = null;
  let defaultUrl = new URL(DEFAULT_TRACK_PATH, window.location.origin).href;
  let trackName = "Hasta ese entonces";
  let retryOnGesture = false;
  let activationAttempt = false;
  let desiredPlaying = true;
  let stateInitialized = false;
  let restoreState = null;
  let activationPrompt = null;
  let promptPending = false;
  let storageWarningShown = false;

  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0.38;

  function sourceKey() {
    return audio.currentSrc || audio.src || defaultUrl;
  }

  function readSessionState() {
    try {
      const saved = sessionStorage.getItem(STATE_KEY);
      if (!saved) return null;
      const state = JSON.parse(saved);
      return state && typeof state === "object" ? state : null;
    } catch (error) {
      warnStorageOnce("No se pudo leer el estado de la música:", error);
      return null;
    }
  }

  function saveState() {
    if (!stateInitialized) return;
    const now = Date.now();
    const waitingForMetadata = restoreState && audio.readyState < 1;
    let currentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    let src = sourceKey();
    if (waitingForMetadata) {
      src = restoreState.src || src;
      currentTime = Number(restoreState.currentTime);
      const timestamp = Number(restoreState.timestamp);
      if (
        restoreState.playing === true &&
        restoreState.muted !== true &&
        Number.isFinite(currentTime) &&
        Number.isFinite(timestamp) &&
        timestamp <= now
      ) {
        currentTime += (now - timestamp) / 1000;
      }
      if (!Number.isFinite(currentTime) || currentTime < 0) currentTime = 0;
      restoreState = {
        ...restoreState,
        currentTime,
        muted: audio.muted,
        playing: desiredPlaying && !audio.muted,
        timestamp: now
      };
    }
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify({
        src,
        currentTime,
        volume: audio.volume,
        muted: audio.muted,
        playing: desiredPlaying && !audio.muted,
        timestamp: now
      }));
    } catch (error) {
      warnStorageOnce("No se pudo guardar el estado de la música:", error);
    }
  }

  function warnStorageOnce(message, error) {
    if (storageWarningShown) return;
    storageWarningShown = true;
    console.warn(message, error);
  }

  function restorePosition() {
    if (!restoreState || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const savedTime = Number(restoreState.currentTime);
    if (!Number.isFinite(savedTime) || savedTime < 0) return;

    const timestamp = Number(restoreState.timestamp);
    const elapsed = restoreState.playing === true &&
      restoreState.muted !== true &&
      Number.isFinite(timestamp) &&
      timestamp <= Date.now()
      ? (Date.now() - timestamp) / 1000
      : 0;
    const position = savedTime + elapsed;
    audio.currentTime = audio.loop ? position % audio.duration : Math.min(position, audio.duration);
    restoreState = null;
  }

  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB no disponible"));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          request.result.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return databasePromise;
  }

  async function readTrack() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(TRACK_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async function writeTrack(value) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(value, TRACK_KEY);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function deleteTrack() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).delete(TRACK_KEY);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function updateControls() {
    const playing = !audio.paused && !audio.muted;
    document.querySelectorAll("[data-shared-music], [data-default-track]").forEach((button) => {
      button.setAttribute("aria-pressed", String(playing));
      button.setAttribute("aria-label", `${playing ? "Pausar" : "Reproducir"} música: ${trackName}`);
      button.classList.toggle("is-playing", playing);
      const glyph = button.querySelector("[data-music-glyph]");
      if (glyph) glyph.textContent = playing ? "Ⅱ" : "▶";
    });
    document.querySelectorAll("[data-shared-track-name]").forEach((node) => {
      node.textContent = trackName;
    });
    document.dispatchEvent(new CustomEvent("alexandra:music-state", {
      detail: { playing, muted: audio.muted, volume: audio.volume, name: trackName }
    }));
  }

  function hideActivationPrompt() {
    activationPrompt?.remove();
    activationPrompt = null;
  }

  function showActivationPrompt() {
    if (activationPrompt) return;
    if (!document.body) {
      if (!promptPending) {
        promptPending = true;
        document.addEventListener("DOMContentLoaded", () => {
          promptPending = false;
          showActivationPrompt();
        }, { once: true });
      }
      return;
    }
    activationPrompt = document.createElement("button");
    activationPrompt.type = "button";
    activationPrompt.dataset.musicActivation = "true";
    activationPrompt.textContent = "Toca para activar la música";
    activationPrompt.setAttribute("aria-label", `Reproducir ${trackName}`);
    Object.assign(activationPrompt.style, {
      position: "fixed",
      zIndex: "99999",
      left: "50%",
      bottom: "max(18px, env(safe-area-inset-bottom))",
      transform: "translateX(-50%)",
      border: "1px solid rgba(255,255,255,.3)",
      borderRadius: "999px",
      padding: "12px 18px",
      background: "#24182d",
      color: "#fff",
      boxShadow: "0 8px 28px rgba(0,0,0,.35)",
      font: "600 14px/1.2 system-ui, sans-serif",
      cursor: "pointer"
    });
    activationPrompt.addEventListener("click", () => {
      play().catch((error) => console.warn("No se pudo reproducir la canción:", error));
    });
    document.body.appendChild(activationPrompt);
  }

  function setSource(url, name, temporaryUrl = null) {
    if (objectUrl && objectUrl !== temporaryUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = temporaryUrl;
    audio.pause();
    audio.src = url;
    audio.load();
    trackName = name || "Hasta ese entonces";
    sourceInitialized = true;
    updateControls();
  }

  function stopGestureRetry() {
    if (!retryOnGesture) return;
    ["pointerdown", "touchstart", "keydown", "click"].forEach((type) => {
      document.removeEventListener(type, resumeAfterGesture, true);
    });
    retryOnGesture = false;
  }

  function resumeAfterGesture(event) {
    if (event.target?.closest?.("[data-shared-music], [data-default-track], [data-music-activation]")) return;
    if (activationAttempt) return;
    activationAttempt = true;
    play()
      .catch((error) => console.error("No se pudo reanudar la música:", error))
      .finally(() => { activationAttempt = false; });
  }

  function waitForGesture() {
    if (retryOnGesture) return;
    retryOnGesture = true;
    ["pointerdown", "touchstart", "keydown", "click"].forEach((type) => {
      document.addEventListener(type, resumeAfterGesture, true);
    });
  }

  async function requestPlayback() {
    try {
      await audio.play();
      desiredPlaying = true;
      stopGestureRetry();
      hideActivationPrompt();
      saveState();
      updateControls();
      return true;
    } catch (error) {
      if (error?.name === "NotAllowedError") {
        desiredPlaying = true;
        waitForGesture();
        showActivationPrompt();
        saveState();
        updateControls();
        return false;
      }
      throw error;
    }
  }

  function resolveSavedSource(savedSource) {
    if (typeof savedSource !== "string" || savedSource.startsWith("blob:")) return null;
    try {
      const source = new URL(savedSource, window.location.href);
      return source.origin === window.location.origin ? source.href : null;
    } catch {
      return null;
    }
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      restoreState = readSessionState();
      stateInitialized = true;
      const hasSessionState = restoreState && typeof restoreState === "object";
      const savedVolume = typeof restoreState?.volume === "number" ? restoreState.volume : NaN;
      if (hasSessionState && Number.isFinite(savedVolume)) {
        audio.volume = Math.max(0, Math.min(1, savedVolume));
      }
      audio.muted = restoreState?.muted === true || audio.volume === 0;
      desiredPlaying = hasSessionState
        ? restoreState.playing === true && !audio.muted
        : true;

      let savedTrack = null;
      const savedSource = restoreState?.src;
      let customTrackSelected = typeof savedSource === "string" && savedSource.startsWith("blob:");
      if (!hasSessionState) {
        try {
          customTrackSelected = localStorage.getItem("alexandra-user-track-set") === "true";
        } catch (error) {
          warnStorageOnce("No se pudo leer la canción seleccionada:", error);
        }
      }
      if (customTrackSelected) {
        try {
          savedTrack = await readTrack();
        } catch (error) {
          console.warn("No se pudo recuperar la canción guardada:", error);
        }
      }

      if (savedTrack?.blob) {
        const url = URL.createObjectURL(savedTrack.blob);
        setSource(url, savedTrack.name || "Canción de Alexandra", url);
      } else {
        const source = resolveSavedSource(savedSource) || defaultUrl;
        setSource(source, "Hasta ese entonces");
      }

      const restoreAndStart = () => {
        restorePosition();
        if (desiredPlaying) {
          requestPlayback().catch((error) => {
            console.error("No se pudo iniciar la música:", error);
          });
        } else {
          updateControls();
        }
      };
      if (audio.readyState >= 1) {
        restoreAndStart();
      } else {
        audio.addEventListener("loadedmetadata", restoreAndStart, { once: true });
        audio.addEventListener("error", () => {
          console.error("No se pudo cargar la pista de música:", audio.error);
        }, { once: true });
      }
      return api;
    })();
    return initPromise;
  }

  async function play() {
    if (!sourceInitialized) await init();
    if (!audio.src && defaultUrl) setSource(defaultUrl, "Hasta ese entonces");
    if (!audio.src) throw new Error("No hay una canción disponible");
    desiredPlaying = true;
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      if (audio.volume === 0) audio.volume = 0.38;
    }
    const started = await requestPlayback();
    if (!started) {
      const error = new Error("El navegador bloqueó la reproducción.");
      error.name = "NotAllowedError";
      throw error;
    }
    return started;
  }

  function pause() {
    desiredPlaying = false;
    stopGestureRetry();
    hideActivationPrompt();
    audio.pause();
    saveState();
    updateControls();
    return false;
  }

  async function toggle() {
    if (!audio.paused && !audio.muted) return pause();
    return play();
  }

  async function setUserTrack(file, options = {}) {
    if (!file) return false;
    const name = file.name.replace(/\.[^.]+$/, "") || "Canción de Alexandra";
    await writeTrack({ blob: file, name, type: file.type || "audio/mpeg" });
    const url = URL.createObjectURL(file);
    setSource(url, name, url);
    try {
      localStorage.setItem("alexandra-user-track-set", "true");
    } catch (error) {
      warnStorageOnce("No se pudo guardar la preferencia de canción:", error);
    }
    desiredPlaying = options.play !== false;
    if (!desiredPlaying) {
      audio.pause();
      saveState();
      updateControls();
      return true;
    }
    if (options.play !== false) await play();
    return true;
  }

  async function useDefault(options = {}) {
    await deleteTrack();
    try {
      localStorage.removeItem("alexandra-user-track-set");
    } catch (error) {
      warnStorageOnce("No se pudo borrar la preferencia de canción:", error);
    }
    if (!defaultUrl) return false;
    setSource(defaultUrl, "Hasta ese entonces");
    desiredPlaying = false;
    saveState();
    if (options.play) await play();
    return true;
  }

  function bind(button) {
    if (!button) return;
    button.dataset.sharedBound = "true";
    updateControls();
  }

  function handleControlClick(event) {
    const button = event.target?.closest?.("[data-shared-music], [data-default-track]");
    if (!button) return;
    toggle().catch((error) => {
      if (error?.name !== "NotAllowedError") {
        console.error("No se pudo reproducir la canción:", error);
      }
    });
  }

  function startPetalAnimation() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const style = document.createElement("style");
    style.textContent = `
      body { isolation: isolate; }
      .petals-layer {
        position: fixed;
        z-index: -1;
        inset: 0;
        overflow: hidden;
        contain: strict;
        pointer-events: none;
      }
      .petals-layer span {
        position: absolute;
        top: -24px;
        width: var(--petal-size);
        height: calc(var(--petal-size) * 1.4);
        border-radius: 80% 0 80% 0;
        background: linear-gradient(135deg, rgb(255 218 231 / 82%), rgb(225 110 160 / 65%));
        opacity: 0;
        animation: petal-fall var(--fall-duration) linear var(--fall-delay) infinite;
      }
      @keyframes petal-fall {
        10%, 90% { opacity: 0.24; }
        to {
          transform: translate3d(var(--petal-drift), 110vh, 0) rotate(var(--petal-turn));
          opacity: 0;
        }
      }
    `;
    document.head.appendChild(style);

    const layer = document.createElement("div");
    layer.className = "petals-layer";
    layer.setAttribute("aria-hidden", "true");

    const petals = [
      [5, 13, 10, -2, "36px", "135deg"],
      [19, 17, 15, -8, "-42px", "210deg"],
      [34, 14, 12, -13, "28px", "160deg"],
      [49, 19, 17, -5, "-34px", "240deg"],
      [64, 15, 11, -11, "40px", "190deg"],
      [79, 18, 14, -16, "-30px", "220deg"],
      [94, 16, 16, -7, "32px", "175deg"]
    ];

    petals.forEach(([left, size, duration, delay, drift, rotation]) => {
      const petal = document.createElement("span");
      petal.style.left = `${left}%`;
      petal.style.setProperty("--petal-size", `${size}px`);
      petal.style.setProperty("--fall-duration", `${duration}s`);
      petal.style.setProperty("--fall-delay", `${delay}s`);
      petal.style.setProperty("--petal-drift", drift);
      petal.style.setProperty("--petal-turn", rotation);
      petal.style.animationPlayState = document.hidden ? "paused" : "running";
      layer.appendChild(petal);
    });

    document.body.prepend(layer);
    document.addEventListener("visibilitychange", () => {
      layer.querySelectorAll("span").forEach((petal) => {
        petal.style.animationPlayState = document.hidden ? "paused" : "running";
      });
    });
  }

  const api = {
    audio,
    init,
    bind,
    play,
    pause,
    toggle,
    setUserTrack,
    useDefault,
    isPlaying: () => !audio.paused && !audio.muted,
    getTrackName: () => trackName,
    setVolume: (value) => {
      audio.volume = Math.max(0, Math.min(1, value));
      audio.muted = audio.volume === 0;
      if (audio.muted) {
        desiredPlaying = false;
        audio.pause();
      }
      saveState();
      updateControls();
    }
  };

  audio.addEventListener("play", () => {
    desiredPlaying = true;
    updateControls();
    saveState();
  });
  audio.addEventListener("play", hideActivationPrompt);
  audio.addEventListener("pause", () => {
    updateControls();
    saveState();
  });
  audio.addEventListener("volumechange", () => {
    if (audio.muted) desiredPlaying = false;
    updateControls();
    saveState();
  });
  audio.addEventListener("timeupdate", saveState);
  window.addEventListener("pagehide", saveState);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      saveState();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && desiredPlaying && !audio.muted && audio.paused) {
      requestPlayback().catch((error) => console.error("No se pudo reanudar la música:", error));
    }
  });
  window.AlexandraMusic = api;

  function start() {
    document.addEventListener("click", handleControlClick);
    if (document.body) {
      startPetalAnimation();
    } else {
      document.addEventListener("DOMContentLoaded", startPetalAnimation, { once: true });
    }
    init()
      .then(() => window.setInterval(saveState, 500))
      .catch((error) => console.warn("No se pudo iniciar el reproductor común:", error));
  }
  start();
})();


