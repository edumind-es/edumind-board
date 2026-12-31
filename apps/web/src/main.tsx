import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { setupPwaUpdates } from "./lib/registerPwa";
import { initProjectionTheme } from "./lib/projection";
// Orden importante: Lámina define los tokens --lm-* que styles.css consume.
// Antes lamina-v1.css era un <link> en index.html servido desde /vendor sin
// caché (nginx le ponía no-store): se pedía y bloqueaba el render en cada
// carga. Por Vite va con hash en /assets, cacheable e inmutable.
import "./fuentes/fuentes.css";
import "./vendor/lamina-v1.css";
import "./styles.css";

// Aplica el modo noche guardado antes del render (evita parpadeo claro→oscuro).
initProjectionTheme();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Registro del service worker con actualización automática controlada.
setupPwaUpdates();
