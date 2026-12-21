import { describe, expect, it } from "vitest";

import { calculateDebtRatio, calculateDebtRatioByDuration, debtGaugeScale } from "./debtRatio";
import { DEBT_TO_INCOME_LIMIT, simulateLoan, type Insurance } from "./loan";
import { formatCeiledCurrency, formatDebtRatio, formatFlooredCurrency } from "./number";

const NBSP = "\u00A0";
const NNBSP = "\u202F";

const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };
const insuranceOnInitialCapital: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };

// The inputs of the examples of the issue: income of 2 600 €, 3,8 %, 25 years.
const debtRatioOf = (overrides: Partial<Parameters<typeof calculateDebtRatio>[0]> = {}) =>
    calculateDebtRatio({
        principal: 200000,
        interestRate: 3.8,
        totalMonths: 25 * 12,
        insurance: noInsurance,
        monthlyIncome: 2600,
        currentLoanInstallments: 0,
        ...overrides,
    });

describe("calculateDebtRatio: the examples of the issue", () => {
    // The amounts of the issue are rounded to the cent, the ratios to the thousandth of a percent.
    it.each([
        {
            name: "200 000 €",
            overrides: {},
            installment: 1033.71,
            total: 1033.71,
            ratioPercent: 39.758,
            capacity: 176064.32,
            requiredIncome: 2953.47,
        },
        {
            name: "200 000 € with insurance of 0,30 % of the initial capital",
            overrides: { insurance: insuranceOnInitialCapital },
            installment: 1033.71,
            total: 1083.71,
            ratioPercent: 41.681,
            capacity: 167941.12,
            requiredIncome: 3096.32,
        },
        {
            name: "200 000 € with current loans of 200 €",
            overrides: { currentLoanInstallments: 200 },
            installment: 1033.71,
            total: 1233.71,
            ratioPercent: 47.45,
            capacity: 137368.87,
            requiredIncome: 3524.89,
        },
        {
            name: "200 000 € with insurance of 0,30 % and current loans of 200 €",
            overrides: { insurance: insuranceOnInitialCapital, currentLoanInstallments: 200 },
            installment: 1033.71,
            total: 1283.71,
            ratioPercent: 49.374,
            capacity: 131030.99,
            requiredIncome: 3667.75,
        },
        {
            name: "200 000 € with current loans of 910 €",
            overrides: { currentLoanInstallments: 910 },
            installment: 1033.71,
            total: 1943.71,
            ratioPercent: 74.758,
            capacity: 0,
            requiredIncome: 5553.47,
        },
        {
            name: "176 100 €",
            overrides: { principal: 176100 },
            installment: 910.18,
            total: 910.18,
            ratioPercent: 35.007,
            capacity: 176064.32,
            requiredIncome: 2600.53,
        },
    ])("$name", ({ overrides, installment, total, ratioPercent, capacity, requiredIncome }) => {
        const result = debtRatioOf(overrides);
        expect(result.installment).toBeCloseTo(installment, 2);
        expect(result.totalMonthlyCredits).toBeCloseTo(total, 2);
        expect(result.debtRatio * 100).toBeCloseTo(ratioPercent, 2);
        expect(result.maxLoanPrincipal).toBeCloseTo(capacity, 2);
        expect(result.requiredIncome).toBeCloseTo(requiredIncome, 2);
    });

    it("150 000 € is under the limit, with a margin of 134,72 €", () => {
        const result = debtRatioOf({ principal: 150000 });
        expect(result.installment).toBeCloseTo(775.28, 2);
        expect(result.totalMonthlyCredits).toBeCloseTo(775.28, 2);
        expect(result.debtRatio * 100).toBeCloseTo(29.819, 2);
        expect(result.isOverLimit).toBe(false);
        expect(result.margin).toBeCloseTo(134.72, 2);
        expect(result.excess).toBe(0);
    });

    it("200 000 € is over the limit, with an excess that fills the gap to the limit", () => {
        const result = debtRatioOf();
        expect(result.isOverLimit).toBe(true);
        expect(result.debtLimitAmount).toBeCloseTo(910, 6);
        expect(result.excess).toBeCloseTo(123.71, 2);
        expect(result.margin).toBe(0);
    });

    it("gives the ratio as a fraction: 0,397582 for 39,8 %", () => {
        expect(debtRatioOf().debtRatio).toBeCloseTo(0.397582, 6);
    });

    it("gives the limit as 35 % of the income", () => {
        expect(DEBT_TO_INCOME_LIMIT).toBe(0.35);
        expect(debtRatioOf({ monthlyIncome: 4000 }).debtLimitAmount).toBeCloseTo(1400, 6);
    });

    it("gives the current loans back, and counts them in the total", () => {
        const result = debtRatioOf({ currentLoanInstallments: 200 });
        expect(result.currentLoanInstallments).toBe(200);
        expect(result.totalMonthlyCredits).toBeCloseTo(result.installment + result.monthlyInsurance + 200, 8);
    });
});

describe("calculateDebtRatio: insurance", () => {
    it("counts a fixed premium in every month", () => {
        const result = debtRatioOf({ insurance: { mode: "flat", monthlyPremium: 30 } });
        expect(result.monthlyInsurance).toBe(30);
        expect(result.totalMonthlyCredits).toBeCloseTo(1063.71, 2);
    });

    it("counts the insurance of the highest month: 0,30 % of 200 000 € per year is 50 € in the first month", () => {
        const result = debtRatioOf({ insurance: { mode: "rate", annualRate: 0.3, basis: "remaining" } });
        expect(result.monthlyInsurance).toBeCloseTo(50, 6);
        expect(result.totalMonthlyCredits).toBeCloseTo(1083.71, 2);
    });

    it("has no insurance by default", () => {
        expect(debtRatioOf().monthlyInsurance).toBe(0);
    });
});

describe("calculateDebtRatio: the capacity displayed, entered as the capital, stays under the limit", () => {
    it.each([15, 22, 25])("at %d years", (years) => {
        const totalMonths = years * 12;
        const { maxLoanPrincipal } = debtRatioOf({ totalMonths });
        // The page shows the capacity floored to the euro. The user types that amount.
        const displayed = Number(formatFlooredCurrency(maxLoanPrincipal).replace(/\D/g, ""));
        const reEntered = debtRatioOf({ principal: displayed, totalMonths });
        expect(reEntered.isOverLimit).toBe(false);
        expect(reEntered.debtRatio).toBeLessThanOrEqual(DEBT_TO_INCOME_LIMIT);
    });

    it("gives 34,9999 % for 176 064 € over 25 years", () => {
        expect(debtRatioOf({ principal: 176064 }).debtRatio * 100).toBeCloseTo(34.9999, 4);
    });

    it.each([
        { name: "insurance on the initial capital", insurance: insuranceOnInitialCapital },
        { name: "insurance on the remaining capital", insurance: { mode: "rate", annualRate: 0.3, basis: "remaining" } as Insurance },
        { name: "a fixed premium", insurance: { mode: "flat", monthlyPremium: 30 } as Insurance },
    ])("with $name and current loans", ({ insurance }) => {
        const { maxLoanPrincipal } = debtRatioOf({ insurance, currentLoanInstallments: 200 });
        const displayed = Number(formatFlooredCurrency(maxLoanPrincipal).replace(/\D/g, ""));
        expect(debtRatioOf({ principal: displayed, insurance, currentLoanInstallments: 200 }).isOverLimit).toBe(false);
    });
});

describe("calculateDebtRatio: the margin", () => {
    it("is 0 when the total exceeds the limit by less than half a cent: 176 065 € gives 910,0035 €", () => {
        const result = debtRatioOf({ principal: 176065 });
        expect(result.totalMonthlyCredits).toBeCloseTo(910.0035, 3);
        expect(result.isOverLimit).toBe(false);
        expect(result.margin).toBe(0);
        expect(Object.is(result.margin, -0)).toBe(false);
        expect(result.excess).toBe(0);
    });

    it("is over the limit from half a cent above it", () => {
        const result = debtRatioOf({ principal: 176066 });
        expect(result.totalMonthlyCredits).toBeGreaterThan(910.005);
        expect(result.isOverLimit).toBe(true);
        expect(result.excess).toBeGreaterThan(0.005);
    });

    it("is never -0 when the total equals the limit", () => {
        const result = calculateDebtRatio({
            principal: 0.0000001,
            interestRate: 0,
            totalMonths: 12,
            insurance: { mode: "flat", monthlyPremium: 910 },
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
        });
        expect(result.isOverLimit).toBe(false);
        expect(Object.is(result.margin, -0)).toBe(false);
    });
});

describe("calculateDebtRatio: the required income", () => {
    it("rounds 1 400 € of credits to 4 000 €, not 4 001 €: rate 0 %, 300 000 €, current loans 400 €", () => {
        const result = calculateDebtRatio({
            principal: 300000,
            interestRate: 0,
            totalMonths: 25 * 12,
            insurance: noInsurance,
            monthlyIncome: 4000,
            currentLoanInstallments: 400,
        });
        expect(result.totalMonthlyCredits).toBe(1400);
        expect(formatCeiledCurrency(result.requiredIncome)).toBe(`4${NNBSP}000${NBSP}€`);
    });

    it("keeps the total of the credits at the limit for that income", () => {
        const result = debtRatioOf();
        expect(result.requiredIncome * DEBT_TO_INCOME_LIMIT).toBeCloseTo(result.totalMonthlyCredits, 8);
    });
});

describe("calculateDebtRatio: the display of the ratio", () => {
    it("shows 35,1 % for 35,007 %, over the limit", () => {
        const result = debtRatioOf({ principal: 176100 });
        expect(result.isOverLimit).toBe(true);
        expect(formatDebtRatio(result.debtRatio, result.isOverLimit)).toBe(`35,1${NBSP}%`);
    });

    it("shows 35,0 % for 35,08 % when the total is under the limit by the half-cent rule: income 5 €, total 1,754 €", () => {
        const result = calculateDebtRatio({
            principal: 1.754,
            interestRate: 0,
            totalMonths: 1,
            insurance: noInsurance,
            monthlyIncome: 5,
            currentLoanInstallments: 0,
        });
        expect(result.totalMonthlyCredits).toBeCloseTo(1.754, 6);
        expect(result.debtRatio * 100).toBeCloseTo(35.08, 6);
        expect(result.isOverLimit).toBe(false);
        expect(formatDebtRatio(result.debtRatio, result.isOverLimit)).toBe(`35,0${NBSP}%`);
    });

    it("shows 26,0 % for 26,0016 %", () => {
        const result = calculateDebtRatio({
            principal: 676.0416,
            interestRate: 0,
            totalMonths: 1,
            insurance: noInsurance,
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
        });
        expect(result.debtRatio * 100).toBeCloseTo(26.0016, 6);
        expect(formatDebtRatio(result.debtRatio, result.isOverLimit)).toBe(`26,0${NBSP}%`);
    });
});

describe("calculateDebtRatio: a capacity of 0 €", () => {
    it("explains it by the current loans when they take the whole budget: 910 € of 910 €", () => {
        const result = debtRatioOf({ currentLoanInstallments: 910 });
        expect(result.maxLoanPrincipal).toBe(0);
        expect(result.budgetBlocker).toBe("currentLoans");
        expect(result.isOverLimit).toBe(true);
    });

    it("explains it by the current loans when they exceed the budget", () => {
        const result = debtRatioOf({ currentLoanInstallments: 1000 });
        expect(result.maxLoanPrincipal).toBe(0);
        expect(result.budgetBlocker).toBe("currentLoans");
    });

    it("explains it by the insurance when a fixed premium takes the whole budget: 910 € of 910 €", () => {
        const result = debtRatioOf({ insurance: { mode: "flat", monthlyPremium: 910 } });
        expect(result.maxLoanPrincipal).toBe(0);
        expect(result.budgetBlocker).toBe("insurance");
    });

    it("gives no blocker when the capacity is positive", () => {
        expect(debtRatioOf().budgetBlocker).toBeNull();
        expect(debtRatioOf({ insurance: insuranceOnInitialCapital }).budgetBlocker).toBeNull();
    });
});

describe("calculateDebtRatio: a guarantee paid with the loan", () => {
    it("leaves the ratio to the capital entered, which already includes the guarantee", () => {
        // 200 000 € borrowed, of which 2 000 € of guarantee: the bank is repaid 200 000 €.
        const loan = { principal: 200000, interestRate: 3.8, totalMonths: 25 * 12, insurance: noInsurance, applicationFee: 0, guaranteeFee: 2000 };
        const financed = simulateLoan({ ...loan, isGuaranteeFinanced: true });
        const inCash = simulateLoan({ ...loan, isGuaranteeFinanced: false });

        expect(financed.netProjectAmount).toBe(198000);
        expect(inCash.netProjectAmount).toBe(200000);
        expect(financed.installment).toBeCloseTo(debtRatioOf().installment, 8);
        expect(debtRatioOf().debtRatio * 100).toBeCloseTo(39.758, 2);
    });
});

describe("calculateDebtRatioByDuration", () => {
    const byDuration = (durationYears: number, overrides: Partial<Parameters<typeof calculateDebtRatioByDuration>[0]> = {}) =>
        calculateDebtRatioByDuration({
            principal: 200000,
            interestRate: 3.8,
            insurance: noInsurance,
            monthlyIncome: 2600,
            currentLoanInstallments: 0,
            durationYears,
            ...overrides,
        });

    it("gives 56,1 %, 45,8 % and 39,8 % over 15, 20 and 25 years for 200 000 €", () => {
        const rows = byDuration(25);
        expect(rows.map((row) => row.years)).toEqual([15, 20, 25]);
        expect(rows.map((row) => formatDebtRatio(row.debtRatio, row.isOverLimit))).toEqual([`56,1${NBSP}%`, `45,8${NBSP}%`, `39,8${NBSP}%`]);
        expect(rows.map((row) => row.isOverLimit)).toEqual([true, true, true]);
    });

    it("adds the chosen duration, in order and without repeat", () => {
        expect(byDuration(22).map((row) => row.years)).toEqual([15, 20, 22, 25]);
        expect(byDuration(10).map((row) => row.years)).toEqual([10, 15, 20, 25]);
        expect(byDuration(20).map((row) => row.years)).toEqual([15, 20, 25]);
    });

    it("keeps the same capital, rate, insurance, income and current loans", () => {
        const rows = byDuration(22, { insurance: insuranceOnInitialCapital, currentLoanInstallments: 200 });
        const row = rows.find((candidate) => candidate.years === 22);
        const direct = debtRatioOf({ insurance: insuranceOnInitialCapital, currentLoanInstallments: 200, totalMonths: 22 * 12 });
        expect(row?.debtRatio).toBeCloseTo(direct.debtRatio, 12);
        expect(row?.isOverLimit).toBe(direct.isOverLimit);
    });

    it("says which durations are under the limit", () => {
        expect(byDuration(25, { principal: 150000 }).map((row) => row.isOverLimit)).toEqual([true, false, false]);
    });
});

describe("debtGaugeScale", () => {
    it.each([
        [0, 0.5],
        [0.35, 0.5],
        [0.4999, 0.5],
        [0.5, 0.5],
    ])("keeps 0,5 for a ratio of %s", (debtRatio, scale) => {
        expect(debtGaugeScale(debtRatio)).toBe(scale);
    });

    it.each([
        [0.748, 0.8],
        [0.561, 0.6],
        [0.501, 0.6],
        [0.6, 0.6],
        [0.7, 0.7],
        [1.2345, 1.3],
    ])("rounds the ratio %s up to the next tenth: %s", (debtRatio, scale) => {
        expect(debtGaugeScale(debtRatio)).toBe(scale);
    });

    it("gives 0,6 for the durations of 200 000 €, whose highest ratio is 56,1 %", () => {
        const highest = Math.max(
            ...calculateDebtRatioByDuration({
                principal: 200000,
                interestRate: 3.8,
                insurance: noInsurance,
                monthlyIncome: 2600,
                currentLoanInstallments: 0,
                durationYears: 25,
            }).map((row) => row.debtRatio)
        );
        expect(debtGaugeScale(highest)).toBe(0.6);
    });
});
