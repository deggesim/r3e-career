import type { Career, Championship, LoanMove } from "./careerYear";
import { debriefsOf, sponsorStatusOf, targetBonusOf } from "./championship";
import { FIRST_YEAR } from "./raceDates";
import { START_BALANCE } from "./rules";

export type MovementKind =
  | "capital"
  | "seat"
  | "sponsor-advance"
  | "sponsor-bonus"
  | "sponsor-penalty"
  | "salary"
  | "prize"
  | "target-bonus"
  | "repairs"
  | "loan"
  | "instalment"
  | "payoff";

export type Movement = {
  date: string;
  /** Of the career. */
  year: number;
  kind: MovementKind;
  /** Negative when paid. */
  amount: number;
  seriesId?: string;
  /** Index in the championship's rounds. */
  round?: number;
};

/** Signing has no date: it is written on the first day of the year. */
const movementsOfChampionship = (
  championship: Championship,
  year: number,
): Movement[] => {
  const { seriesId, contract, rounds } = championship;
  const sponsor = sponsorStatusOf(championship);
  const end = rounds.at(-1)?.date ?? `${year}-01-01`;
  const signing = { date: `${year}-01-01`, year, seriesId };
  const settlement = sponsor?.settlement ?? 0;
  const debriefs = debriefsOf(championship);

  return [
    { ...signing, kind: "seat", amount: -(contract.price ?? 0) },
    { ...signing, kind: "sponsor-advance", amount: sponsor?.amount ?? 0 },
    ...debriefs.flatMap(({ money }, index) => {
      const { date, instalment } = rounds[index]!;
      const race = { date, year, seriesId, round: index };
      return [
        { ...race, kind: "salary", amount: money.salary },
        { ...race, kind: "prize", amount: money.prize },
        { ...race, kind: "repairs", amount: -(money.repairs?.paid ?? 0) },
        { ...race, kind: "instalment", amount: -(instalment ?? 0) },
      ] satisfies Movement[];
    }),
    {
      date: end,
      year,
      seriesId,
      kind: "target-bonus",
      amount: targetBonusOf(championship),
    },
    {
      date: end,
      year,
      seriesId,
      kind: settlement > 0 ? "sponsor-bonus" : "sponsor-penalty",
      amount: settlement,
    },
  ] satisfies Movement[];
};

const movementOfLoan = ({ kind, amount, date, year }: LoanMove): Movement => ({
  date,
  year,
  kind,
  amount: kind === "loan" ? amount : -amount,
});

/** Every movement of money of the career, latest first. They add up to `balanceOf`. */
export const movementsOf = ({
  year,
  history,
  loanMoves = [],
}: Career): Movement[] => {
  const loans = loanMoves.map(movementOfLoan);
  // One with the date of the signing came before it, to pay for the seat
  const isBeforeSigning = ({ date }: Movement) => date.endsWith("-01-01");
  const chronological: Movement[] = [
    {
      date: `${FIRST_YEAR}-01-01`,
      year: FIRST_YEAR,
      kind: "capital",
      amount: START_BALANCE,
    },
    ...loans.filter(isBeforeSigning),
    ...[...history, year].flatMap(({ number, championships }) =>
      championships.flatMap((each) => movementsOfChampionship(each, number)),
    ),
    ...loans.filter((loan) => !isBeforeSigning(loan)),
  ];
  // Stable: of two on the same day, the one that came later stays above
  return chronological
    .filter(({ amount }) => amount !== 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .reverse();
};

/** Latest year first, with one line for each kind of movement. */
export const annualOf = (movements: Movement[]) =>
  [...Map.groupBy(movements, ({ year }) => year)].map(([year, ofYear]) => {
    const lines = [...Map.groupBy(ofYear, ({ kind }) => kind)].map(
      ([kind, ofKind]) => ({
        kind,
        amount: ofKind.reduce((total, { amount }) => total + amount, 0),
      }),
    );
    return {
      year,
      lines,
      total: lines.reduce((total, { amount }) => total + amount, 0),
    };
  });
