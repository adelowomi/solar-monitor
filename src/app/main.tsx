import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../shared/styles/global.css";
import { App } from "./App";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root element");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
