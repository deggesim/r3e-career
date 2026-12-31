import type app from "./locales/en/app.json";
import type mail from "./locales/en/mail.json";

// Makes a wrong key a type error
declare module "i18next" {
  // Declaration merging needs an interface
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface CustomTypeOptions {
    defaultNS: "app";
    resources: { app: typeof app; mail: typeof mail };
  }
}
