import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createLauncher, MENU, type Page } from "./launcher";

const MENU_PAGE = {
  type: "page",
  url: MENU,
  webSocketDebuggerUrl: "ws://menu",
};
const GARAGE_PAGE = { type: "page", url: `${MENU}game-menu/garage` };

/** A game that opens when it is started and loads a race when it receives one. */
const createGame = ({ running = false, hasGarage = true } = {}) => {
  const log: string[] = [];
  let pages: Page[] = running ? [MENU_PAGE] : [];
  const system = {
    isGameRunning: async () => running,
    startGame: async () => {
      log.push("start");
      pages = [MENU_PAGE];
    },
    showGame: vi.fn(async () => {
      log.push("front");
    }),
    minimizeGame: async () => {},
  };
  const createSocket = function (this: Record<string, unknown>) {
    this.close = () => {};
    this.send = (text: string) => {
      if (text.includes("rrre://run")) {
        log.push("race");
        if (hasGarage) pages = [...pages, GARAGE_PAGE];
      }
      const data = JSON.stringify({
        id: 1,
        result: { result: { value: true } },
      });
      (this.onmessage as (event: { data: string }) => void)({ data });
    };
    queueMicrotask(() => (this.onopen as () => void)());
  };
  vi.stubGlobal("WebSocket", createSocket);
  vi.stubGlobal("fetch", async () => ({ json: async () => pages }));
  return { log, system, launcher: createLauncher(async () => [], system) };
};

const always = () => true;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shows the game when the race is in the garage", async () => {
  const { log, launcher } = createGame({ running: true });
  const launched = launcher.launchRace("rrre://run", always);
  await vi.advanceTimersByTimeAsync(2000);
  expect(await launched).toBe("automatic");
  expect(log).toEqual(["race", "front"]);
});

it("shows the game after a minute without the garage", async () => {
  const { log, launcher } = createGame({ running: true, hasGarage: false });
  const launched = launcher.launchRace("rrre://run", always);
  await vi.advanceTimersByTimeAsync(58_000);
  expect(log).toEqual(["race"]);
  await vi.advanceTimersByTimeAsync(3000);
  expect(await launched).toBe("automatic");
  expect(log).toEqual(["race", "front"]);
});

it("starts the game once when a race is asked while it opens", async () => {
  const { log, launcher } = createGame();
  const imported = launcher.openMenu();
  await vi.advanceTimersByTimeAsync(500);
  const launched = launcher.launchRace("rrre://run", always);
  await vi.runAllTimersAsync();
  await Promise.all([imported, launched]);
  expect(log).toEqual(["start", "race", "front"]);
});

it("sends nothing when the race was cancelled while the menu opened", async () => {
  const { log, launcher } = createGame({ running: true });
  await launcher.launchRace("rrre://run", () => false);
  expect(log).toEqual([]);
});

it("does not show a race cancelled while it loads", async () => {
  const { log, launcher } = createGame({ running: true, hasGarage: false });
  let wanted = true;
  const launched = launcher.launchRace("rrre://run", () => wanted);
  await vi.advanceTimersByTimeAsync(5000);
  wanted = false;
  await vi.runAllTimersAsync();
  await launched;
  expect(log).toEqual(["race"]);
});

it("races on when the window cannot be moved", async () => {
  const { system, launcher } = createGame({ running: true });
  system.showGame.mockRejectedValue(new Error("no PowerShell"));
  const launched = launcher.launchRace("rrre://run", always);
  await vi.runAllTimersAsync();
  expect(await launched).toBe("automatic");
});

it("guides the player when the game cannot be started, and tries again", async () => {
  const { log, system, launcher } = createGame();
  const { startGame } = system;
  system.startGame = async () => {
    throw new Error("no Steam");
  };
  expect(await launcher.launchRace("rrre://run", always)).toBe("guided");
  expect(console.warn).toHaveBeenCalledTimes(1);
  system.startGame = startGame;
  const launched = launcher.launchRace("rrre://run", always);
  await vi.runAllTimersAsync();
  expect(await launched).toBe("automatic");
  expect(log).toEqual(["start", "race", "front"]);
});
