import { createRoot } from "react-dom/client";
import { musicReady } from "../register-sw.js";
import "../../../assets/css/tokens.css";
import "../../../assets/css/base.css";
import "../../../assets/css/hub.css";
import Hub from "../pages/Hub.jsx";

const root = createRoot(document.getElementById("root"));
musicReady.then(
  () => root.render(<Hub />),
  (error) => {
    console.error("No se pudo cargar el reproductor compartido:", error);
    root.render(<Hub />);
  }
);
