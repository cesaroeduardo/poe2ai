import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { OverlayRoot, type OverlayMode } from "./OverlayRoot";
import "./styles.css";

function parseOverlayMode(): OverlayMode | null {
  const match = window.location.hash.match(/overlay=(hud|regex|item-tip)/);
  return match ? (match[1] as OverlayMode) : null;
}

const overlayMode = parseOverlayMode();
if (overlayMode) {
  document.documentElement.classList.add("is-overlay");
  document.body.classList.add("is-overlay");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {overlayMode ? <OverlayRoot mode={overlayMode} /> : <App />}
  </React.StrictMode>
);
