/* Reproductor compartido. La canción elegida se guarda en IndexedDB. */
(function () {
  if (window.AlexandraMusic) return;

  const DB_NAME = "para-alexandra-audio";
  const DB_VERSION = 1;
  const STORE = "tracks";
  const TRACK_KEY = "selected";
  const PLAY_KEY = "alexandra-music-enabled";
  const POSITION_KEY = "alexandra-music-position";
  let databasePromise;
  let trackLoadPromise = null;
  let sourceInitialized = false;
  let objectUrl = null;
  let defaultUrl = "";
  let trackName = "Hasta ese entonces";
  let retryOnGesture = false;
  let activationPrompt = null;

  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0.38;

  function sourceKey() {
    return audio.src || audio.currentSrc || defaultUrl;
  }

  function savePosition() {
    if (!Number.isFinite(audio.currentTime)) return;
    try {
      localStorage.setItem(POSITION_KEY, String(audio.currentTime));
      const source = sourceKey();
      if (source) localStorage.setItem(`${POSITION_KEY}:${source}`, String(audio.currentTime));
    } catch {}
  }

  function rememberPlaybackState() {
    try {
      localStorage.setItem(PLAY_KEY, String(!audio.paused));
    } catch {}
  }

  function restorePosition() {
    try {
      const source = sourceKey();
      const saved = (source && localStorage.getItem(`${POSITION_KEY}:${source}`)) ?? localStorage.getItem(POSITION_KEY);
      if (saved === null) return;
      const position = Number(saved);
      if (Number.isFinite(position) && position >= 0 && Number.isFinite(audio.duration)) {
        audio.currentTime = audio.duration > 0 ? position % audio.duration : position;
      }
    } catch {}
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
    const playing = !audio.paused;
    document.querySelectorAll("[data-shared-music], [data-default-track]").forEach((button) => {
      button.setAttribute("aria-pressed", String(playing));
      button.setAttribute("aria-label", `${playing ? "Pausar" : "Reproducir"}: ${trackName}`);
      button.classList.toggle("is-playing", playing);
      const glyph = button.querySelector("[data-music-glyph]");
      if (glyph) glyph.textContent = playing ? "Ⅱ" : "▶";
    });
    document.querySelectorAll("[data-shared-track-name]").forEach((node) => {
      node.textContent = trackName;
    });
    document.dispatchEvent(new CustomEvent("alexandra:music-state", {
      detail: { playing, name: trackName }
    }));
  }

  function hideActivationPrompt() {
    activationPrompt?.remove();
    activationPrompt = null;
  }

  function showActivationPrompt() {
    if (activationPrompt || !document.body) return;
    activationPrompt = document.createElement("button");
    activationPrompt.type = "button";
    activationPrompt.textContent = "Toca para escuchar la música";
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
    const positionBeforeSourceChange = audio.currentTime;
    const wasPlaying = !audio.paused;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = temporaryUrl;
    if (Number.isFinite(positionBeforeSourceChange) && positionBeforeSourceChange > 0) {
      try {
        localStorage.setItem(POSITION_KEY, String(positionBeforeSourceChange));
        const source = audio.currentSrc || audio.src;
        if (source) localStorage.setItem(`${POSITION_KEY}:${source}`, String(positionBeforeSourceChange));
      } catch {}
    }
    audio.pause();
    try { localStorage.setItem(PLAY_KEY, String(wasPlaying)); } catch {}
    audio.src = url;
    audio.addEventListener("loadedmetadata", restorePosition, { once: true });
    trackName = name || "Hasta ese entonces";
    sourceInitialized = true;
    if (wasPlaying) {
      audio.play().catch(() => {
        waitForGesture();
        showActivationPrompt();
      });
    }
    updateControls();
  }

  function stopGestureRetry() {
    if (!retryOnGesture) return;
    document.removeEventListener("pointerdown", resumeAfterGesture, true);
    document.removeEventListener("keydown", resumeAfterGesture, true);
    retryOnGesture = false;
  }

  function resumeAfterGesture(event) {
    if (event.target?.closest?.("[data-shared-music], [data-default-track]")) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    if (event.target?.matches?.("input, textarea, select, [contenteditable='true']")) return;
    audio.play().then(() => {
      stopGestureRetry();
      hideActivationPrompt();
    }).catch(() => {});
  }

  function waitForGesture() {
    if (retryOnGesture) return;
    retryOnGesture = true;
    document.addEventListener("pointerdown", resumeAfterGesture, true);
    document.addEventListener("keydown", resumeAfterGesture, true);
  }

  async function init(fallbackUrl) {
    const button = document.querySelector("[data-default-track]");
    defaultUrl = fallbackUrl || button?.dataset.defaultTrack || defaultUrl;
    if (!trackLoadPromise) {
      trackLoadPromise = readTrack().then((saved) => {
        if (sourceInitialized || !saved?.blob) return;
        const url = URL.createObjectURL(saved.blob);
        setSource(url, saved.name || "Canción de Alexandra", url);
      }).catch((error) => {
        console.warn("No se pudo recuperar la canción guardada:", error);
      });
    }
    await trackLoadPromise;
    if (!sourceInitialized && defaultUrl) {
      setSource(defaultUrl, "Hasta ese entonces");
      audio.addEventListener("loadedmetadata", restorePosition, { once: true });
    }

    let shouldPlay = false;
    try {
      const savedPlaybackState = localStorage.getItem(PLAY_KEY);
      shouldPlay = savedPlaybackState === null || savedPlaybackState === "true";
      if (savedPlaybackState === null) localStorage.setItem(PLAY_KEY, "true");
    } catch {}
    if (shouldPlay && audio.src && audio.paused) {
      const tryPlay = () => audio.play().then(() => {
        hideActivationPrompt();
        updateControls();
      }).catch(() => {
        waitForGesture();
        showActivationPrompt();
      });
      if (audio.readyState >= 1) {
        tryPlay();
      } else {
        audio.addEventListener("loadedmetadata", tryPlay, { once: true });
      }
    } else {
      updateControls();
    }
    return api;
  }

  async function play() {
    if (!audio.src && defaultUrl) setSource(defaultUrl, "Hasta ese entonces");
    if (!audio.src) throw new Error("No hay una canción disponible");
    try { localStorage.setItem(PLAY_KEY, "true"); } catch {}
    await audio.play();
    hideActivationPrompt();
    updateControls();
    return true;
  }

  function pause() {
    stopGestureRetry();
    savePosition();
    audio.pause();
    try { localStorage.setItem(PLAY_KEY, "false"); } catch {}
    updateControls();
    return false;
  }

  async function toggle() {
    if (!audio.paused) return pause();
    return play();
  }

  async function setUserTrack(file, options = {}) {
    if (!file) return false;
    const name = file.name.replace(/\.[^.]+$/, "") || "Canción de Alexandra";
    await writeTrack({ blob: file, name, type: file.type || "audio/mpeg" });
    const url = URL.createObjectURL(file);
    setSource(url, name, url);
    localStorage.setItem("alexandra-user-track-set", "true");
    if (options.play !== false) await play();
    return true;
  }

  async function useDefault(options = {}) {
    await deleteTrack();
    localStorage.removeItem("alexandra-user-track-set");
    if (!defaultUrl) return false;
    setSource(defaultUrl, "Hasta ese entonces");
    if (options.play) await play();
    return true;
  }

  function bind(button) {
    if (!button || button.dataset.sharedBound === "true") return;
    button.dataset.sharedBound = "true";
    button.addEventListener("click", () => toggle().catch((error) => {
      console.warn("No se pudo reproducir la canción:", error);
      button.setAttribute("aria-label", "No se pudo reproducir. Vuelve a intentarlo.");
    }));
    updateControls();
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
    isPlaying: () => !audio.paused,
    getTrackName: () => trackName,
    setVolume: (value) => { audio.volume = Math.max(0, Math.min(1, value)); }
  };

  audio.addEventListener("play", updateControls);
  audio.addEventListener("play", hideActivationPrompt);
  audio.addEventListener("pause", updateControls);
  audio.addEventListener("timeupdate", savePosition);
  window.addEventListener("pagehide", savePosition);
  window.addEventListener("pagehide", rememberPlaybackState);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      savePosition();
      rememberPlaybackState();
    }
  });
  window.AlexandraMusic = api;

  function start() {
    startPetalAnimation();
    document.querySelectorAll("[data-shared-music]").forEach(bind);
    init().catch((error) => console.warn("No se pudo iniciar el reproductor común:", error));
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();


