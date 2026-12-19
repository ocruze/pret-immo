import { describe, expect, it } from "vitest";

import {
    buildAmortizationTable,
    buildMonthlyRatesArray,
    calculateIrrMonthly,
    calculateLoanPrincipalWithSingleRate,
    calculateMaxPrincipalWithInsuranceRate,
    calculateMonthlyBudget,
    findBudgetBlocker,
    calculateMonthlyInstallmentForPrincipal,
    DEBT_TO_INCOME_RATIO,
    toMonthlyRate,
    validateBudgetInputs,
} from "./loan";

describe("loan math", () => {
    const maxMonthlyOutflow = (params: {
        principal: number;
        annualLoanRate: number;
        annualInsuranceRate: number;
        months: number;
        insuranceBasis: "initial" | "remaining";
    }): number => {
        const { principal, annualLoanRate, annualInsuranceRate, months, insuranceBasis } = params;
        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualLoanRate, months);
        const insuranceMonthlyRate = toMonthlyRate(annualInsuranceRate);

        if (insuranceBasis === "initial") {
            return installment + principal * insuranceMonthlyRate;
        }

        const monthlyRates = buildMonthlyRatesArray(annualLoanRate, months);
        const table = buildAmortizationTable(principal, installment, monthlyRates, months);

        let max = 0;
        for (const row of table) {
            max = Math.max(max, installment + row.capitalBefore * insuranceMonthlyRate);
        }
        return max;
    };

    it("toMonthlyRate converts annual percent to monthly rate", () => {
        expect(toMonthlyRate(12)).toBeCloseTo(0.01, 12);
        expect(toMonthlyRate(0)).toBe(0);
        expect(toMonthlyRate(-5)).toBe(0);
    });

    it("principal formula handles zero interest", () => {
        const principal = calculateLoanPrincipalWithSingleRate(1000, 0, 24);
        expect(principal).toBeCloseTo(24000, 10);
    });

    it("installment and principal are consistent (inverse-ish)", () => {
        const principal = 200_000;
        const annualRate = 3.6;
        const months = 240;

        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualRate, months);
        const principal2 = calculateLoanPrincipalWithSingleRate(installment, annualRate, months);

        expect(principal2 / principal).toBeCloseTo(1, 8);
    });

    it("amortization table decreases capital and ends near zero", () => {
        const principal = 100_000;
        const annualRate = 3;
        const months = 120;
        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualRate, months);
        const monthlyRates = buildMonthlyRatesArray(annualRate, months);

        const table = buildAmortizationTable(principal, installment, monthlyRates, months);
        expect(table.length).toBeGreaterThan(0);
        expect(table.length).toBeLessThanOrEqual(months);

        for (let i = 1; i < table.length; i++) {
            expect(table[i]!.capitalAfter).toBeLessThanOrEqual(table[i - 1]!.capitalAfter + 1e-9);
        }

        const last = table[table.length - 1]!;
        expect(last.capitalAfter).toBeLessThanOrEqual(1e-4);
    });

    it("IRR solves a simple two-period case", () => {
        const irr = calculateIrrMonthly([1000, -1100]);
        expect(irr).not.toBeNull();
        expect(irr!).toBeCloseTo(0.1, 10);
    });

    it("max principal with insurance rate falls back when insurance is 0%", () => {
        const budget = 1200;
        const loanRate = 3.8;
        const months = 25 * 12;

        const a = calculateMaxPrincipalWithInsuranceRate(budget, loanRate, 0, months, "initial");
        const b = calculateLoanPrincipalWithSingleRate(budget, loanRate, months);
        expect(a).toBeCloseTo(b, 8);
    });

    it("max principal with insurance rate is monotonic in budget", () => {
        const p1 = calculateMaxPrincipalWithInsuranceRate(800, 3.8, 0.3, 300, "initial");
        const p2 = calculateMaxPrincipalWithInsuranceRate(1200, 3.8, 0.3, 300, "initial");
        expect(p2).toBeGreaterThan(p1);
    });

    it("max principal with insurance rate decreases when loan rate increases", () => {
        const budget = 1200;
        const months = 25 * 12;
        const pLowRate = calculateMaxPrincipalWithInsuranceRate(budget, 2, 0.3, months, "initial");
        const pHighRate = calculateMaxPrincipalWithInsuranceRate(budget, 5, 0.3, months, "initial");
        expect(pLowRate).toBeGreaterThan(pHighRate);
    });

    it("max principal respects the monthly budget cap (insurance on initial)", () => {
        const budget = 1200;
        const loanRate = 3.8;
        const insRate = 0.3;
        const months = 25 * 12;
        const principal = calculateMaxPrincipalWithInsuranceRate(budget, loanRate, insRate, months, "initial");

        const outflow = maxMonthlyOutflow({ principal, annualLoanRate: loanRate, annualInsuranceRate: insRate, months, insuranceBasis: "initial" });
        expect(outflow).toBeLessThanOrEqual(budget + 1e-6);
        expect(outflow / budget).toBeCloseTo(1, 8);
    });

    it("max principal respects the monthly budget cap (insurance on remaining)", () => {
        const budget = 1200;
        const loanRate = 3.8;
        const insRate = 0.3;
        const months = 25 * 12;
        const principal = calculateMaxPrincipalWithInsuranceRate(budget, loanRate, insRate, months, "remaining");

        const outflow = maxMonthlyOutflow({ principal, annualLoanRate: loanRate, annualInsuranceRate: insRate, months, insuranceBasis: "remaining" });
        expect(outflow).toBeLessThanOrEqual(budget + 1e-6);
        expect(outflow / budget).toBeCloseTo(1, 8);
    });

    it("insurance basis remaining matches initial under this model (peak month is month 1)", () => {
        const budget = 1200;
        const loanRate = 3.8;
        const insRate = 0.3;
        const months = 25 * 12;

        const pInitial = calculateMaxPrincipalWithInsuranceRate(budget, loanRate, insRate, months, "initial");
        const pRemaining = calculateMaxPrincipalWithInsuranceRate(budget, loanRate, insRate, months, "remaining");
        expect(pRemaining).toBeCloseTo(pInitial, 10);
    });

    it("closed-form check when loan rate is 0%", () => {
        const budget = 1000;
        const months = 240;
        const insMonthlyRate = toMonthlyRate(0.3);

        // With loanRate=0, monthly installment is P/months, insurance peak is P*insMonthlyRate.
        // Budget constraint: P*(1/months + insMonthlyRate) <= budget.
        const expected = budget / (1 / months + insMonthlyRate);
        const actual = calculateMaxPrincipalWithInsuranceRate(budget, 0, 0.3, months, "initial");

        expect(actual).toBeCloseTo(expected, 8);
    });

    it("APR with insurance is higher than APR without insurance", () => {
        const principal = 200_000;
        const annualLoanRate = 3.8;
        const annualInsuranceRate = 0.3;
        const months = 240;

        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualLoanRate, months);
        const insurance = principal * toMonthlyRate(annualInsuranceRate);

        const irrNo = calculateIrrMonthly([principal, ...Array.from({ length: months }, () => -installment)]);
        const irrWith = calculateIrrMonthly([principal, ...Array.from({ length: months }, () => -(installment + insurance))]);

        expect(irrNo).not.toBeNull();
        expect(irrWith).not.toBeNull();

        const aprNo = Math.pow(1 + irrNo!, 12) - 1;
        const aprWith = Math.pow(1 + irrWith!, 12) - 1;
        expect(aprWith).toBeGreaterThan(aprNo);
    });

    it("IRR of a plain annuity loan matches the monthly nominal rate (approx)", () => {
        const principal = 150_000;
        const annualLoanRate = 3.6;
        const months = 300;

        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualLoanRate, months);
        const irr = calculateIrrMonthly([principal, ...Array.from({ length: months }, () => -installment)]);

        expect(irr).not.toBeNull();
        expect(irr!).toBeCloseTo(toMonthlyRate(annualLoanRate), 8);
    });
});

describe("monthly budget (HCSF 35 % rule)", () => {
    it("uses a debt-to-income ratio of 35 %", () => {
        expect(DEBT_TO_INCOME_RATIO).toBe(0.35);
    });

    it.each([
        [2600, 0, 910],
        [2600, 300, 610],
        [5000, 0, 1750],
    ])("income %d with %d of current loans gives a budget of %d", (income, loans, expected) => {
        expect(calculateMonthlyBudget(income, loans)).toBeCloseTo(expected, 10);
    });

    it.each([
        [2600, 910],
        [2600, 1000],
    ])("is 0 when current loans (%d, %d) reach or exceed 35 % of income", (income, loans) => {
        expect(calculateMonthlyBudget(income, loans)).toBe(0);
    });

    it("does not round the result", () => {
        expect(calculateMonthlyBudget(2601.11, 0)).toBeCloseTo(910.3885, 10);
    });

    it("gives the planned capacities at 3.8 % over 300 months", () => {
        expect(calculateLoanPrincipalWithSingleRate(calculateMonthlyBudget(2600, 0), 3.8, 300)).toBeCloseTo(176064.32, 2);
        expect(calculateLoanPrincipalWithSingleRate(calculateMonthlyBudget(2600, 300), 3.8, 300)).toBeCloseTo(118021.14, 2);
    });

    it("gives no capacity when the budget is 0", () => {
        expect(calculateLoanPrincipalWithSingleRate(calculateMonthlyBudget(2600, 910), 3.8, 300)).toBe(0);
    });
});

describe("budget input validation", () => {
    it("accepts a positive income and no current loans in income mode", () => {
        expect(validateBudgetInputs({ inputMode: "income", monthlyIncome: 2600, currentLoanInstallments: undefined, monthlyBudget: undefined })).toEqual({});
    });

    it.each([undefined, 0, -100])("rejects an income of %s in income mode", (income) => {
        const errors = validateBudgetInputs({ inputMode: "income", monthlyIncome: income, currentLoanInstallments: 0, monthlyBudget: undefined });
        expect(errors.monthlyIncome).toBeTruthy();
    });

    it("rejects negative current loans in income mode", () => {
        const errors = validateBudgetInputs({ inputMode: "income", monthlyIncome: 2600, currentLoanInstallments: -1, monthlyBudget: undefined });
        expect(errors.currentLoanInstallments).toBeTruthy();
        expect(errors.monthlyIncome).toBeUndefined();
    });

    it("ignores income and current loans in manual mode, and requires a positive budget", () => {
        expect(validateBudgetInputs({ inputMode: "installment", monthlyIncome: undefined, currentLoanInstallments: -5, monthlyBudget: 800 })).toEqual({});

        const errors = validateBudgetInputs({ inputMode: "installment", monthlyIncome: 2600, currentLoanInstallments: 0, monthlyBudget: 0 });
        expect(errors.monthlyBudget).toBeTruthy();
        expect(errors.monthlyIncome).toBeUndefined();
    });

    it("does not require a budget in income mode", () => {
        expect(validateBudgetInputs({ inputMode: "income", monthlyIncome: 2600, currentLoanInstallments: 0, monthlyBudget: undefined }).monthlyBudget).toBeUndefined();
    });
});

describe("budget blocker", () => {
    it("reports current loans when they absorb the whole budget", () => {
        const monthlyBudget = calculateMonthlyBudget(2600, 910);
        expect(findBudgetBlocker({ monthlyBudget, currentLoanInstallments: 910, monthlyInsurance: 0 })).toBe("currentLoans");
        expect(findBudgetBlocker({ monthlyBudget: calculateMonthlyBudget(2600, 1000), currentLoanInstallments: 1000, monthlyInsurance: 0 })).toBe("currentLoans");
    });

    it("reports the insurance when it reaches or exceeds the budget", () => {
        expect(findBudgetBlocker({ monthlyBudget: 30, currentLoanInstallments: 0, monthlyInsurance: 40 })).toBe("insurance");
        expect(findBudgetBlocker({ monthlyBudget: 30, currentLoanInstallments: 0, monthlyInsurance: 30 })).toBe("insurance");
    });

    it("reports nothing when the budget covers the insurance", () => {
        expect(findBudgetBlocker({ monthlyBudget: 910, currentLoanInstallments: 0, monthlyInsurance: 0 })).toBeNull();
        expect(findBudgetBlocker({ monthlyBudget: 610, currentLoanInstallments: 300, monthlyInsurance: 29.99 })).toBeNull();
        expect(findBudgetBlocker({ monthlyBudget: 30, currentLoanInstallments: 0, monthlyInsurance: 29.99 })).toBeNull();
    });
});
