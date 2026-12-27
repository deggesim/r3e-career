import { describe, expect, it } from "vitest";
import {
  countReading,
  NO_READINGS,
  type DamageCount,
  type Part,
  type Reading,
} from "./damage";

const LAYOUT = 1672;

type Changes = Partial<Omit<Reading, "parts"> & Record<Part, number>>;

/** A car intact, racing under the green flag. */
const reading = ({
  engine = 1,
  transmission = 1,
  aerodynamics = 1,
  suspension = 1,
  ...changes
}: Changes = {}): Omit<Reading, "atMs"> & { atMs?: number } => ({
  gameMode: 3,
  inReplay: 0,
  layoutId: LAYOUT,
  sessionType: 2,
  sessionPhase: 5,
  finishStatus: 0,
  parts: { engine, transmission, aerodynamics, suspension },
  ...changes,
});

/** What the game shows once the race is left. */
const LEFT = reading({
  gameMode: -1,
  inReplay: -1,
  layoutId: -1,
  sessionType: -1,
  sessionPhase: -1,
  finishStatus: -1,
  engine: -1,
  transmission: -1,
  aerodynamics: -1,
  suspension: -1,
});

/** Two readings a second, unless they say when. */
const count = (...readings: ReturnType<typeof reading>[]) =>
  readings.reduce<DamageCount>(
    (total, item, index) =>
      countReading(total, { atMs: index * 500, ...item }, LAYOUT),
    NO_READINGS,
  ).damage;

describe("countReading", () => {
  it("counts a recorded race left after a hard hit", () => {
    const damage = count(
      reading({ sessionPhase: 4 }),
      reading(),
      reading({ engine: 0.9986 }),
      reading({ engine: 0.7168, transmission: 0.9626, aerodynamics: 0 }),
      LEFT,
    );
    expect(damage!.parts.engine).toBeCloseTo(0.2832);
    expect(damage!.parts.transmission).toBeCloseTo(0.0374);
    expect(damage!.parts).toMatchObject({ aerodynamics: 1, suspension: 0 });
    // The light touch is under 0.01
    expect(damage!.hits).toBe(1);
  });

  it("counts a recorded race driven to the flag, hit after the leader's finish", () => {
    const worn = { transmission: 0.9999 };
    const broken = { engine: 0.7791, transmission: 0.9702 };
    const damage = count(
      reading({ sessionPhase: 4 }),
      reading(),
      reading(worn),
      reading({ sessionPhase: 6, ...worn }),
      reading({ sessionPhase: 6, ...broken }),
      reading({ sessionPhase: 6, finishStatus: 1, ...broken }),
      LEFT,
    );
    expect(damage!.parts.engine).toBeCloseTo(0.2209);
    expect(damage!.parts.transmission).toBeCloseTo(0.0298);
    expect(damage!.parts).toMatchObject({ aerodynamics: 0, suspension: 0 });
    expect(damage!.hits).toBe(1);
  });

  it("has no damage before a reading counts", () => {
    expect(count(LEFT)).toBeUndefined();
    expect(count(reading({ sessionPhase: 4 }), LEFT)).toBeUndefined();
  });

  it("tells a clean race from one that was not read", () => {
    expect(count(reading(), LEFT)).toEqual({
      parts: { engine: 0, transmission: 0, aerodynamics: 0, suspension: 0 },
      hits: 0,
    });
  });

  it.each<[string, Changes]>([
    ["practice", { sessionType: 0 }],
    ["qualifying", { sessionType: 1 }],
    ["a replay", { inReplay: 1 }],
    ["another layout", { layoutId: 7 }],
    ["another kind of game", { gameMode: 2 }],
  ])("ignores %s", (_, changes) => {
    expect(
      count(reading(changes), reading({ ...changes, engine: 0.5 })),
    ).toBeUndefined();
  });

  it("does not charge what qualifying left on the car", () => {
    const damage = count(reading({ engine: 0.8 }), reading({ engine: 0.7 }));
    expect(damage!.parts.engine).toBeCloseTo(0.1);
  });

  it("adds the damage done after a repair", () => {
    const damage = count(
      reading(),
      reading({ aerodynamics: 0.5 }),
      reading(),
      reading({ aerodynamics: 0.4 }),
    );
    expect(damage!.parts.aerodynamics).toBeCloseTo(1.1);
  });

  it("merges the drops of one hit", () => {
    const damage = count(
      reading({ atMs: 0 }),
      reading({ atMs: 500, engine: 0.9 }),
      reading({ atMs: 1000, engine: 0.8 }),
      reading({ atMs: 1500, suspension: 0.9, engine: 0.8 }),
      reading({ atMs: 4500, suspension: 0.8, engine: 0.8 }),
    );
    expect(damage!.hits).toBe(2);
  });

  it("counts after the leader's finish and stops at the player's", () => {
    const damage = count(
      reading(),
      reading({ sessionPhase: 6, engine: 0.8 }),
      reading({ sessionPhase: 6, finishStatus: 1, engine: 0.8 }),
      reading({ sessionPhase: 6, finishStatus: 1, engine: 0.1 }),
      reading({ sessionPhase: 6, engine: 0 }),
    );
    expect(damage!.parts.engine).toBeCloseTo(0.2);
  });

  it.each([
    ["a finish", 1],
    ["a retirement", 2],
  ])("keeps the damage while the game shows the results of %s", (_, status) => {
    const damage = count(
      reading(),
      reading({ engine: 0.6 }),
      reading({ finishStatus: status, engine: 0.6 }),
      reading({ finishStatus: status, sessionPhase: 1 }),
      reading({ finishStatus: status }),
      LEFT,
    );
    expect(damage!.parts.engine).toBeCloseTo(0.4);
  });

  it("starts again after a restart inside the game", () => {
    const damage = count(
      reading(),
      reading({ engine: 0.2 }),
      reading({ sessionPhase: 4 }),
      reading(),
      reading({ suspension: 0.9 }),
    );
    expect(damage!.parts).toMatchObject({ engine: 0, aerodynamics: 0 });
    expect(damage!.parts.suspension).toBeCloseTo(0.1);
    expect(damage!.hits).toBe(1);
  });
});
