import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "./Icons.jsx";

function SharedMusicToggle() {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const player = window.AlexandraMusic;
    if (!player) return undefined;
    const onState = (event) => setPlaying(event.detail.playing);
    document.addEventListener("alexandra:music-state", onState);
    setPlaying(player.isPlaying());
    return () => document.removeEventListener("alexandra:music-state", onState);
  }, []);

  return (
    <button
      className={`icon-btn${playing ? " is-playing" : ""}`}
      type="button"
      data-shared-music
      aria-pressed={playing}
      aria-label={`${playing ? "Pausar" : "Reproducir"} música de fondo`}
    >
      <span className="sound-bars" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </span>
    </button>
  );
}

export default function AppHeader({ theme, onToggleTheme, back = true, floating = false }) {
  const nextTheme = theme === "light" ? "noche" : "alba";

  return (
    <header className={`app-header${floating ? " app-header--floating" : ""}`}>
      <div className="container app-header__inner">
        <a
          className="brand"
          href="index.html"
          aria-label={back ? "Volver a Para mi cahetona" : "Para mi cielito, inicio"}
        >
          <img className="brand__logo" src="./logo.png" alt="Logo de Para mi cahetona" width="36" height="36" />
          <span className="brand__text">Para mi cielito</span>
        </a>
        <div className="header-actions">
          <SharedMusicToggle />
          <button
            className="icon-btn"
            type="button"
            aria-label={`Cambiar a tema ${nextTheme}`}
            onClick={onToggleTheme}
          >
            <SunIcon className="icon-sun" />
            <MoonIcon className="icon-moon" />
          </button>
          {back ? (
            <a className="back-link" href="index.html">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              <span>Inicio</span>
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
