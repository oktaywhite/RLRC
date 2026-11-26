import { createI18nInstance, DEFAULT_LOCALE } from "@rlrc/i18n";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { App } from "./App";
import "./styles.css";

const i18n = createI18nInstance(DEFAULT_LOCALE);

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root mount element not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  </StrictMode>
);
