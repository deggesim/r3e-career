import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, type ElectronApplication } from "playwright-core";
import { afterEach, beforeEach, expect, it } from "vitest";
import { gameDataText } from "../src/core/fixtures";

const electronPath = createRequire(import.meta.url)(
  "electron",
) as unknown as string;

let root: string;
let app: ElectronApplication | undefined;

/** Starts the built app with its own settings folder, away from the real one. */
const launch = async () => {
  app = await _electron.launch({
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
  await writeFile(path.join(data, "r3e-data.json"), gameDataText());
});

afterEach(async () => {
  await app?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

it("shows the entry list of a known game folder", async () => {
  await mkdir(path.join(root, "user"));
  await writeFile(
    path.join(root, "user", "settings.json"),
    JSON.stringify({ gameFolder: path.join(root, "game") }),
  );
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
