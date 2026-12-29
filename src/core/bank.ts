import type { Career, Loan } from "./careerYear";
import { balanceOf } from "./championship";
import { LOANS } from "./rules";

/** Paid at the end of every year in which the loan is open. */
export const interestOf = ({ amount, rate }: Loan): number =>
  Math.round(amount * rate);

export const covers = ({ amount }: Loan, balance: number): boolean =>
  balance < 0 && amount + balance >= 0;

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

/** The bank takes the interest, then the whole loan if the balance covers it. */
export const closeYear = (
  balance: number,
  loan: Loan | undefined,
): { balance: number; loan?: Loan; interest?: number; repaid?: number } => {
  if (!loan) return { balance };
  const interest = interestOf(loan);
  const left = balance - interest;
  return left >= loan.amount
    ? { balance: left - loan.amount, interest, repaid: loan.amount }
    : { balance: left, loan, interest };
};
