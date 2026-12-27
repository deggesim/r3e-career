import type en from "./locales/en.json";

// Makes a wrong key a type error
declare module "i18next" {
  // Declaration merging needs an interface
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
  }
}
