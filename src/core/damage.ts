export const PARTS = [
  "engine",
  "transmission",
  "aerodynamics",
  "suspension",
] as const;
export type Part = (typeof PARTS)[number];

/** What a car lost in a race. A part repaired and broken again can pass 1. */
export type Damage = {
  parts: Record<Part, number>;
  /** How many times the car was damaged. Only shown: the money depends on the parts. */
  hits: number;
};

/** One look at RaceRoom's shared memory. The numbers are the game's own, -1 when it has none. */
export type Reading = {
  atMs: number;
  gameMode: number;
  inReplay: number;
  layoutId: number;
  sessionType: number;
  sessionPhase: number;
  finishStatus: number;
  /** 1 is intact. */
  parts: Record<Part, number>;
};

export type DamageCount = {
  /** Undefined until a reading counts. */
  damage?: Damage;
  last?: Record<Part, number>;
  lastHitAtMs?: number;
  finished: boolean;
  /** The grid was seen: the next green flag starts a new race. */
  onGrid: boolean;
};

export const NO_READINGS: DamageCount = { finished: false, onGrid: false };

const SINGLE_RACE = 3;
const RACE_SESSION = 2;
const GREEN_FLAG = 5;
/** The leader may take it before the player. */
const CHEQUERED_FLAG = 6;
const RACING = 0;
const FINISHED = 1;

/** A smaller drop is wear or a light touch. */
export const MIN_DAMAGE = 0.01;
/** The parts of a car do not always break in the same reading. */
const SAME_HIT_MS = 2000;

const eachPart = (value: (part: Part) => number): Record<Part, number> => ({
  engine: value("engine"),
  transmission: value("transmission"),
  aerodynamics: value("aerodynamics"),
  suspension: value("suspension"),
});

/** Adds one reading to the damage of the race on `layoutId`. */
export const countReading = (
  count: DamageCount,
  reading: Reading,
  layoutId: number,
): DamageCount => {
  const { atMs, sessionPhase, finishStatus, parts } = reading;
  if (
    reading.gameMode !== SINGLE_RACE ||
    reading.sessionType !== RACE_SESSION ||
    reading.layoutId !== layoutId ||
    reading.inReplay !== 0
  )
    return count;
  if (sessionPhase >= 1 && sessionPhase < GREEN_FLAG)
    return { ...count, onGrid: true };
  if (
    (sessionPhase !== GREEN_FLAG && sessionPhase !== CHEQUERED_FLAG) ||
    PARTS.some((part) => parts[part] < 0)
  )
    return count;

  // Not on the grid itself: the results may show it too, before the import
  const isNewRace =
    count.onGrid && sessionPhase === GREEN_FLAG && finishStatus === RACING;
  const { damage, last, lastHitAtMs, finished } = isNewRace
    ? NO_READINGS
    : count;
  if (finished) return count;
  if (finishStatus === FINISHED) return { ...count, finished: true };

  const drops = eachPart((part) =>
    Math.max(0, (last?.[part] ?? parts[part]) - parts[part]),
  );
  const isHit = PARTS.some((part) => drops[part] >= MIN_DAMAGE);
  const isNewHit =
    isHit && (lastHitAtMs === undefined || atMs - lastHitAtMs >= SAME_HIT_MS);
  return {
    damage: {
      parts: eachPart((part) => (damage?.parts[part] ?? 0) + drops[part]),
      hits: (damage?.hits ?? 0) + (isNewHit ? 1 : 0),
    },
    last: parts,
    lastHitAtMs: isHit ? atMs : lastHitAtMs,
    finished: false,
    onGrid: false,
  };
};
