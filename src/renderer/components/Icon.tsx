import type glyphs from "bootstrap-icons/font/bootstrap-icons.json";

export type IconName = keyof typeof glyphs;

/** Goes before a word, never alone: screen readers skip it. */
export const Icon = ({ name }: { name: IconName }) => (
  <i className={`bi bi-${name}`} aria-hidden="true" />
);
