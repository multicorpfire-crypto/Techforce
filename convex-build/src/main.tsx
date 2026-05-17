import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import App from "./App";
import { AuthProvider } from "./contexts/AuthContext";
import "./index.css";

const base = import.meta.env.BASE_URL ?? "/";
const convex = new ConvexReactClient(
  import.meta.env.VITE_CONVEX_URL ?? "https://quixotic-partridge-824.convex.cloud"
);

// Register service worker — required for PWA install prompt to fire
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => { /* non-fatal — app still works without SW */ });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexProvider client={convex}>
      <BrowserRouter basename={base.replace(/\/$/, "")}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ConvexProvider>
  </StrictMode>,
);
