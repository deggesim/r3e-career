import { expect, it } from "vitest";
import { MENU, type Page } from "./launcher";
import { PAGE, readOwnedPictures } from "./ownedImporter";

const START = `${MENU}news`;
const car = (id: number) => `local://images/1/carlivery_image_${id}.webp`;
const track = (id: number) =>
  `local://images/1/track_fullsizesignatureimage_${id}.webp`;

/** A menu whose lists fill as they are asked: each answer is the next of its list, the last one stays. */
const fakeMenu = ({
  declared = [2, 1],
  cars = [[car(1), car(2)]],
  tracks = [[track(9)]],
}: {
  declared?: number[];
  cars?: string[][];
  tracks?: string[][];
} = {}) => {
  const visited: string[] = [];
  let asked = 0;
  let list = cars;
  const menu = {
    open: async (): Promise<Page> => ({ type: "page", url: START }),
    evaluate: async (_page: Page, expression: string): Promise<unknown> => {
      asked++;
      if (expression === PAGE.address) return START;
      if (expression === PAGE.profile) return "/users/ada";
      if (expression === PAGE.counts) return declared;
      if (expression === PAGE.openTracks) {
        list = tracks;
        return true;
      }
      if (expression === PAGE.pictures)
        return list.length > 1 ? list.shift() : list[0];
      visited.push(expression);
      return undefined;
    },
    sleep: async () => {},
  };
  return { menu, visited, asked: () => asked };
};

const always = () => true;

it("waits until the lists are full, and goes back", async () => {
  const { menu, visited } = fakeMenu({
    declared: [2, 2],
    cars: [[car(1)], [car(1), car(2)]],
    tracks: [[car(1)], [track(8)], [track(8), track(9)]],
  });
  expect(await readOwnedPictures(menu, always)).toEqual({
    cars: { declared: 2, pictures: [car(1), car(2)] },
    tracks: { declared: 2, pictures: [track(8), track(9)] },
  });
  expect(visited).toEqual([
    PAGE.goTo("/users/ada/owned-content"),
    PAGE.goTo(START),
  ]);
});

it("accepts a list that stops short of the declared number", async () => {
  const { menu } = fakeMenu({ declared: [3, 1] });
  expect(await readOwnedPictures(menu, always)).toMatchObject({
    cars: { declared: 3, pictures: [car(1), car(2)] },
  });
});

it("goes back where it was when the page gives nothing", async () => {
  const { menu, visited } = fakeMenu({ cars: [[]] });
  expect(await readOwnedPictures(menu, always)).toEqual({
    failure: "unreadable",
  });
  expect(visited.at(-1)).toBe(PAGE.goTo(START));
});

it("says when the menu cannot be opened", async () => {
  const { menu, asked } = fakeMenu();
  menu.open = async () => {
    throw new Error("closed");
  };
  expect(await readOwnedPictures(menu, always)).toEqual({ failure: "no-menu" });
  expect(asked()).toBe(0);
});

it("does not move the menu when already cancelled", async () => {
  const { menu, visited } = fakeMenu();
  await readOwnedPictures(menu, () => false);
  expect(visited).toEqual([]);
});

it("asks again after a menu that does not answer", async () => {
  const { menu } = fakeMenu();
  const answer = menu.evaluate;
  let failed = false;
  menu.evaluate = async (page, expression) => {
    if (!failed) {
      failed = true;
      throw new Error("The game's page did not answer.");
    }
    return answer(page, expression);
  };
  expect(await readOwnedPictures(menu, always)).toMatchObject({
    cars: { declared: 2 },
  });
});

it("is done only when the menu is back, also when cancelled while reading", async () => {
  const { menu } = fakeMenu({ cars: [[]] });
  const answer = menu.evaluate;
  let wanted = true;
  // The new page takes a few asks to replace the old one
  let pending = 0;
  let address = START;
  menu.evaluate = async (page, expression) => {
    if (expression === PAGE.address) {
      if (pending > 0 && --pending === 0) address = START;
      return address;
    }
    if (expression === PAGE.pictures) wanted = false;
    if (expression === PAGE.goTo(START)) pending = 3;
    else if (expression.startsWith("location.assign")) address = "owned";
    return answer(page, expression);
  };
  await readOwnedPictures(menu, () => wanted);
  expect(address).toBe(START);
});

it("minimizes the game after reading, unless cancelled", async () => {
  let minimized = 0;
  const { menu } = fakeMenu();
  const minimize = async () => {
    minimized++;
  };
  await readOwnedPictures({ ...menu, minimize }, always);
  expect(minimized).toBe(1);
  await readOwnedPictures({ ...fakeMenu().menu, minimize }, () => false);
  expect(minimized).toBe(1);
});
