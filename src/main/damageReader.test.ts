import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import {
  createDamageReader,
  parseReading,
  type DamageReader,
} from "./damageReader";

let reader: DamageReader | undefined;

afterEach(() => reader?.stop());

it("reads a line, and refuses a game with other offsets", () => {
  expect(parseReading("3 2008 3 0 1672 2 5 0 0.7168 0.9626 0 1", 7)).toEqual({
    atMs: 7,
    gameMode: 3,
    inReplay: 0,
    layoutId: 1672,
    sessionType: 2,
    sessionPhase: 5,
    finishStatus: 0,
    parts: {
      engine: 0.7168,
      transmission: 0.9626,
      aerodynamics: 0,
      suspension: 1,
    },
  });
  for (const line of [
    "",
    "3 2008",
    "3 2008 3 0 1672 2 5 0 1 1 1 NaN",
    "4 2008 3 0 1672 2 5 0 1 1 1 1",
    "3 2012 3 0 1672 2 5 0 1 1 1 1",
  ])
    expect(parseReading(line, 7)).toBeUndefined();
});

/** Stands in for the game: a race in progress that loses half of its aerodynamics when told to. */
const fakeGame = (mapName: string) => `
$map = [IO.MemoryMappedFiles.MemoryMappedFile]::CreateNew('${mapName}', 2012)
$view = $map.CreateViewAccessor()
foreach ($pair in @(0,3), @(8,2008), @(16,3), @(28,0), @(732,1672), @(780,2), @(796,5), @(996,0)) { $view.Write([long]$pair[0], [int]$pair[1]) }
foreach ($at in 1984, 1988, 1992, 1996) { $view.Write([long]$at, [single]1) }
[void][Console]::In.ReadLine()
$view.Write([long]1992, [single]0.5)
Start-Sleep 20
`;

it.runIf(process.platform === "win32")(
  "reads the shared memory through PowerShell",
  async () => {
    const mapName = `R3E_TEST_${randomUUID()}`;
    const game = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", fakeGame(mapName)],
      { stdio: ["pipe", "ignore", "ignore"], windowsHide: true },
    );
    try {
      const onError = vi.fn();
      reader = createDamageReader({ layoutId: 1672, onError, mapName });
      expect(reader.damage()).toBeUndefined();
      reader.start();
      // A slow computer can start the reader late: without an intact reading there is no loss to see
      await vi.waitFor(() => expect(reader!.damage()?.hits).toBe(0), {
        timeout: 25_000,
        interval: 100,
      });
      game.stdin.write("\n");
      await vi.waitFor(
        () => expect(reader!.damage()?.parts.aerodynamics).toBeCloseTo(0.5),
        { timeout: 10_000, interval: 100 },
      );
      expect(reader.damage()?.hits).toBe(1);
      expect(onError).not.toHaveBeenCalled();
      // The result is imported after the race: stopping must not lose the damage
      reader.stop();
      expect(reader.damage()?.hits).toBe(1);
    } finally {
      game.kill();
    }
  },
  40_000,
);

// An antivirus or a company rule: spawn throws at once, instead of telling it later
it.runIf(process.platform === "win32")(
  "goes on when Windows refuses to run PowerShell",
  async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "r3e-career-"));
    const command = path.join(folder, "blocked.exe");
    await writeFile(command, "not a program");
    const onError = vi.fn();
    reader = createDamageReader({ layoutId: 1672, onError, command });
    expect(() => reader!.start()).not.toThrow();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(reader.damage()).toBeUndefined();
    await rm(folder, { recursive: true, force: true });
  },
);

it("goes on without PowerShell", async () => {
  const onError = vi.fn();
  reader = createDamageReader({
    layoutId: 1672,
    onError,
    command: "no-such-program.exe",
  });
  reader.start();
  await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
  expect(reader.damage()).toBeUndefined();
  expect(() => reader!.stop()).not.toThrow();
});
