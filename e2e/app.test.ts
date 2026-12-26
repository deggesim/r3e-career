import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, type ElectronApplication } from "playwright-core";
import { afterEach, beforeEach, expect, it } from "vitest";
import { gameDataText, raceResult, resultFileText } from "../src/core/fixtures";
import { CLIO_CUP } from "../src/core/series";
import type { AppCommand, AppState } from "../src/shared/contracts";

const electronPath = createRequire(import.meta.url)(
  "electron",
) as unknown as string;

let root: string;
let app: ElectronApplication | undefined;

/** Starts the built app with its own settings folder, away from the real one. */
const launch = async () => {
  app = await _electron.launch({
    env: {
      ...(process.env as Record<string, string>),
      // Keeps the test away from the player's results, and the game closed
      R3E_CAREER_RESULTS: path.join(root, "UserData", "Log", "Results"),
    },
    executablePath: electronPath,
    // GitHub's Linux machines do not allow Chromium's sandbox
    args: [
      ".",
      `--user-data-dir=${path.join(root, "user")}`,
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    ],
  });
  return app.firstWindow();
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "r3e-career-app-"));
  const data = path.join(root, "game", "Game", "GameData", "General");
  await mkdir(data, { recursive: true });
  await writeFile(
    path.join(data, "r3e-data.json"),
    gameDataText(CLIO_CUP.classId, 4),
  );
});

afterEach(async () => {
  await app?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

const useTestGame = async () => {
  await mkdir(path.join(root, "user"));
  await writeFile(
    path.join(root, "user", "settings.json"),
    JSON.stringify({ gameFolder: path.join(root, "game") }),
  );
};

it("shows the entry list of a known game folder", async () => {
  await useTestGame();
  const window = await launch();
  await window
    .getByRole("heading", { name: "Renault Clio Cup entry list" })
    .waitFor();
  // The header and the two cars of the test data
  expect(await window.getByRole("row").count()).toBe(3);
  // The dev policy is looser: it must never reach the built app
  expect(
    await window
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content"),
  ).toBe("default-src 'self'");
}, 60_000);

it("plays a race from the career to the imported result", async () => {
  await useTestGame();
  const window = await launch();
  const getState = () =>
    window.evaluate(() =>
      (
        globalThis as unknown as { app: { getState: () => Promise<AppState> } }
      ).app.getState(),
    );
  const ready = async () => {
    const state = await getState();
    if (state.status !== "ready") throw new Error(`state is ${state.status}`);
    return state;
  };
  const send = async (command: AppCommand) =>
    expect(
      await window.evaluate(
        (sent) =>
          (
            globalThis as unknown as {
              app: { send: (command: AppCommand) => Promise<unknown> };
            }
          ).app.send(sent),
        command,
      ),
    ).toEqual({ ok: true });

  await send({
    type: "create-career",
    driverName: "Ada",
    ownedTrackIds: [100, 101, 102, 103],
    raceMinutes: 20,
  });
  const { liveryId } = (await ready()).career.season.offers[0]!;
  await send({ type: "accept-contract", liveryId });
  await send({ type: "set-ai-level", level: 95 });
  await send({ type: "race" });

  const { career, launch: mode } = await ready();
  expect(mode).toBe("guided");
  const results = path.join(root, "UserData", "Log", "Results");
  await mkdir(results, { recursive: true });
  await writeFile(
    path.join(results, "Race1.txt"),
    resultFileText({
      ...raceResult([liveryId, 3 - liveryId], liveryId),
      layoutId: career.season.rounds[0]!.layoutId,
    }),
  );
  await expect
    .poll(async () => (await ready()).career.season.rounds[0]!.status, {
      timeout: 20_000,
    })
    .toBe("done");
}, 90_000);
