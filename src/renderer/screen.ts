import type { AppCommand, ReadyState } from "../shared/contracts";

/** The screens in the menu, in order. */
export const MENU = ["home", "season", "contracts", "driver"] as const;
export type Screen = (typeof MENU)[number] | "new-career";

/** Answers whether the command was accepted. The app shows the reason when it was not. */
export type Send = (command: AppCommand) => Promise<boolean>;

export type ScreenProps = {
  state: ReadyState;
  onSend: Send;
  onOpen: (screen: Screen) => void;
};
