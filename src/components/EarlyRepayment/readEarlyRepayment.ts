import { getDefaultIncreaseStart, simulateEarlyRepayment, validateEarlyRepayment, type OneOffPaymentInput } from "../../lib/earlyRepayment";
import { listInstallmentIncreaseErrorFields, listOneOffPaymentErrorFields } from "../../lib/errorFields";
import { readFirstInstallment } from "../../lib/installmentDate";
import type { Insurance } from "../../lib/loan";
import { numberFromInput } from "../../lib/number";
import type { EarlyRepaymentState, OneOffPaymentValues } from "./useEarlyRepayment";

const toInput = ({ amount, installmentNumber, effect, earlyRepaymentFee }: OneOffPaymentValues): OneOffPaymentInput => ({
    amount: numberFromInput(amount),
    installmentNumber: numberFromInput(installmentNumber),
    effect,
    // An emptied field counts as 0 €: only an unchanged one follows the legal maximum.
    earlyRepaymentFee: earlyRepaymentFee === null ? undefined : (numberFromInput(earlyRepaymentFee) ?? 0),
});

type Loan = { principal: number; interestRate: number; durationYears: number; insurance: Insurance };

// What the user entered on the screen of the early repayment, and what it changes on the loan.
// The screen and the chart and table under it read the same result.
export const readEarlyRepayment = (state: EarlyRepaymentState, { principal, interestRate, durationYears, insurance }: Loan) => {
    const totalMonths = durationYears * 12;
    const inputs = state.oneOffPayments.map(toInput);
    const increaseStart = state.increaseStart ?? getDefaultIncreaseStart(totalMonths);
    const installmentIncrease = { amount: numberFromInput(state.increaseAmount), installmentNumber: numberFromInput(increaseStart) };
    const firstYear = numberFromInput(state.firstYear);
    const errors = validateEarlyRepayment({ oneOffPayments: inputs, installmentIncrease, firstYear, totalMonths });
    // The year of the first installment only serves the dates: its error keeps the result, and it is not in this list.
    const errorFields = [
        ...listInstallmentIncreaseErrorFields(errors.installmentIncrease),
        ...listOneOffPaymentErrorFields(state.oneOffPayments.map(({ id }, index) => ({ id, errors: errors.oneOffPayments[index] }))),
    ];
    const firstInstallment = readFirstInstallment(numberFromInput(state.firstMonth), firstYear);
    // Null during an error: nothing is calculated.
    const simulation =
        errorFields.length > 0
            ? null
            : simulateEarlyRepayment({ principal, interestRate, totalMonths, insurance, installmentIncrease, oneOffPayments: inputs });

    return { totalMonths, inputs, increaseStart, errors, errorFields, firstInstallment, simulation };
};

export type EarlyRepaymentReading = ReturnType<typeof readEarlyRepayment>;
