/** Closing the window: with RaceRoom open the player chooses whether to close it too. */
export type CloseChoice = "app" | "both" | "cancel";

type World = {
  isGameRunning: () => Promise<boolean>;
  ask: () => Promise<CloseChoice>;
  closeGame: () => Promise<void>;
  close: () => void;
};

export const createCloseGuard = ({
  isGameRunning,
  ask,
  closeGame,
  close,
}: World) => {
  let asking = false;
  return async (): Promise<void> => {
    if (asking) return;
    asking = true;
    try {
      const choice = (await isGameRunning()) ? await ask() : "app";
      if (choice === "cancel") return;
      if (choice === "both")
        await closeGame().catch((error: Error) =>
          console.warn("Game not closed:", error.message),
        );
      close();
    } finally {
      asking = false;
    }
  };
};
