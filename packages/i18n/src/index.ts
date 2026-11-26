import i18next, { type i18n } from "i18next";
import enUS from "./locales/en-US.json" with { type: "json" };
import trTR from "./locales/tr-TR.json" with { type: "json" };

export const SUPPORTED_LOCALES = ["en-US", "tr-TR"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = "en-US";

export const resources = {
  "en-US": { translation: enUS },
  "tr-TR": { translation: trTR },
} as const;

export function createI18nInstance(initialLocale: SupportedLocale = DEFAULT_LOCALE): i18n {
  const instance = i18next.createInstance();
  void instance.init({
    lng: initialLocale,
    fallbackLng: DEFAULT_LOCALE,
    resources,
    interpolation: {
      escapeValue: false,
    },
    initImmediate: false,
  });
  return instance;
}

export { enUS, trTR };
