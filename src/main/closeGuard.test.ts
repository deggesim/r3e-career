import { expect, it, vi } from "vitest";
import { createCloseGuard, type CloseChoice } from "./closeGuard";

const createWorld = ({
  running = true,
  choice = "app" as CloseChoice,
} = {}) => {
  const log: string[] = [];
  const world = {
    isGameRunning: async () => running,
    ask: vi.fn(async () => choice),
    closeGame: vi.fn(async () => {
      log.push("game");
    }),
    close: () => {
      log.push("app");
    },
  };
  return { log, world, guard: createCloseGuard(world) };
};

it("closes without asking when the game is closed", async () => {
  const { log, world, guard } = createWorld({ running: false });
  await guard();
  expect(world.ask).not.toHaveBeenCalled();
  expect(log).toEqual(["app"]);
});

it.each([
  ["app", ["app"]],
  ["both", ["game", "app"]],
  ["cancel", []],
] as const)("does what was chosen: %s", async (choice, done) => {
  const { log, guard } = createWorld({ choice });
  await guard();
  expect(log).toEqual(done);
});

it("asks once when closed again while asking", async () => {
  const { log, world, guard } = createWorld();
  await Promise.all([guard(), guard()]);
  expect(world.ask).toHaveBeenCalledTimes(1);
  expect(log).toEqual(["app"]);
});

it("closes the app also when the game cannot be closed", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { log, world, guard } = createWorld({ choice: "both" });
  world.closeGame.mockRejectedValue(new Error("access denied"));
  await guard();
  expect(log).toEqual(["app"]);
  vi.restoreAllMocks();
});
