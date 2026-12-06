import { createRoot } from "react-dom/client";
import { musicReady } from "../register-sw.js";
import "../../../assets/css/tokens.css";
import "../../../assets/css/base.css";
import "../../../apps/galeria/assets/css/galeria.css";
import Galeria from "../pages/Galeria.jsx";

const root = createRoot(document.getElementById("root"));
musicReady.then(
  () => root.render(<Galeria />),
  (error) => {
    console.error("No se pudo cargar el reproductor compartido:", error);
    root.render(<Galeria />);
  }
);
