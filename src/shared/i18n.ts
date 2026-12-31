import i18next, { type i18n } from "i18next";
import deApp from "./locales/de/app.json";
import deMail from "./locales/de/mail.json";
import enApp from "./locales/en/app.json";
import enMail from "./locales/en/mail.json";
import esApp from "./locales/es/app.json";
import esMail from "./locales/es/mail.json";
import frApp from "./locales/fr/app.json";
import frMail from "./locales/fr/mail.json";
import itApp from "./locales/it/app.json";
import itMail from "./locales/it/mail.json";

/** In the order of the menu: native names, alphabetical. */
export const LANGUAGES = [
  { code: "de", native: "Deutsch" },
  { code: "en", native: "English" },
  { code: "es", native: "Español" },
  { code: "fr", native: "Français" },
  { code: "it", native: "Italiano" },
] as const;

export type Language = (typeof LANGUAGES)[number]["code"];

/** `app` for the screens, `mail` for the letters. */
export const RESOURCES = {
  de: { app: deApp, mail: deMail },
  en: { app: enApp, mail: enMail },
  es: { app: esApp, mail: esMail },
  fr: { app: frApp, mail: frMail },
  it: { app: itApp, mail: itMail },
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
    ns: ["app", "mail"],
    defaultNS: "app",
    // React escapes, and notifications are plain text
    interpolation: { escapeValue: false },
    // The resources are inline: ready as soon as init returns
    initAsync: false,
  });
  return instance;
};
