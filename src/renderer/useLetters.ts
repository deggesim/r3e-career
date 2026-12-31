import { useTranslation } from "react-i18next";
import type { CareerMessage } from "../core/careerYear";
import { letterOf } from "../shared/letters";
import type { ScreenProps } from "./screen";

/** Writes messages as letters, newest first. One that cannot be written is left out. */
export const useLetters = ({
  state,
  catalog,
}: Pick<ScreenProps, "state" | "catalog">) => {
  const { i18n } = useTranslation();
  return (messages: CareerMessage[]) =>
    messages.toReversed().flatMap((message) => {
      const letter = letterOf(message, state.career, catalog, i18n);
      return letter ? [{ message, letter }] : [];
    });
};
