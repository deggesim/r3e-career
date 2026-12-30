import type { Career, Loan } from "./careerYear";
import { balanceOf } from "./championship";
import { LOANS } from "./rules";

type Terms = Omit<Loan, "paid">;

/** Of the whole loan, when it is paid back race by race. */
export const interestOf = ({ amount, rate }: Terms): number =>
  Math.round(amount * rate);

/** Equal ones but the last, which takes the rounding. */
const usualInstalmentOf = (loan: Terms): number =>
  Math.ceil((loan.amount + interestOf(loan)) / loan.races);

/** What the instalments not paid yet add up to. */
export const leftOf = (loan: Loan): number =>
  loan.amount + interestOf(loan) - usualInstalmentOf(loan) * loan.paid;

/** The next one. */
export const instalmentOf = (loan: Loan): number =>
  Math.min(usualInstalmentOf(loan), leftOf(loan));

/** To close the loan now: the capital of the instalments not paid yet, without their interest. */
export const payoffOf = ({ amount, races, paid }: Loan): number =>
  Math.round((amount * (races - paid)) / races);

/** Undefined after the last one. */
export const afterInstalment = (loan: Loan): Loan | undefined =>
  loan.paid + 1 < loan.races ? { ...loan, paid: loan.paid + 1 } : undefined;

/** Always true above zero: the bank lends to who only wants more money, too. */
export const covers = ({ amount }: Terms, balance: number): boolean =>
  amount + balance >= 0;

/**
 * Below zero the driver must take a loan before the next race. With one already open, or when
 * none is enough, the career is over. Undefined while the bank has nothing to ask.
 */
export const bankStatusOf = (
  career: Career,
): "loan-needed" | "bankrupt" | undefined => {
  const balance = balanceOf(career);
  if (balance >= 0) return undefined;
  return !career.loan && LOANS.some((loan) => covers(loan, balance))
    ? "loan-needed"
    : "bankrupt";
};
