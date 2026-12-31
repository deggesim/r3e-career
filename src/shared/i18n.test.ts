import { expect, it } from "vitest";
import { LANGUAGES, RESOURCES, resolveSystemLanguage } from "./i18n";

/** Every key with the values it fills in. */
const shape = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [
          `${prefix}${key} ${(value.match(/{{\w+}}/g) ?? []).sort().join("")}`.trim(),
        ]
      : shape(value as object, `${prefix}${key}.`),
  );

it.each(LANGUAGES.map(({ code }) => code))(
  "%s has the keys and the values of English, in each namespace",
  (language) => {
    expect(Object.keys(RESOURCES[language])).toEqual(["app", "mail"]);
    for (const namespace of ["app", "mail"] as const)
      expect(shape(RESOURCES[language][namespace]).sort()).toEqual(
        shape(RESOURCES.en[namespace]).sort(),
      );
  },
);

it("follows the language of the system, else English", () => {
  expect(resolveSystemLanguage(["pt-BR", "it-IT"])).toBe("it");
  expect(resolveSystemLanguage(["ja-JP"])).toBe("en");
});
