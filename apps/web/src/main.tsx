import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { App } from "./App";
import { applyTheme, loadTheme } from "./device";
import { SessionProvider } from "./session";
import { captureInstallPrompt } from "./ui/install";
import "@fontsource/cinzel-decorative/700.css";
import "./styles.css";

applyTheme(loadTheme());
captureInstallPrompt();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SessionProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </SessionProvider>
  </StrictMode>,
);
