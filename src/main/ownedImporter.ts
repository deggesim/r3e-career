/**
 * Reads what the player owns from RaceRoom's menu, which is signed in already: it goes to their
 * owned content page, takes the addresses of the pictures and puts the menu back where it was.
 */
import {
  idsOf,
  PICTURE_IDS,
  type Listed,
  type OwnedPictures,
} from "../core/ownedContent";
import type { ImportFailure } from "../shared/contracts";
import type { Page } from "./launcher";

export type ImportOutcome = OwnedPictures | { failure: ImportFailure };

// The two tabs of the page have no address: they are the header's links with a number, cars first
const TABS = `[...document.querySelectorAll("header a:not([href])")].filter((a) => /[0-9]/.test(a.textContent))`;

export const PAGE = {
  address: "location.href",
  profile: `document.querySelector('nav a[href^="/users/"]')?.getAttribute("href")`,
  counts: `${TABS}.map((a) => Number(a.textContent.replace(/[^0-9]/g, "")))`,
  pictures: `[...document.images].map((image) => image.getAttribute("src") ?? "")`,
  openTracks: `${TABS}[1].click(), true`,
  goTo: (address: string) => `location.assign(${JSON.stringify(address)})`,
};

const MAX_ASKS = 30;
/** A list that did not grow for this many asks is not going to. */
const STILL_ASKS = 5;
const ASK_EVERY_MS = 1000;

type Menu = {
  open: () => Promise<Page>;
  evaluate: (page: Page, expression: string) => Promise<unknown>;
  sleep: (ms: number) => Promise<unknown>;
  minimize?: () => Promise<void>;
};

export const readOwnedPictures = async (
  { open, evaluate, sleep, minimize }: Menu,
  isWanted: () => boolean,
): Promise<ImportOutcome> => {
  const unreadable = { failure: "unreadable" } as const;
  let page: Page;
  try {
    page = await open();
  } catch (error) {
    console.warn("Import failed:", (error as Error).message);
    return { failure: "no-menu" };
  }

  /** A menu just opened, or changing page, may not answer: it is asked again. */
  const ask = async <T>(
    expression: string,
    isReady: (value: T) => boolean,
    goOn: () => boolean = isWanted,
  ): Promise<T | undefined> => {
    for (let asked = 0; asked < MAX_ASKS && goOn(); asked++) {
      const value = (await evaluate(page, expression).catch(
        () => undefined,
      )) as T | undefined;
      if (value !== undefined && value !== null && isReady(value)) return value;
      await sleep(ASK_EVERY_MS);
    }
    return undefined;
  };

  const collect = async (
    pattern: RegExp,
    declared: number,
  ): Promise<Listed> => {
    let pictures: string[] = [];
    let still = 0;
    await ask<string[]>(PAGE.pictures, (all) => {
      const found = all.filter((picture) => pattern.test(picture));
      still = found.length === pictures.length ? still + 1 : 0;
      pictures = found;
      return (
        idsOf(found, pattern).length >= declared ||
        (found.length > 0 && still >= STILL_ASKS)
      );
    });
    return { declared, pictures };
  };

  const address = await ask<string>(PAGE.address, Boolean);
  const profile = await ask<string>(PAGE.profile, Boolean);
  if (!address || !profile || !isWanted()) return unreadable;

  try {
    // The answer is lost when the page leaves: what follows waits for the new one
    await evaluate(page, PAGE.goTo(`${profile}/owned-content`)).catch(() => {});
    const counts = await ask<number[]>(PAGE.counts, (all) => all.length === 2);
    if (!counts) return unreadable;
    const cars = await collect(PICTURE_IDS.cars, counts[0]!);
    if (!(await ask(PAGE.openTracks, Boolean))) return unreadable;
    const tracks = await collect(PICTURE_IDS.tracks, counts[1]!);
    return cars.pictures.length > 0 && tracks.pictures.length > 0
      ? { cars, tracks }
      : unreadable;
  } finally {
    await evaluate(page, PAGE.goTo(address)).catch(() => {});
    // Also when cancelled: what comes next, a race or another reading, must find the menu back
    await ask<string>(
      PAGE.address,
      (now) => now === address,
      () => true,
    );
    // A cancelled reading may have left the game to a race
    if (isWanted()) await minimize?.();
  }
};
