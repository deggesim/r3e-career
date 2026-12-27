import { useTranslation } from "react-i18next";
import { moneyText } from "../shared/texts";

/** Writes amounts in the language of the window. */
export const useMoney = () => {
  const { i18n } = useTranslation();
  return (value: number, signed = false) =>
    moneyText(i18n.language, value, signed);
};
