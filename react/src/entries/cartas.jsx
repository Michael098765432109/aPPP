import { createRoot } from "react-dom/client";
import { musicReady } from "../register-sw.js";
import "../../../assets/css/tokens.css";
import "../../../assets/css/base.css";
import "../../../apps/cartas/assets/css/cartas.css";
import Cartas from "../pages/Cartas.jsx";

const root = createRoot(document.getElementById("root"));
musicReady.then(
  () => root.render(<Cartas />),
  (error) => {
    console.error("No se pudo cargar el reproductor compartido:", error);
    root.render(<Cartas />);
  }
);
