import { ArrowUpIcon } from "./Icons.jsx";

export default function Footer({ label, full = false }) {
  if (!full) {
    return (
      <footer className="footer">
        <div className="container">
          <div className="footer__bottom">
            <span>{label} · Para mi cahetona</span>
            <a className="footer__top-link" href="#contenido">
              Volver arriba
              <ArrowUpIcon />
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div>
            <a className="brand" href="index.html" aria-label="Para mi cielito, inicio">
              <span className="brand__mark" aria-hidden="true">
                A
              </span>
              <span className="brand__text">Para mi cahetona</span>
            </a>
            <p className="footer__tagline">Lo hice pensando en ti.</p>
          </div>
          <nav className="footer__nav" aria-label="Las apps">
            <div className="footer__col">
              <h3>Los apartados</h3>
              <a href="cartas.html">Cartas y mensajes</a>
              <a href="musica.html">Música y ambiente</a>
              <a href="galeria.html">Galería visual</a>
            </div>
            <div className="footer__col">
              <h3>En este sitio</h3>
              <a href="#apps">Los apartados</a>
              <a href="#note-title">La nota</a>
              <a href="#contenido">Volver arriba</a>
            </div>
          </nav>
        </div>
        <div className="footer__bottom">
          <span>© 2026 · Para mi cielito</span>
          <a className="footer__top-link" href="#contenido">
            Volver arriba
            <ArrowUpIcon />
          </a>
        </div>
      </div>
    </footer>
  );
}
