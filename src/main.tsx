import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import { App } from "./app/App";
import "./styles/app.css";

const root = document.getElementById("root");

if (!root) throw new Error("Falta el punto de entrada de SBG Event Toolkit.");

createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
