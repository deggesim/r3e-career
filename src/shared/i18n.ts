import i18next, { type i18n } from "i18next";
import de from "./locales/de.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import it from "./locales/it.json";

/** In the order of the menu: native names, alphabetical. */
export const LANGUAGES = [
  { code: "de", native: "Deutsch" },
  { code: "en", native: "English" },
  { code: "es", native: "Español" },
  { code: "fr", native: "Français" },
  { code: "it", native: "Italiano" },
] as const;

export type Language = (typeof LANGUAGES)[number]["code"];

export const RESOURCES = {
  de: { translation: de },
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
  it: { translation: it },
};

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.some(({ code }) => code === value);

/** The first preferred language the app speaks, else English. */
export const resolveSystemLanguage = (preferred: readonly string[]): Language =>
  preferred.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLanguage) ??
  "en";

/** One instance each for the main process and for the window. */
export const createI18n = (language: Language): i18n => {
  const instance = i18next.createInstance();
  void instance.init({
    resources: RESOURCES,
    lng: language,
    fallbackLng: "en",
    // React escapes, and notifications are plain text
    interpolation: { escapeValue: false },
    // The resources are inline: ready as soon as init returns
    initAsync: false,
  });
  return instance;
};
