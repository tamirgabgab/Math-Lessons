import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@excalidraw/excalidraw/index.css"; // before app.css, which overrides parts of it; so not with the board, which loads later
import "./styles/app.css";
import "./pwa";
import { installTheme } from "./theme/theme";

installTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
