import type { CareerCatalog } from "../core/catalog";
import type { AppCommand, ReadyState } from "../shared/contracts";

/** Answers whether the command was accepted. The app shows the reason when it was not. */
export type Send = (command: AppCommand) => Promise<boolean>;

export type ScreenProps = {
  state: ReadyState;
  catalog: CareerCatalog;
  onSend: Send;
};
