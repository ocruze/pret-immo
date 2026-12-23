import { describe, expect, it } from "vitest";

import {
    getDefaultIncreaseStart,
    simulateEarlyRepayment,
    validateEarlyRepayment,
    type InstallmentIncreaseInput,
    type OneOffPaymentInput,
} from "./earlyRepayment";
import type { Insurance } from "./loan";

// The loan of the examples of the issue: 176 064 € at 3.8 % over 25 years, an installment of 910,00 €, 96 936 € of interest.
const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };
const loan = { principal: 176064, interestRate: 3.8, totalMonths: 300, insurance: noInsurance };

const shorten = (amount: number, installmentNumber: number): OneOffPaymentInput => ({
    amount,
    installmentNumber,
    effect: "shorten",
    earlyRepaymentFee: undefined,
});
const reduce = (amount: number, installmentNumber: number): OneOffPaymentInput => ({ ...shorten(amount, installmentNumber), effect: "reduceInstallment" });

const simulate = (...oneOffPayments: OneOffPaymentInput[]) => simulateEarlyRepayment({ ...loan, oneOffPayments });

// The amounts of the issue are rounded to the euro, the installments to the cent.
const euros = (value: number) => Math.round(value);
const cents = (value: number) => Math.round(value * 100) / 100;

// Months gained, interest saved and installment at the end, as the table of the issue gives them.
const outcome = (result: ReturnType<typeof simulate>) => ({
    monthsGained: result.monthsGained,
    interestSaved: euros(result.interestSaved),
    installment: cents(result.simulated.installment),
});

describe("simulateEarlyRepayment", () => {
    it.each([
        ["10 000 € avec la n° 60, finir plus tôt", [shorten(10000, 60)], 22, 10633, 910],
        ["20 000 € avec la n° 60, finir plus tôt", [shorten(20000, 60)], 43, 19886, 910],
        ["20 000 € avec la n° 60, payer moins", [reduce(20000, 60)], 0, 8584, 790.9],
        ["3 000 € finir plus tôt, puis 100 € payer moins", [shorten(3000, 60), reduce(100, 61)], 6, 3388, 909.39],
        ["3 000 € finir plus tôt, sans les 100 €", [shorten(3000, 60)], 6, 3347, 910],
        ["20 000 € payer moins, puis 15 000 € finir plus tôt", [reduce(20000, 60), shorten(15000, 120)], 31, 18810, 790.9],
    ])("%s", (_, payments, monthsGained, interestSaved, installment) => {
        expect(outcome(simulate(...payments))).toEqual({ monthsGained, interestSaved, installment });
    });
});

const increase = (amount: number, installmentNumber: number) => ({ amount, installmentNumber });
const simulateIncrease = (installmentIncrease: InstallmentIncreaseInput, ...oneOffPayments: OneOffPaymentInput[]) =>
    simulateEarlyRepayment({ ...loan, oneOffPayments, installmentIncrease });

describe("simulateEarlyRepayment: the increase of the installment", () => {
    it.each([
        ["+100 € dès la n° 1", increase(100, 1), 46, 16480, 1010],
        ["+200 € dès la n° 1", increase(200, 1), 79, 28040, 1110],
        ["+100 € dès la n° 13", increase(100, 13), 43, 15040, 1010],
    ])("%s", (_, installmentIncrease, monthsGained, interestSaved, installment) => {
        const result = simulateIncrease(installmentIncrease);

        expect(outcome(result)).toEqual({ monthsGained, interestSaved, installment });
        expect(result.installmentIncrease).toBe("counted");
        expect(result.earlyRepaymentFees).toBe(0);
    });

    it.each([
        ["+100 € dès la n° 13, 20 000 € finir plus tôt, 15 000 € payer moins", [shorten(20000, 60), reduce(15000, 120)], 78, 32882, 837.21],
        ["la même saisie, les deux versements finir plus tôt", [shorten(20000, 60), shorten(15000, 120)], 98, 35390, 1010],
    ])("%s", (_, payments, monthsGained, interestSaved, installment) => {
        expect(outcome(simulateIncrease(increase(100, 13), ...payments))).toEqual({ monthsGained, interestSaved, installment });
    });

    it("adds a later increase to the lowered installment, from which the last installment applies", () => {
        const result = simulateIncrease(increase(100, 121), reduce(20000, 60));

        expect(outcome(result)).toEqual({ monthsGained: 26, interestSaved: 13846, installment: 890.9 });
        expect(result.simulated.installmentStart).toBe(121);
    });

    it("lowers the whole installment with a later payment “payer moins”, increase included", () => {
        const result = simulateIncrease(increase(100, 1), reduce(20000, 60));
        const [before, after] = [result.amortizationTable[59], result.amortizationTable[60]];

        // The installment falls like the capital.
        expect(after.installment / before.installment).toBeCloseTo(before.capitalAfter / (before.capitalAfter + 20000), 9);
        expect(cents(before.installment)).toBe(1010);
    });

    it("does not count after the end of the loan: 60 000 € with the n° 60, then +100 € from the n° 250", () => {
        const result = simulateIncrease(increase(100, 250), shorten(60000, 60));

        expect(result.installmentIncrease).toBe("afterEnd");
        expect(result.simulated.durationMonths).toBe(184);
        expect(cents(result.simulated.installment)).toBe(910);
        expect(result.simulated.installmentStart).toBe(1);
    });

    it.each([
        ["without amount", { amount: undefined, installmentNumber: 13 }],
        ["with 0 €", increase(0, 13)],
        ["without number", { amount: 100, installmentNumber: undefined }],
    ])("does not count %s", (_, installmentIncrease) => {
        const result = simulateIncrease(installmentIncrease);

        expect(result.installmentIncrease).toBe("none");
        expect(result.monthsGained).toBe(0);
    });

    it("repays the whole capital with the amortization and the payments", () => {
        const result = simulateIncrease(increase(250, 30), reduce(15000, 120), shorten(20000, 60), reduce(1000, 1));
        const repaid = result.amortizationTable.reduce((sum, row) => sum + row.amortization + row.oneOffPayment, 0);

        expect(repaid).toBeCloseTo(loan.principal, 6);
        expect(result.amortizationTable.at(-1)?.capitalAfter).toBe(0);
    });
});

const counted = (result: ReturnType<typeof simulate>, index = 0) => {
    const payment = result.oneOffPayments[index];
    if (payment.status !== "counted") throw new Error(`The payment ${index} does not count: ${payment.status}.`);
    return payment;
};

describe("simulateEarlyRepayment: the fees", () => {
    it("gives six months of interest on the repaid capital: 380 € for 20 000 € at 3.8 %", () => {
        const result = simulate(shorten(20000, 60));

        expect(counted(result).maximumFee).toBeCloseTo(380, 6);
        expect(counted(result).fee).toBeCloseTo(380, 6);
        expect(counted(result).isAtLegalMaximum).toBe(true);
        expect(result.earlyRepaymentFees).toBeCloseTo(380, 6);
        expect(euros(result.netSaving)).toBe(19506);
    });

    it("stops at 3 % of the capital before the payment: 4 266 € at 8 %, not 5 688 € of interest", () => {
        const result = simulateEarlyRepayment({ ...loan, interestRate: 8, oneOffPayments: [shorten(200000, 120)] });

        expect(euros(counted(result).repaid)).toBe(142195);
        expect(euros(counted(result).maximumFee)).toBe(4266);
    });

    it("counts the entered fee instead of the maximum, above it or at 0 €", () => {
        const above = simulate({ ...shorten(20000, 60), earlyRepaymentFee: 500 });
        const none = simulate({ ...shorten(20000, 60), earlyRepaymentFee: 0 });

        expect(counted(above)).toMatchObject({ fee: 500, isAtLegalMaximum: false });
        expect(counted(above).maximumFee).toBeCloseTo(380, 6);
        expect(above.earlyRepaymentFees).toBe(500);
        expect(none.earlyRepaymentFees).toBe(0);
        expect(euros(none.netSaving)).toBe(19886);
    });

    it("does not lower the capital", () => {
        const withFee = simulate({ ...shorten(20000, 60), earlyRepaymentFee: 5000 });

        expect(euros(withFee.interestSaved)).toBe(19886);
        expect(withFee.monthsGained).toBe(43);
    });

    it("adds the fees of several payments", () => {
        const result = simulate(shorten(20000, 60), { ...reduce(15000, 120), earlyRepaymentFee: 0 });

        expect(result.earlyRepaymentFees).toBeCloseTo(380, 6);
        expect(counted(result, 1).maximumFee).toBeCloseTo(285, 6);
    });
});

describe("simulateEarlyRepayment: the insurance", () => {
    it.each<[string, Insurance, number]>([
        ["0,30 % du capital initial", { mode: "rate", annualRate: 0.3, basis: "initial" }, 1893],
        ["0,30 % du capital restant dû", { mode: "rate", annualRate: 0.3, basis: "remaining" }, 1570],
        ["une prime de 40 €", { mode: "flat", monthlyPremium: 40 }, 1720],
    ])("saves with %s", (_, insurance, insuranceSaved) => {
        const result = simulateEarlyRepayment({ ...loan, insurance, oneOffPayments: [shorten(20000, 60)] });

        expect(euros(result.insuranceSaved)).toBe(insuranceSaved);
        // Interest saved, plus insurance saved, minus 380 € of fees. Each part is rounded in the issue: the sum can differ by 1 €.
        expect(Math.abs(result.netSaving - (19886 + insuranceSaved - 380))).toBeLessThan(1);
    });
});

describe("simulateEarlyRepayment: edge cases", () => {
    it("ignores a payment without amount, with 0 € or without installment number", () => {
        const result = simulate({ ...shorten(0, 60) }, { ...shorten(20000, 60), amount: undefined }, { ...shorten(20000, 60), installmentNumber: undefined });

        expect(result.oneOffPayments).toEqual([{ status: "incomplete" }, { status: "incomplete" }, { status: "incomplete" }]);
        expect(result.monthsGained).toBe(0);
        expect(result.earlyRepaymentFees).toBe(0);
    });

    it("warns at 10 % of the borrowed capital or less, 17 606 € here", () => {
        expect(counted(simulate(shorten(10000, 60))).isAtMostTenPercent).toBe(true);
        expect(counted(simulate(shorten(17606.4, 60))).isAtMostTenPercent).toBe(true);
        expect(counted(simulate(shorten(17607, 60))).isAtMostTenPercent).toBe(false);
    });

    it.each([
        ["n° 120", 120, 124708, 180],
        ["n° 60", 60, 152815, 240],
    ])("limits a payment to the capital remaining at the %s, and repays the loan", (_, installmentNumber, enough, monthsGained) => {
        const result = simulate(shorten(200000, installmentNumber));

        // The screen rounds up to the euro.
        expect(Math.ceil(counted(result).repaid)).toBe(enough);
        expect(counted(result).isPayingOff).toBe(true);
        expect(result.monthsGained).toBe(monthsGained);
        expect(result.simulated.durationMonths).toBe(installmentNumber);
    });

    it("does not warn about 10 % a payment that repays the loan", () => {
        expect(counted(simulate(shorten(10000, 290)))).toMatchObject({ isPayingOff: true, isAtMostTenPercent: false });
    });

    it("keeps the installment when a payment “payer moins” repays the loan", () => {
        const result = simulate(reduce(200000, 120));

        expect(result.hasReducedInstallment).toBe(false);
        expect(cents(result.simulated.installment)).toBe(910);
    });

    it("ignores a payment after the end of the loan, without fee", () => {
        const result = simulate(shorten(200000, 120), shorten(5000, 200), shorten(5000, 120));

        expect(result.oneOffPayments.slice(1)).toEqual([{ status: "afterEnd" }, { status: "afterEnd" }]);
        expect(result.earlyRepaymentFees).toBeCloseTo(counted(result).maximumFee, 6);
    });

    it("saves 114 € of interest without gaining a month with 100 € at the n° 60", () => {
        const result = simulate(shorten(100, 60));

        expect(result.monthsGained).toBe(0);
        expect(euros(result.interestSaved)).toBe(114);
        expect(result.hasReducedInstallment).toBe(false);
    });

    it("shortens or lowers at 0 %, without interest nor fee", () => {
        const atZero = { ...loan, interestRate: 0 };
        const shortened = simulateEarlyRepayment({ ...atZero, oneOffPayments: [shorten(20000, 60)] });
        const lowered = simulateEarlyRepayment({ ...atZero, oneOffPayments: [reduce(20000, 60)] });

        expect(shortened.monthsGained).toBe(34);
        expect(cents(lowered.original.installment)).toBe(586.88);
        expect(cents(lowered.simulated.installment)).toBe(503.55);
        expect(lowered.monthsGained).toBe(0);
        for (const result of [shortened, lowered]) {
            expect(result.interestSaved).toBe(0);
            expect(result.earlyRepaymentFees).toBe(0);
        }
    });

    it("costs 36 € more with 5 000 € at the n° 294: 59 € of interest saved, 95 € of fees", () => {
        const result = simulate(shorten(5000, 294));

        expect(euros(result.interestSaved)).toBe(59);
        expect(result.earlyRepaymentFees).toBeCloseTo(95, 6);
        expect(euros(result.netSaving)).toBe(-36);
    });

    it("gives the number from which the last installment applies", () => {
        const result = simulate(shorten(20000, 60), reduce(15000, 120));

        expect(result.hasReducedInstallment).toBe(true);
        expect(result.simulated.installmentStart).toBe(121);
    });
});

describe("simulateEarlyRepayment: last installments and small amounts", () => {
    it("lowers no installment when another payment of the same number repays the loan", () => {
        for (const payments of [
            [reduce(20000, 60), shorten(200000, 60)],
            [reduce(20000, 60), reduce(200000, 60)],
        ]) {
            const result = simulate(...payments);

            expect(result.simulated.durationMonths).toBe(60);
            expect(result.hasReducedInstallment).toBe(false);
            expect(cents(result.simulated.installment)).toBe(910);
        }
    });

    it("does not count an increase that starts at the last installment, which it cannot change", () => {
        const last = simulateEarlyRepayment({ ...loan, oneOffPayments: [shorten(60000, 60)], installmentIncrease: { amount: 100, installmentNumber: 184 } });
        const before = simulateEarlyRepayment({ ...loan, oneOffPayments: [shorten(60000, 60)], installmentIncrease: { amount: 100, installmentNumber: 183 } });

        expect(last.simulated.durationMonths).toBe(184);
        expect(last.installmentIncrease).toBe("afterEnd");
        expect(cents(last.simulated.installment)).toBe(910);
        expect(before.installmentIncrease).toBe("counted");
    });

    // 124 707,61 € remain after the installment 120.
    it("repays the loan with a payment “payer moins” that leaves an installment of 0,00 €", () => {
        const result = simulate(reduce(124707, 120));

        expect(counted(result, 0).isPayingOff).toBe(true);
        expect(result.simulated.durationMonths).toBe(120);
        expect(result.hasReducedInstallment).toBe(false);
    });

    it("keeps the end date with a payment “payer moins” that leaves an installment of 0,01 €", () => {
        const result = simulate(reduce(124706.5, 120));

        expect(cents(result.simulated.installment)).toBe(0.01);
        expect(result.monthsGained).toBe(0);
    });

    it.each([0.004, 0.5, 1])("keeps the duration of a loan of %s €", (principal) => {
        const result = simulateEarlyRepayment({ ...loan, principal, oneOffPayments: [] });

        expect(result.amortizationTable).toHaveLength(300);
        expect(result.monthsGained).toBe(0);
    });
});

describe("simulateEarlyRepayment: properties", () => {
    const payments = [reduce(15000, 120), shorten(20000, 60), reduce(1000, 1), shorten(30000, 299)];

    it("computes the payments in the order of the installments, whatever the order of the list", () => {
        const listed = simulate(...payments);
        const sorted = simulate(reduce(1000, 1), shorten(20000, 60), reduce(15000, 120), shorten(30000, 299));

        expect(listed.amortizationTable).toEqual(sorted.amortizationTable);
        expect(counted(listed, 0).fee).toBe(counted(sorted, 2).fee);
    });

    it("computes two payments of the same installment in the order of the list", () => {
        // The first one takes all the remaining capital: the second one comes after the end.
        const result = simulate(shorten(200000, 120), shorten(10000, 120));
        const inverted = simulate(shorten(10000, 120), shorten(200000, 120));

        expect(result.oneOffPayments[1]).toEqual({ status: "afterEnd" });
        expect(counted(inverted, 0).repaid).toBe(10000);
        expect(counted(inverted, 1).repaid).toBeCloseTo(counted(result, 0).repaid - 10000, 6);
    });
});

const noIncrease: InstallmentIncreaseInput = { amount: undefined, installmentNumber: undefined };

describe("validateEarlyRepayment", () => {
    const validate = (payment: Partial<OneOffPaymentInput>, totalMonths = 300) =>
        validateEarlyRepayment({ oneOffPayments: [{ ...shorten(20000, 60), ...payment }], totalMonths, installmentIncrease: noIncrease }).oneOffPayments[0];
    const OUT_OF_RANGE = "Le numéro de la mensualité doit être compris entre 1 et 299";

    it("accepts the numbers from 1 to the duration minus 1", () => {
        expect(validate({ installmentNumber: 1 })).toEqual({});
        expect(validate({ installmentNumber: 299 })).toEqual({});
    });

    it.each([0, 300, 320, -1, 60.5])("refuses the installment number %s", (installmentNumber) => {
        expect(validate({ installmentNumber })).toEqual({ installmentNumber: OUT_OF_RANGE });
    });

    it("gives the range of a loan of one year", () => {
        expect(validate({ installmentNumber: 12 }, 12)).toEqual({ installmentNumber: "Le numéro de la mensualité doit être compris entre 1 et 11" });
    });

    it("accepts empty fields and an amount of 0 €", () => {
        expect(validate({ amount: undefined, installmentNumber: undefined })).toEqual({});
        expect(validate({ amount: 0 })).toEqual({});
    });

    it("refuses a negative amount and negative fees, even without installment number", () => {
        expect(validate({ amount: -1, installmentNumber: undefined, earlyRepaymentFee: -1 })).toEqual({
            amount: "Le montant ne peut pas être négatif",
            earlyRepaymentFee: "Les indemnités ne peuvent pas être négatives",
        });
    });

    it("checks the number of a payment without amount", () => {
        expect(validate({ amount: undefined, installmentNumber: 320 })).toEqual({ installmentNumber: OUT_OF_RANGE });
    });

    it("gives the errors in the order of the payments", () => {
        const errors = validateEarlyRepayment({ oneOffPayments: [shorten(20000, 60), shorten(-5, 60)], totalMonths: 300, installmentIncrease: noIncrease });

        expect(errors.oneOffPayments).toEqual([{}, { amount: "Le montant ne peut pas être négatif" }]);
    });
});

describe("validateEarlyRepayment: the increase of the installment", () => {
    const validate = (amount: number | undefined, installmentNumber: number | undefined, totalMonths = 300) =>
        validateEarlyRepayment({ oneOffPayments: [], totalMonths, installmentIncrease: { amount, installmentNumber } }).installmentIncrease;

    it.each([
        ["no amount", undefined],
        ["0 €", 0],
    ])("does not check the number with %s", (_, amount) => {
        expect(validate(amount, undefined)).toEqual({});
        expect(validate(amount, 400)).toEqual({});
    });

    it("accepts an amount from the numbers 1 to the duration minus 1", () => {
        expect(validate(100, 1)).toEqual({});
        expect(validate(100, 299)).toEqual({});
    });

    it("asks for the number with an amount", () => {
        expect(validate(100, undefined)).toEqual({ installmentNumber: "Veuillez saisir le numéro de la mensualité" });
    });

    it.each([0, 300, 13.5])("refuses the installment number %s", (installmentNumber) => {
        expect(validate(100, installmentNumber)).toEqual({ installmentNumber: "Le numéro de la mensualité doit être compris entre 1 et 299" });
    });

    it("always refuses a negative amount", () => {
        expect(validate(-100, 13)).toEqual({ amount: "La hausse de la mensualité ne peut pas être négative" });
    });
});

describe("getDefaultIncreaseStart", () => {
    it("gives the n° 13, and the n° 11 on a loan of one year, which stops at its duration minus 1", () => {
        expect(getDefaultIncreaseStart(300)).toBe(13);
        expect(getDefaultIncreaseStart(24)).toBe(13);
        expect(getDefaultIncreaseStart(12)).toBe(11);
    });
});
