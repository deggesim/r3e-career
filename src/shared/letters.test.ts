import { describe, expect, it } from "vitest";
import { applyCareerEvent, startCareer } from "../core/careerEngine";
import type {
  Career,
  CareerEvent,
  CareerMessage,
  Contract,
} from "../core/careerYear";
import type { CareerCatalog } from "../core/catalog";
import { nextRaceOf } from "../core/championship";
import type { Damage } from "../core/damage";
import { careerCatalog, raceResult } from "../core/fixtures";
import { SPONSOR_GOALS, type SponsorGoal } from "../core/ladder";
import { sponsorsOf } from "../core/sponsors";
import { createI18n, LANGUAGES, type Language } from "./i18n";
import { letterOf, type Letter } from "./letters";
import { dateText } from "./texts";

const CLIO = "clio-cup";

const play = (career: Career, ...events: CareerEvent[]): Career =>
  events.reduce(
    (current, event) => applyCareerEvent(current, event, careerCatalog),
    career,
  );

/** In the Clio Cup, in the free seat, ready for the first race. */
const signed = (
  sponsor?: SponsorGoal,
  contract: Partial<Contract> = { rookie: true },
): Career => {
  const career = startCareer(
    {
      createdAt: "2026-12-26T06:00:00.000Z",
      seed: "seed",
      driverName: "Ada Berg",
      ownedCarIds: careerCatalog.series.flatMap(({ seats }) =>
        seats.map(({ carId }) => carId),
      ),
      ownedTrackIds: careerCatalog.tracks.map(({ id }) => id),
      raceMinutes: 20,
    },
    careerCatalog,
  );
  const offer = career.year.offers.find(({ seriesId }) => seriesId === CLIO)!;
  delete offer.contract.price;
  delete offer.contract.rookie;
  Object.assign(offer.contract, contract);
  return play(
    career,
    {
      type: "contracts-signed",
      seats: [{ seriesId: CLIO, liveryId: offer.contract.liveryId, sponsor }],
    },
    { type: "ai-level-set", seriesId: CLIO, level: 95 },
  );
};

/** The next race, in this place. Null: the player leaves it. */
const race = (
  career: Career,
  place: number | null,
  damage?: Damage,
): Career => {
  const { championship, index } = nextRaceOf(career.year)!;
  const { seriesId, contract, grid } = championship;
  const { liveryId } = contract;
  const order = grid.filter((id) => id !== liveryId);
  order.splice((place ?? 1) - 1, 0, liveryId);
  const report = raceResult(
    order,
    liveryId,
    place === null ? { [liveryId]: { raceTimeMs: undefined, laps: 5 } } : {},
  );
  return play(
    career,
    { type: "race-launched", seriesId, round: index, atMs: 1 },
    { type: "result-accepted", seriesId, round: index, report, damage },
  );
};

const races = (career: Career, ...places: (number | null)[]): Career =>
  places.reduce((current, place) => race(current, place), career);

const all = (place: number) => Array<number>(8).fill(place);

const lettersOf = (
  career: Career,
  language: Language = "en",
  catalog: CareerCatalog = careerCatalog,
): (Letter & { kind: CareerMessage["kind"] })[] =>
  career.messages.map((message) => ({
    kind: message.kind,
    ...letterOf(message, career, catalog, createI18n(language))!,
  }));

const last = (career: Career, kind: CareerMessage["kind"]): Letter =>
  lettersOf(career).findLast((letter) => letter.kind === kind)!;

const textOf = ({ paragraphs }: Letter) => paragraphs.join(" ");

const roundsOf = (career: Career) => career.year.championships[0]!.rounds;
const contractOf = (career: Career) => career.year.championships[0]!.contract;
const damaged: Damage = {
  parts: { engine: 0.1, transmission: 0, aerodynamics: 0, suspension: 0 },
  hits: 1,
};

describe("a team", () => {
  it("welcomes the driver, with the target and the first race", () => {
    const career = signed();
    const { teamName, target, liveryId } = contractOf(career);
    const letter = last(career, "team-welcome");
    expect(letter).toMatchObject({
      from: { kind: "team", name: teamName, liveryId },
      date: "2026-01-01",
      greeting: "Hi Ada Berg,",
      signature: `Sporting management, ${teamName}`,
    });
    expect(textOf(letter)).toContain("free seat");
    expect(textOf(letter)).toContain(`top ${target}`);
    expect(textOf(letter)).toContain(
      dateText("en", roundsOf(career)[0]!.date, "long"),
    );
  });

  it("knows who paid, who is hired and who was already there", () => {
    const welcome = (career: Career) =>
      last(career, "team-welcome").paragraphs[0];
    expect(welcome(signed(undefined, { price: 2500 }))).toContain("€2,500");
    expect(welcome(signed(undefined, {}))).toMatch(/pay you €[\d,]+/);
    const second = play(races(signed(), ...all(1)), {
      type: "next-year-started",
    });
    const renewal = second.year.offers.find(({ isRenewal }) => isRenewal)!;
    expect(
      welcome(
        play(second, {
          type: "contracts-signed",
          seats: [{ seriesId: CLIO, liveryId: renewal.contract.liveryId }],
        }),
      ),
    ).toContain("another year together");
  });

  it("comments each kind of race", () => {
    const { target } = contractOf(signed());
    const subject = (place: number | null) =>
      last(races(signed(), place), "race-comment").subject;
    expect(
      [1, 3, target, target + 3, target + 4, null].map((place) =>
        subject(place).replace(/Track \d/, "Track"),
      ),
    ).toEqual([
      "Victory at Track",
      "P3 at Track: on the podium",
      `P${target} at Track`,
      `P${target + 3} at Track: just short`,
      `P${target + 4} at Track: too far back`,
      "Track: not classified",
    ]);
  });

  it("never repeats itself in two races in a row", () => {
    const comments = lettersOf(races(signed(), 5, 5, 5, 5))
      .filter(({ kind }) => kind === "race-comment")
      .map(({ paragraphs }) => paragraphs[0]);
    expect(new Set(comments.slice(0, 3)).size).toBe(3);
    expect(comments[3]).toBe(comments[0]);
  });

  it("tells trust, repairs and the next race", () => {
    const career = race(signed(), contractOf(signed()).target - 2, damaged);
    const letter = last(career, "race-comment");
    expect(letter.date).toBe(roundsOf(career)[0]!.date);
    expect(textOf(letter)).toContain("+2, now 52 out of 100");
    // Half of 1,000
    expect(textOf(letter)).toContain("€500");
    expect(textOf(letter)).toContain(
      dateText("en", roundsOf(career)[1]!.date, "long"),
    );
  });

  it("does not mention repairs when the damage was not read", () => {
    expect(textOf(last(races(signed(), 5), "race-comment"))).not.toContain("€");
  });

  it("knows the last race, but not of a championship that was left", () => {
    expect(textOf(last(races(signed(), ...all(5)), "race-comment"))).toContain(
      "last race of the championship",
    );
    const left = play(races(signed(), 5), {
      type: "championship-withdrawn",
      seriesId: CLIO,
    });
    const text = textOf(last(left, "race-comment"));
    expect(text).not.toMatch(/last race|Next race/);
  });

  it("names a track that left the game by its number", () => {
    const career = races(signed(), 5);
    const [letter] = lettersOf(career, "en", {
      ...careerCatalog,
      tracks: [],
    }).filter(({ kind }) => kind === "race-comment");
    expect(letter!.subject).toContain(
      `Layout ${roundsOf(career)[0]!.layoutId}`,
    );
    expect(textOf(letter!)).toContain(
      `Layout ${roundsOf(career)[1]!.layoutId}`,
    );
  });

  it("warns when trust is low", () => {
    const career = races(signed(), null, null);
    expect(textOf(last(career, "trust-low"))).toMatch(/30 out of 100.*40/);
  });

  it("does not warn of a risk when the championship is over", () => {
    const { target } = contractOf(signed());
    // 50, 48, 46... and under 40 only in the last race
    const career = races(
      signed(),
      ...Array<number>(7).fill(target + 1),
      target + 8,
    );
    const letter = last(career, "trust-low");
    expect(letter.subject).not.toContain("risk");
    expect(textOf(letter)).toMatch(/ends .*35 out of 100.*not offer/);
    expect(textOf(letter)).not.toMatch(/If it|wins back/);
  });

  it("does not call a renewal the return of who was dropped, or had left", () => {
    const again = (first: Career) => {
      const second = play(first, { type: "next-year-started" });
      const { liveryId, teamName } = contractOf(signed());
      const offer = second.year.offers.find(
        ({ seriesId }) => seriesId === CLIO,
      )!;
      // The same team, which the winter can still draw for the free seat
      Object.assign(offer.contract, { liveryId, teamName, rookie: true });
      delete offer.contract.price;
      return last(
        play(second, {
          type: "contracts-signed",
          seats: [{ seriesId: CLIO, liveryId }],
        }),
        "team-welcome",
      ).paragraphs[0];
    };
    expect(again(races(signed(), ...all(1)))).toContain("another year");
    expect(again(races(signed(), ...all(20)))).toContain("free seat");
    const left = play(races(signed(), 1), {
      type: "championship-withdrawn",
      seriesId: CLIO,
    });
    expect(again(left)).toContain("free seat");
  });

  it("does not announce a race that a bankrupt driver will never run", () => {
    expect(textOf(last(ruined, "race-comment"))).not.toMatch(
      /Next race|last race/,
    );
  });

  it("closes a championship by what it asked", () => {
    const { target } = contractOf(signed());
    const closed = (place: number) =>
      last(races(signed(), ...all(place)), "championship-closed");
    expect(textOf(closed(1))).toContain("title");
    expect(textOf(closed(target))).toContain("You did what we asked");
    const missed = races(signed(), ...all(target + 1));
    const letter = last(missed, "championship-closed");
    expect(textOf(letter)).toContain("not what we had asked");
    expect(textOf(letter)).toContain(`${target + 1}.0`);
    expect(letter.date).toBe(roundsOf(missed).at(-1)!.date);
  });

  it("names the bonus only when it pays it", () => {
    const closed = (place: number, targetBonus?: number) =>
      textOf(
        last(
          races(signed(undefined, { targetBonus }), ...all(place)),
          "championship-closed",
        ),
      );
    expect(closed(1, 1500)).toContain("€1,500");
    expect(closed(1)).not.toContain("bonus");
    expect(closed(24, 1500)).not.toContain("bonus");
  });

  it("does not round an average into the target", () => {
    const { target } = contractOf(signed());
    // One place over in a race of 25 would be 0.04: the letter must follow the real average
    const career = races(signed(), ...all(target));
    const params = { finalPosition: 5, averagePlace: target, target };
    const over = races(signed(), ...all(target).with(0, target + 1));
    const message = {
      ...over.messages.find(({ kind }) => kind === "championship-closed")!,
      params,
    };
    expect(
      textOf(letterOf(message, over, careerCatalog, createI18n("en"))!),
    ).toContain("not what we had asked");
    expect(career.year.phase).toBe("finished");
  });
});

it("never repeats a comment in two races in a row of two teams", () => {
  let career = signed();
  const [first] = career.year.championships;
  // The same dates, a day later, in another series
  const second = {
    ...first!,
    seriesId: "mazda-mx5-cup",
    rounds: first!.rounds.map((round) => ({
      ...round,
      date: round.date.replace(/\d$/, (day) => String((Number(day) + 1) % 10)),
    })),
  };
  career = {
    ...career,
    year: { ...career.year, championships: [first!, second] },
  };
  while (career.year.phase === "racing") career = race(career, 1);
  const comments = lettersOf(career)
    .filter(({ kind }) => kind === "race-comment")
    .map(({ paragraphs }) => paragraphs[0]);
  expect(comments).toHaveLength(16);
  comments.forEach((comment, i) => expect(comment).not.toBe(comments[i + 1]));
});

describe("a sponsor", () => {
  it.each(SPONSOR_GOALS)("asks for its goal: %s", (goal) => {
    const career = signed(goal);
    const brand = sponsorsOf(career.seed, 2026)[goal];
    const letter = last(career, "sponsor-signed");
    expect(letter).toMatchObject({
      from: { kind: "sponsor", name: brand.name, brand },
      date: "2026-01-01",
      greeting: "Dear Ada Berg,",
      signature: `Sponsorship office, ${brand.name}`,
    });
    expect(letter.paragraphs[0]).toMatch(
      {
        reliability: /classified in every race/,
        clean: /4 hits/,
        results: /top \d+ on average/,
        podium: /top 3/,
      }[goal],
    );
  });

  it("pays, or takes back twice, or loses a driver who leaves", () => {
    const met = last(races(signed("clean"), ...all(5)), "sponsor-closed");
    expect(textOf(met)).toContain("€2,000 more");
    const missed = last(races(signed("podium"), ...all(5)), "sponsor-closed");
    expect(textOf(missed)).toContain("€12,000");
    const one = races(signed("clean"), 5);
    const [clio] = one.year.championships;
    const other = {
      ...clio!,
      seriesId: "mazda-mx5-cup",
      sponsor: undefined,
      rounds: [{ ...clio!.rounds[0]!, date: "2026-07-07" }],
    };
    const left = last(
      play(
        { ...one, year: { ...one.year, championships: [clio!, other] } },
        { type: "championship-withdrawn", seriesId: CLIO },
      ),
      "sponsor-closed",
    );
    expect(left.subject).toContain("You left");
    // The day of the withdrawal: another championship may have gone on since its last race
    expect(left.date).toBe("2026-07-07");
    expect(textOf(left)).toContain("€4,000");
  });
});

/** A small loan taken and paid off, then one that ends in bankruptcy. */
const ruined = race(
  play(
    signed("clean"),
    { type: "loan-taken", amount: 5000 },
    { type: "loan-repaid" },
    { type: "loan-taken", amount: 5000 },
  ),
  20,
  { ...damaged, parts: { ...damaged.parts, engine: 5 } },
);

it("the bank writes the terms, the end of a loan and the bankruptcy", () => {
  const bank = { from: { kind: "bank", name: "Your bank" } };
  const granted = last(ruined, "loan-granted");
  expect(granted).toMatchObject({ ...bank, date: "2026-01-01" });
  expect(granted.subject).toContain("€5,000");
  expect(textOf(granted)).toMatch(/8 instalments.*€657.*€250/);
  expect(last(ruined, "loan-repaid")).toMatchObject(bank);
  expect(last(ruined, "bankrupt")).toMatchObject({
    ...bank,
    date: roundsOf(ruined)[0]!.date,
  });
});

describe("the agent", () => {
  it("sums up the year by the reputation", () => {
    const up = last(races(signed(), ...all(1)), "year-summary");
    expect(up).toMatchObject({ from: { kind: "agent", name: "Your agent" } });
    expect(textOf(up)).toMatch(/has grown: \+17, now 37/);
    expect(up.date).toBe(roundsOf(races(signed(), ...all(1))).at(-1)!.date);
    const down = play(races(signed(), 5), {
      type: "championship-withdrawn",
      seriesId: CLIO,
    });
    expect(textOf(last(down, "year-summary"))).toMatch(/dropped: -10, now 10/);
    // Nothing was raced: no date and no change
    const none = play(signed(), {
      type: "championship-withdrawn",
      seriesId: CLIO,
    });
    const same = last(none, "year-summary");
    expect(textOf(same)).toContain("stays at 20");
    expect(same.date).toBeUndefined();
  });

  it("counts the offers", () => {
    const second = play(races(signed(), ...all(1)), {
      type: "next-year-started",
    });
    const letter = last(second, "offers-open");
    expect(textOf(letter)).toContain(`${second.year.offers.length} offers`);
    expect(letter.date).toBe("2027-01-01");
  });
});

it("leaves out a message it cannot place", () => {
  const career = signed();
  const message = career.messages[0]!;
  const read = (changes: object) =>
    letterOf(
      { ...message, ...changes },
      career,
      careerCatalog,
      createI18n("en"),
    );
  expect(read({ seriesId: "gone" })).toBeUndefined();
  expect(read({ year: 1999 })).toBeUndefined();
  expect(read({ kind: "from-the-future" })).toBeUndefined();
});

it.each(LANGUAGES.map(({ code }) => code))(
  "fills every value and keeps its length in %s",
  (code) => {
    const { target } = contractOf(signed());
    const careers = [
      ruined,
      ...SPONSOR_GOALS.map((goal) => races(signed(goal), ...all(target))),
      play(races(signed(), ...all(1)), { type: "next-year-started" }),
      races(signed("podium"), ...all(1)),
      races(signed(undefined, { price: 2500 }), ...all(target + 2)),
      races(signed(undefined, {}), ...all(target + 6)),
      races(signed(), ...all(3)),
      races(signed(), null, null, null, null),
      play(races(signed("clean"), 5), {
        type: "championship-withdrawn",
        seriesId: CLIO,
      }),
    ];
    for (const letter of careers.flatMap((career) => lettersOf(career, code))) {
      // A missing key would show as itself, for example "race.win.1"
      expect(JSON.stringify(letter)).not.toMatch(
        /{{|undefined|NaN|[a-z]\.[A-Za-z0-9]+[".]/,
      );
      expect(letter.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(letter.paragraphs.length).toBeLessThanOrEqual(4);
    }
  },
);
