import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import "leaflet/dist/leaflet.css";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Elemento #root não encontrado");
createRoot(rootEl).render(
  <ErrorBoundary>
    {/* ← defaultTheme="dark" para manter o padrão original da landing */}
    <ThemeProvider defaultTheme="dark" storageKey="sensoriAI-theme">
      <App />
    </ThemeProvider>
  </ErrorBoundary>
);
