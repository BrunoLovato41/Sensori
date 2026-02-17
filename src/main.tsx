import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
// Leaflet CSS carregado dinamicamente nas páginas que usam mapa
import "leaflet/dist/leaflet.css";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Elemento #root não encontrado");
createRoot(rootEl).render(
  <ErrorBoundary>
    <ThemeProvider defaultTheme="light" storageKey="sensoriAI-theme">
      <App />
    </ThemeProvider>
  </ErrorBoundary>
);
