import { createRoot } from "react-dom/client";
import { musicReady } from "../register-sw.js";
import "../../../assets/css/tokens.css";
import "../../../assets/css/base.css";
import "../../../apps/musica/assets/css/musica.css";
import Musica from "../pages/Musica.jsx";

const root = createRoot(document.getElementById("root"));
musicReady.then(
  () => root.render(<Musica />),
  (error) => {
    console.error("No se pudo cargar el reproductor compartido:", error);
    root.render(<Musica />);
  }
);
