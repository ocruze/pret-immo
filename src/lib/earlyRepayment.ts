import { buildLoanSchedule, calculateInsurancePerMonth, calculateLoanTotals, HALF_CENT, toMonthlyRate, type AmortizationRow, type Insurance } from "./loan";

const FEE_INTEREST_MONTHS = 6;
const FEE_CAPITAL_SHARE = 0.03;
// The contract may refuse a payment of this share of the borrowed capital or less (Code de la consommation, L313-47).
const REFUSABLE_SHARE = 0.1;

export type OneOffPaymentEffect = "shorten" | "reduceInstallment";

// A one-off payment as entered. A value of undefined means an empty field.
export type OneOffPaymentInput = {
    amount: number | undefined;
    installmentNumber: number | undefined;
    effect: OneOffPaymentEffect;
    // Undefined: the user did not change it, so the legal maximum applies.
    earlyRepaymentFee: number | undefined;
};

type EarlyRepaymentParams = {
    principal: number;
    interestRate: number;
    totalMonths: number;
    insurance: Insurance;
    oneOffPayments: OneOffPaymentInput[];
};

// The most the bank may ask for a one-off payment: six months of interest on the repaid capital, and at most 3 % of the capital
// remaining before the payment (Code de la consommation, R313-25).
const calculateMaximumFee = (repaid: number, capitalBefore: number, interestRate: number): number =>
    Math.min(repaid * toMonthlyRate(interestRate) * FEE_INTEREST_MONTHS, capitalBefore * FEE_CAPITAL_SHARE);

// What happens to an entered one-off payment.
export type OneOffPaymentOutcome =
    // No amount or no installment number: it does not count.
    | { status: "incomplete" }
    // The loan is already repaid at its installment: it does not count, and it has no fee.
    | { status: "afterEnd" }
    | {
          status: "counted";
          // The part of the amount that repays capital, and the capital remaining before the payment.
          repaid: number;
          capitalBefore: number;
          maximumFee: number;
          fee: number;
          isAtLegalMaximum: boolean;
          // The amount is the whole remaining capital or more: the loan is over.
          isPayingOff: boolean;
          // The contract may refuse it. Never the case of a payment that repays the loan.
          isAtMostTenPercent: boolean;
      };

const isComplete = ({ amount, installmentNumber }: OneOffPaymentInput): boolean => (amount ?? 0) > 0 && installmentNumber !== undefined;

// A month of the loan with early repayment. The one-off payment comes right after the installment: it is not in the amortization.
type EarlyRepaymentRow = AmortizationRow & { oneOffPayment: number };

// The months of the loan with early repayment, one after the other.
const buildMonths = (params: EarlyRepaymentParams, originalInstallment: number) => {
    const { principal, interestRate, totalMonths, oneOffPayments } = params;
    const monthlyRate = toMonthlyRate(interestRate);
    const rows: EarlyRepaymentRow[] = [];
    let capital = principal;
    let installment = originalInstallment;
    // The first month of the installment in force, and whether a one-off payment lowered it.
    let installmentStart = 1;
    let hasReducedInstallment = false;
    // A payment that no month reaches stays after the end of the loan.
    const outcomes: OneOffPaymentOutcome[] = oneOffPayments.map((payment) => ({ status: isComplete(payment) ? "afterEnd" : "incomplete" }));

    for (let month = 1; month <= totalMonths && capital >= HALF_CENT; month++) {
        const capitalBefore = capital;
        const interest = capitalBefore * monthlyRate;
        let amortization = Math.min(Math.max(installment - interest, 0), capitalBefore);
        if (capitalBefore - amortization < HALF_CENT) amortization = capitalBefore;
        capital = capitalBefore - amortization;

        // The payments of the month, in the order of the list.
        let oneOffPayment = 0;
        for (const [index, payment] of oneOffPayments.entries()) {
            if (payment.installmentNumber !== month || !isComplete(payment) || capital === 0) continue;
            const amount = payment.amount ?? 0;
            const isPayingOff = amount > capital - HALF_CENT;
            const repaid = isPayingOff ? capital : amount;
            const maximumFee = calculateMaximumFee(repaid, capital, interestRate);
            const fee = payment.earlyRepaymentFee ?? maximumFee;
            outcomes[index] = {
                status: "counted",
                repaid,
                capitalBefore: capital,
                maximumFee,
                fee,
                isAtLegalMaximum: Math.abs(fee - maximumFee) < HALF_CENT,
                isPayingOff,
                isAtMostTenPercent: !isPayingOff && amount - principal * REFUSABLE_SHARE < HALF_CENT,
            };

            // The installment falls like the capital: the end date planned before this payment does not move.
            // A payment that repays the loan leaves no installment to lower.
            if (payment.effect === "reduceInstallment" && !isPayingOff) {
                installment *= (capital - repaid) / capital;
                installmentStart = month + 1;
                hasReducedInstallment = true;
            }
            capital -= repaid;
            oneOffPayment += repaid;
        }

        rows.push({ month, capitalBefore, interest, amortization, installment: interest + amortization, capitalAfter: capital, oneOffPayment });
    }

    return { rows, installment, installmentStart, hasReducedInstallment, outcomes };
};

const totalsOf = (amortizationTable: AmortizationRow[], insurancePerMonth: number[]) => {
    const totals = calculateLoanTotals({ amortizationTable, insurancePerMonth, applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false });
    return { durationMonths: amortizationTable.length, interest: totals.totalInterest, insurance: totals.totalInsurance };
};

// What the early repayments change, compared with the loan without them.
export const simulateEarlyRepayment = (params: EarlyRepaymentParams) => {
    const schedule = buildLoanSchedule(params);
    const { rows, installment, installmentStart, hasReducedInstallment, outcomes } = buildMonths(params, schedule.installment);
    const insurancePerMonth = calculateInsurancePerMonth(rows, params.insurance);

    const original = { installment: schedule.installment, installmentStart: 1, ...totalsOf(schedule.amortizationTable, schedule.insurancePerMonth) };
    const simulated = { installment, installmentStart, ...totalsOf(rows, insurancePerMonth) };

    const interestSaved = original.interest - simulated.interest;
    const insuranceSaved = original.insurance - simulated.insurance;
    const earlyRepaymentFees = outcomes.reduce((sum, outcome) => sum + (outcome.status === "counted" ? outcome.fee : 0), 0);

    return {
        original,
        simulated,
        oneOffPayments: outcomes,
        hasReducedInstallment,
        monthsGained: original.durationMonths - simulated.durationMonths,
        interestSaved,
        insuranceSaved,
        earlyRepaymentFees,
        // Negative: the fees are higher than the savings.
        netSaving: interestSaved + insuranceSaved - earlyRepaymentFees,
        amortizationTable: rows,
        insurancePerMonth,
    };
};

export type OneOffPaymentErrors = { amount?: string; installmentNumber?: string; earlyRepaymentFee?: string };

// A payment without amount or without number is not an error: it is to complete. A negative amount or fee always is.
export const validateEarlyRepayment = (params: { oneOffPayments: OneOffPaymentInput[]; totalMonths: number }): { oneOffPayments: OneOffPaymentErrors[] } => {
    // The last installment has nothing left to shorten or to lower.
    const lastNumber = params.totalMonths - 1;
    const isNumber = (value: number) => Number.isInteger(value) && value >= 1 && value <= lastNumber;

    return {
        oneOffPayments: params.oneOffPayments.map(({ amount, installmentNumber, earlyRepaymentFee }) => {
            const errors: OneOffPaymentErrors = {};
            if (amount !== undefined && amount < 0) errors.amount = "Le montant ne peut pas être négatif";
            if (installmentNumber !== undefined && !isNumber(installmentNumber)) {
                errors.installmentNumber = `Le numéro de la mensualité doit être compris entre 1 et ${lastNumber}`;
            }
            if (earlyRepaymentFee !== undefined && earlyRepaymentFee < 0) errors.earlyRepaymentFee = "Les indemnités ne peuvent pas être négatives";
            return errors;
        }),
    };
};
