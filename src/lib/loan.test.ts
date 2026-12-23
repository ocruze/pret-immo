import { describe, expect, it } from "vitest";

import {
    buildAmortizationTable,
    buildMonthlyRatesArray,
    calculateAnnualEffectiveRate,
    calculateIrrMonthly,
    calculateLoanPrincipalWithSingleRate,
    calculateMaxPrincipalWithInsuranceRate,
    calculateMonthlyBudget,
    findBudgetBlocker,
    getAnnualEffectiveRateLabel,
    hasInsurance,
    doFeesReachPrincipal,
    calculateMonthlyInstallmentForPrincipal,
    toMonthlyRate,
    validateApplicationFee,
    validateBudgetInputs,
    validateGuaranteeFee,
    validateInsurance,
    validateInterestRate,
    validatePrincipal,
    getInterestRateWarning,
    calculateTotalCostWithFees,
    calculateTotalPaid,
    calculateInsurancePerMonth,
    calculateLoanTotals,
    calculateCapacityByDuration,
    listComparisonYears,
    calculateMaxLoanPrincipal,
    simulateLoan,
    listMonths,
    groupByYear,
    type AmortizationRow,
} from "./loan";
import { simulateEarlyRepayment, type OneOffPaymentInput } from "./earlyRepayment";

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

describe("reference amounts for an income of 2 600 € over 25 years", () => {
    it("gives 273 000 € at an entered rate of 0 %", () => {
        expect(calculateLoanPrincipalWithSingleRate(910, 0, 300)).toBeCloseTo(273000, 2);
    });

    it("gives 167 941.12 € at 3.8 % with a 0.3 % insurance on the initial capital", () => {
        expect(calculateMaxPrincipalWithInsuranceRate(910, 3.8, 0.3, 300)).toBeCloseTo(167941.12, 2);
    });
});

describe("reference amount for an income of 2 600 € over 22 years", () => {
    it("gives 162 646.58 € at 3.8 % without insurance", () => {
        const budget = calculateMonthlyBudget(2600, 0);
        expect(calculateMaxPrincipalWithInsuranceRate(budget, 3.8, 0, 22 * 12)).toBeCloseTo(162646.58, 2);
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
});

describe("budget blocker", () => {
    it("reports current loans when they absorb the whole budget", () => {
        const monthlyBudget = calculateMonthlyBudget(2600, 910);
        expect(findBudgetBlocker({ monthlyBudget, currentLoanInstallments: 910, monthlyInsurance: 0 })).toBe("currentLoans");
        expect(findBudgetBlocker({ monthlyBudget: calculateMonthlyBudget(2600, 1000), currentLoanInstallments: 1000, monthlyInsurance: 0 })).toBe(
            "currentLoans"
        );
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

describe("annual effective rate", () => {
    it("includes upfront fees: 10 000 lent, 100 of fees, 10 395 repaid in month 12 gives 5.00 %", () => {
        const payments = [...Array.from({ length: 11 }, () => 0), 10395];
        expect(calculateAnnualEffectiveRate(10000, 100, payments)).toBeCloseTo(0.05, 6);
    });

    it("gives (1 + 0.0423 / 12)^12 - 1 = 4.313 % without fees or insurance at 4.23 % nominal", () => {
        const months = 191;
        const installment = calculateMonthlyInstallmentForPrincipal(217584, 4.23, months);
        const table = buildAmortizationTable(217584, installment, buildMonthlyRatesArray(4.23, months), months);
        const rate = calculateAnnualEffectiveRate(
            217584,
            0,
            table.map((row) => row.installment)
        );
        expect(rate).toBeCloseTo(0.04313, 5);
    });

    it.each([
        [10000, 10000],
        [10000, 12000],
    ])("gives null when the fees (%d) of a %d loan reach or exceed the principal", (principal, fees) => {
        expect(calculateAnnualEffectiveRate(principal, fees, [100, 100, 100])).toBeNull();
        expect(calculateAnnualEffectiveRate(principal, fees, [0, 0, 0])).toBeNull();
    });

    it("gives null without principal or without payments", () => {
        expect(calculateAnnualEffectiveRate(0, 0, [100])).toBeNull();
        expect(calculateAnnualEffectiveRate(10000, 0, [])).toBeNull();
    });
});

describe("anonymous bank reference over 191 months", () => {
    const months = 191;
    const schedule = (principal: number, annualRatePercent: number) => {
        const installment = calculateMonthlyInstallmentForPrincipal(principal, annualRatePercent, months);
        return { installment, table: buildAmortizationTable(principal, installment, buildMonthlyRatesArray(annualRatePercent, months), months) };
    };

    it("gives the installments of the two loans", () => {
        expect(schedule(217584, 4.23).installment).toBeCloseTo(1567.32, 2);
        expect(schedule(21500, 2.49).installment).toBeCloseTo(136.46, 2);
    });

    it("gives the cumulated interest of the two amortization tables", () => {
        const sumInterest = (rows: { interest: number }[]) => rows.reduce((sum, row) => sum + row.interest, 0);
        const total = sumInterest(schedule(217584, 4.23).table) + sumInterest(schedule(21500, 2.49).table);
        expect(total).toBeCloseTo(86337.05, 1);
    });
});

describe("annual effective rate label", () => {
    it("says that insurance and fees are missing when none is entered", () => {
        expect(getAnnualEffectiveRateLabel({ hasInsurance: false, hasApplicationFee: false, hasGuaranteeFee: false })).toBe(
            "TAEG partiel : assurance et frais non saisis"
        );
    });

    it.each([
        [{ hasInsurance: false, hasApplicationFee: true, hasGuaranteeFee: true }, "TAEG partiel : assurance non saisie"],
        [{ hasInsurance: true, hasApplicationFee: false, hasGuaranteeFee: true }, "TAEG partiel : frais de dossier et de courtage non saisis"],
        [{ hasInsurance: true, hasApplicationFee: true, hasGuaranteeFee: false }, "TAEG partiel : frais de garantie non saisis"],
        [{ hasInsurance: true, hasApplicationFee: false, hasGuaranteeFee: false }, "TAEG partiel : frais de dossier, de courtage et de garantie non saisis"],
        [{ hasInsurance: false, hasApplicationFee: false, hasGuaranteeFee: true }, "TAEG partiel : assurance et frais de dossier et de courtage non saisis"],
        [{ hasInsurance: false, hasApplicationFee: true, hasGuaranteeFee: false }, "TAEG partiel : assurance et frais de garantie non saisis"],
    ])("names the missing elements for %o", (flags, expected) => {
        expect(getAnnualEffectiveRateLabel(flags)).toBe(expected);
    });

    it("says the rate is estimated when nothing is missing", () => {
        expect(getAnnualEffectiveRateLabel({ hasInsurance: true, hasApplicationFee: true, hasGuaranteeFee: true })).toBe("TAEG estimé");
    });
});

describe("application fee validation", () => {
    it.each([undefined, 0, 500])("accepts %s", (fee) => {
        expect(validateApplicationFee(fee)).toBeUndefined();
    });

    it("rejects a negative fee", () => {
        expect(validateApplicationFee(-1)).toBe("Les frais de dossier et de courtage ne peuvent pas être négatifs");
    });
});

describe("interest rate validation", () => {
    it.each([0, 3.8, 100])("accepts %s", (rate) => {
        expect(validateInterestRate(rate)).toBeUndefined();
    });

    it.each([undefined, -1, 100.01, 380])("rejects %s", (rate) => {
        expect(validateInterestRate(rate)).toBeTruthy();
    });

    it("explains that a rate above 100 % is not accepted", () => {
        expect(validateInterestRate(100.01)).toBe("Le taux d’intérêt ne peut pas dépasser 100 %");
    });
});

describe("interest rate warning", () => {
    it.each([undefined, 0, 3.8, 10, 100.01, -1])("shows no warning for %s", (rate) => {
        expect(getInterestRateWarning(rate)).toBeUndefined();
    });

    it.each([10.01, 50, 100])("warns for %s", (rate) => {
        expect(getInterestRateWarning(rate)).toBe("Ce taux est très élevé. Vérifiez votre saisie.");
    });
});

describe("insurance input validation", () => {
    it.each([undefined, 0, 50])("accepts a premium of %s in flat mode, whatever the hidden rate", (premium) => {
        expect(validateInsurance({ insuranceMode: "flat", insuranceMonthly: premium, insuranceRateAnnual: undefined })).toBeUndefined();
    });

    it("rejects a negative premium in flat mode", () => {
        const error = validateInsurance({ insuranceMode: "flat", insuranceMonthly: -50, insuranceRateAnnual: 0.3 });
        expect(error).toBeTruthy();
    });

    it.each([0, 0.3])("accepts a rate of %s in rate mode, whatever the hidden premium", (rate) => {
        expect(validateInsurance({ insuranceMode: "rate", insuranceMonthly: -50, insuranceRateAnnual: rate })).toBeUndefined();
    });

    it.each([undefined, -0.3])("rejects a rate of %s in rate mode", (rate) => {
        const error = validateInsurance({ insuranceMode: "rate", insuranceMonthly: 0, insuranceRateAnnual: rate });
        expect(error).toBeTruthy();
    });
});

describe("guarantee fee validation", () => {
    it.each([undefined, 0, 2000])("accepts %s", (fee) => {
        expect(validateGuaranteeFee("caution", fee)).toBeUndefined();
    });

    it("rejects a negative fee", () => {
        expect(validateGuaranteeFee("mortgage", -1)).toBeTruthy();
    });

    it("ignores the hidden fee without a guarantee", () => {
        expect(validateGuaranteeFee("none", -1)).toBeUndefined();
    });
});

describe("total paid", () => {
    // 273 000 repaid, 1 000 of application fee, 2 000 of guarantee fee.
    it("adds every fee when the guarantee is paid upfront", () => {
        expect(calculateTotalPaid({ totalRepaid: 273000, applicationFee: 1000, guaranteeFee: 2000, isGuaranteeFinanced: false })).toBe(276000);
    });

    it("does not count a financed guarantee twice, because the loan repayments already include it", () => {
        expect(calculateTotalPaid({ totalRepaid: 273000, applicationFee: 1000, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(274000);
    });
});

describe("cent residue", () => {
    // 35 % of 1 027.40 is exactly 359.59, but the floating-point difference is 5.7e-14.
    it("gives a budget of 0 when current loans equal 35 % of an income with cents", () => {
        expect(calculateMonthlyBudget(1027.4, 359.59)).toBe(0);
    });

    it("reports the insurance when less than half a cent is left for the loan", () => {
        expect(findBudgetBlocker({ monthlyBudget: 910.0000000000001, currentLoanInstallments: 0, monthlyInsurance: 910 })).toBe("insurance");
    });
});

describe("total cost with fees", () => {
    it("matches the anonymous bank reference: 94 336", () => {
        const total = calculateTotalCostWithFees({ totalInterest: 86337.05, totalInsurance: 4129.92, applicationFee: 1000, guaranteeFee: 2869 });
        expect(Math.round(total)).toBe(94336);
    });
});

describe("insurance per month", () => {
    // Loan of 1 200 over 3 months at 0 %: the capital before each month is 1 200, 800 and 400.
    const table = buildAmortizationTable(1200, 400, buildMonthlyRatesArray(0, 3), 3);

    it("repeats a flat premium on every month", () => {
        expect(calculateInsurancePerMonth(table, { mode: "flat", monthlyPremium: 25 })).toEqual([25, 25, 25]);
    });

    it("applies the monthly rate to the initial capital on every month", () => {
        // 1.2 % a year = 0.1 % a month. 1 200 x 0.1 % = 1.2.
        const insurance = calculateInsurancePerMonth(table, { mode: "rate", annualRate: 1.2, basis: "initial" });
        expect(insurance).toHaveLength(3);
        insurance.forEach((value) => expect(value).toBeCloseTo(1.2, 10));
    });

    it("applies the monthly rate to the remaining capital when the basis is remaining", () => {
        // 1 200 x 0.1 % = 1.2, 800 x 0.1 % = 0.8, 400 x 0.1 % = 0.4.
        const insurance = calculateInsurancePerMonth(table, { mode: "rate", annualRate: 1.2, basis: "remaining" });
        expect(insurance[0]).toBeCloseTo(1.2, 10);
        expect(insurance[1]).toBeCloseTo(0.8, 10);
        expect(insurance[2]).toBeCloseTo(0.4, 10);
    });

    it("gives zero on every month when the insurance rate is 0", () => {
        expect(calculateInsurancePerMonth(table, { mode: "rate", annualRate: 0, basis: "initial" })).toEqual([0, 0, 0]);
        expect(calculateInsurancePerMonth(table, { mode: "rate", annualRate: 0, basis: "remaining" })).toEqual([0, 0, 0]);
    });

    it("gives an empty list for an empty table", () => {
        expect(calculateInsurancePerMonth([], { mode: "flat", monthlyPremium: 25 })).toEqual([]);
        expect(calculateInsurancePerMonth([], { mode: "rate", annualRate: 0.3, basis: "initial" })).toEqual([]);
    });
});

describe("loan totals", () => {
    const noFees = { applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false };

    // Hand-written table: 1 000 over 2 months at 1 % a month. Interest 10 then 5.10.
    const smallTable: AmortizationRow[] = [
        { month: 1, capitalBefore: 1000, interest: 10, amortization: 490, installment: 500, capitalAfter: 510 },
        { month: 2, capitalBefore: 510, interest: 5.1, amortization: 510, installment: 515.1, capitalAfter: 0 },
    ];
    const smallInsurance = [1, 0.5];

    it("adds the fees to the cost and counts a guarantee paid upfront in the total paid", () => {
        const totals = calculateLoanTotals({
            amortizationTable: smallTable,
            insurancePerMonth: smallInsurance,
            applicationFee: 100,
            guaranteeFee: 200,
            isGuaranteeFinanced: false,
        });

        expect(totals.totalInterest).toBeCloseTo(15.1, 10);
        expect(totals.totalInsurance).toBeCloseTo(1.5, 10);
        expect(totals.totalRepaid).toBeCloseTo(1016.6, 10);
        expect(totals.totalCost).toBeCloseTo(16.6, 10);
        expect(totals.totalCostIncludingFees).toBeCloseTo(316.6, 10);
        expect(totals.totalPaidIncludingFees).toBeCloseTo(1316.6, 10);
    });

    it("does not add a financed guarantee to the total paid", () => {
        const totals = calculateLoanTotals({
            amortizationTable: smallTable,
            insurancePerMonth: smallInsurance,
            applicationFee: 100,
            guaranteeFee: 200,
            isGuaranteeFinanced: true,
        });

        expect(totals.totalCostIncludingFees).toBeCloseTo(316.6, 10);
        expect(totals.totalPaidIncludingFees).toBeCloseTo(1116.6, 10);
    });

    it("gives zero totals for an empty table", () => {
        expect(calculateLoanTotals({ amortizationTable: [], insurancePerMonth: [], ...noFees })).toEqual({
            totalInterest: 0,
            totalInsurance: 0,
            totalRepaid: 0,
            totalCost: 0,
            totalCostIncludingFees: 0,
            totalPaidIncludingFees: 0,
        });
    });
});

describe("loan capacity", () => {
    const noInsurance = { mode: "flat", monthlyPremium: 0 } as const;

    it("takes a fixed premium off the budget", () => {
        const insurance = { mode: "flat", monthlyPremium: 100 } as const;
        const capacity = calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate: 3.8, totalMonths: 300, insurance });

        // A budget of 910 € with a premium of 100 € repays as much as a budget of 810 € without premium.
        expect(capacity).toBeCloseTo((176064.32 * 810) / 910, 1);
    });

    it("gives 0 when the fixed premium equals or exceeds the budget", () => {
        const capacityFor = (monthlyPremium: number) =>
            calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate: 3.8, totalMonths: 300, insurance: { mode: "flat", monthlyPremium } });

        expect(capacityFor(910)).toBe(0);
        expect(capacityFor(1200)).toBe(0);
    });

    it("gives 0 without budget", () => {
        expect(calculateMaxLoanPrincipal({ monthlyBudget: 0, interestRate: 3.8, totalMonths: 300, insurance: noInsurance })).toBe(0);
    });
});

describe("loan simulation", () => {
    const noInsurance = { mode: "flat", monthlyPremium: 0 } as const;
    const noFees = { applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false };
    const reference = { interestRate: 3.8, totalMonths: 300 };

    it("repays 273 000 € with 96 935.68 € of interest for a budget of 910 € without insurance", () => {
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, ...reference, insurance: noInsurance });
        const simulation = simulateLoan({ principal, ...reference, insurance: noInsurance, ...noFees });

        expect(principal).toBeCloseTo(176064.32, 2);
        expect(simulation.installment).toBeCloseTo(910, 6);
        expect(simulation.insurancePerMonth).toHaveLength(300);
        expect(simulation.amortizationTable).toHaveLength(300);
        expect(simulation.totals.totalInterest).toBeCloseTo(96935.68, 2);
        expect(simulation.totals.totalRepaid).toBeCloseTo(273000, 2);
    });

    it("gives 12 595.58 € of insurance, 92 463.29 € of interest and a TAEG of 4.34 % at 0.3 % of the initial capital", () => {
        const insurance = { mode: "rate", annualRate: 0.3, basis: "initial" } as const;
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, ...reference, insurance });
        const simulation = simulateLoan({ principal, ...reference, insurance, ...noFees });

        expect(principal).toBeCloseTo(167941.12, 2);
        expect(simulation.totals.totalInsurance).toBeCloseTo(12595.58, 2);
        expect(simulation.totals.totalInterest).toBeCloseTo(92463.29, 2);
        expect(simulation.totals.totalRepaid).toBeCloseTo(273000, 2);
        expect(simulation.annualEffectiveRate! * 100).toBeCloseTo(4.34, 2);
    });

    it("simulates a capital given directly, without budget", () => {
        const simulation = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees });
        const repaidCapital = simulation.amortizationTable.reduce((sum, row) => sum + row.amortization, 0);

        // 100 000 € is 910 / 176 064.32 of the capacity of the 910 € budget.
        expect(simulation.installment).toBeCloseTo((910 * 100000) / 176064.32, 2);
        expect(simulation.amortizationTable).toHaveLength(300);
        expect(repaidCapital).toBeCloseTo(100000, 6);
    });

    it("gives the same installment as the budget for a fixed premium", () => {
        const insurance = { mode: "flat", monthlyPremium: 100 } as const;
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, ...reference, insurance });
        const simulation = simulateLoan({ principal, ...reference, insurance, ...noFees });

        expect(simulation.installment).toBeCloseTo(810, 6);
        expect(simulation.insurancePerMonth.every((value) => value === 100)).toBe(true);
    });

    it("subtracts a financed guarantee from the net amount", () => {
        const simulation = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees, guaranteeFee: 3000, isGuaranteeFinanced: true });

        expect(simulation.netProjectAmount).toBe(97000);
    });

    it("keeps the full capital as net amount when the guarantee is paid upfront", () => {
        const simulation = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees, guaranteeFee: 3000, isGuaranteeFinanced: false });

        expect(simulation.netProjectAmount).toBe(100000);
    });

    it("gives a net amount of 0 when a financed guarantee exceeds the capital", () => {
        const simulation = simulateLoan({ principal: 2000, ...reference, insurance: noInsurance, ...noFees, guaranteeFee: 3000, isGuaranteeFinanced: true });

        expect(simulation.netProjectAmount).toBe(0);
    });

    it("gives a TAEG equal to the equivalent annual rate of 3.8 % without insurance and fees", () => {
        const simulation = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees });

        // (1 + 0.038 / 12)^12 - 1 = 3.867 %, worked out by hand.
        expect(simulation.annualEffectiveRate! * 100).toBeCloseTo(3.867, 2);
        expect(simulation.annualEffectiveRateWithoutInsurance).toBeCloseTo(simulation.annualEffectiveRate!, 10);
    });

    it("gives a rate without insurance lower than the TAEG when there is an insurance", () => {
        const insurance = { mode: "rate", annualRate: 0.3, basis: "initial" } as const;
        const simulation = simulateLoan({ principal: 100000, ...reference, insurance, ...noFees });

        expect(simulation.annualEffectiveRateWithoutInsurance!).toBeLessThan(simulation.annualEffectiveRate!);
    });

    it("raises the TAEG when there are application fees", () => {
        const withoutFee = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees });
        const withFee = simulateLoan({ principal: 100000, ...reference, insurance: noInsurance, ...noFees, applicationFee: 1000 });

        expect(withFee.annualEffectiveRate!).toBeGreaterThan(withoutFee.annualEffectiveRate!);
    });

    it("counts the application and guarantee fees in the totals and in the TAEG", () => {
        const loan = { principal: 12000, interestRate: 0, totalMonths: 12, insurance: noInsurance, applicationFee: 100, isGuaranteeFinanced: true };
        const withoutGuarantee = simulateLoan({ ...loan, guaranteeFee: 0 });
        const withGuarantee = simulateLoan({ ...loan, guaranteeFee: 200 });

        // No interest: the cost is 100 + 200. The repayments of 12 000 already include the financed guarantee.
        expect(withGuarantee.totals.totalCostIncludingFees).toBeCloseTo(300, 10);
        expect(withGuarantee.totals.totalPaidIncludingFees).toBeCloseTo(12100, 10);
        expect(withGuarantee.annualEffectiveRate!).toBeGreaterThan(withoutGuarantee.annualEffectiveRate!);
    });

    it("repays the capital in equal parts at a rate of 0 %", () => {
        const simulation = simulateLoan({ principal: 12000, interestRate: 0, totalMonths: 12, insurance: noInsurance, ...noFees });

        expect(simulation.installment).toBeCloseTo(1000, 10);
        expect(simulation.totals.totalInterest).toBe(0);
        expect(simulation.totals.totalRepaid).toBeCloseTo(12000, 10);
        expect(simulation.annualEffectiveRate).toBeCloseTo(0, 10);
    });

    it("gives an empty table, amounts of 0 and no TAEG for a capital of 0", () => {
        const simulation = simulateLoan({
            principal: 0,
            ...reference,
            insurance: { mode: "rate", annualRate: 0.3, basis: "initial" },
            ...noFees,
            guaranteeFee: 500,
        });

        expect(simulation.installment).toBe(0);
        expect(simulation.amortizationTable).toEqual([]);
        expect(simulation.insurancePerMonth).toEqual([]);
        expect(simulation.totals.totalRepaid).toBe(0);
        expect(simulation.netProjectAmount).toBe(0);
        expect(simulation.annualEffectiveRate).toBeNull();
        expect(simulation.annualEffectiveRateWithoutInsurance).toBeNull();
    });
});

describe("insurance entered", () => {
    it.each([
        [{ mode: "flat", monthlyPremium: 40 }, true],
        [{ mode: "flat", monthlyPremium: 0 }, false],
        [{ mode: "rate", annualRate: 0.3, basis: "initial" }, true],
        [{ mode: "rate", annualRate: 0.3, basis: "remaining" }, true],
        [{ mode: "rate", annualRate: 0, basis: "initial" }, false],
        [{ mode: "rate", annualRate: 0, basis: "remaining" }, false],
    ] as const)("tells for %o that the insurance is entered: %s", (insurance, expected) => {
        expect(hasInsurance(insurance)).toBe(expected);
    });
});

describe("fees that reach the principal", () => {
    it.each([
        [1934, 2000, true],
        [1934, 1934, true],
        [1934, 1933.99, false],
        [176064, 500, false],
    ])("tells for a principal of %d and fees of %d that the fees reach it: %s", (principal, fees, expected) => {
        expect(doFeesReachPrincipal(principal, fees)).toBe(expected);
    });
});

describe("durations of a comparison", () => {
    it.each([
        [25, [15, 20, 25]],
        [22, [15, 20, 22, 25]],
        [10, [10, 15, 20, 25]],
        [27, [15, 20, 25, 27]],
    ])("lists 15, 20 and 25 years plus the chosen %d, sorted, without repeat", (durationYears, expected) => {
        expect(listComparisonYears(durationYears)).toEqual(expected);
    });
});

describe("capacity by duration", () => {
    const noInsurance = { mode: "flat", monthlyPremium: 0 } as const;

    it("gives the capacity over 15, 20 and 25 years, sorted", () => {
        const capacities = calculateCapacityByDuration({ monthlyBudget: 910, interestRate: 3.8, insurance: noInsurance, durationYears: 25 });
        expect(capacities.map((capacity) => capacity.years)).toEqual([15, 20, 25]);
        expect(capacities.map((capacity) => Math.floor(capacity.principal))).toEqual([124707, 152814, 176064]);
    });

    it("adds the chosen duration at its place", () => {
        const capacities = calculateCapacityByDuration({ monthlyBudget: 910, interestRate: 3.8, insurance: noInsurance, durationYears: 22 });
        expect(capacities.map((capacity) => capacity.years)).toEqual([15, 20, 22, 25]);
        expect(Math.floor(capacities[2].principal)).toBe(162646);
    });

    it("puts a duration under 15 years first", () => {
        const capacities = calculateCapacityByDuration({ monthlyBudget: 910, interestRate: 3.8, insurance: noInsurance, durationYears: 10 });
        expect(capacities.map((capacity) => capacity.years)).toEqual([10, 15, 20, 25]);
        expect(capacities[0].principal).toBeLessThan(capacities[1].principal);
    });

    it.each([15, 20, 25])("does not repeat the chosen duration of %d years", (durationYears) => {
        const capacities = calculateCapacityByDuration({ monthlyBudget: 910, interestRate: 3.8, insurance: noInsurance, durationYears });
        expect(capacities.map((capacity) => capacity.years)).toEqual([15, 20, 25]);
    });

    it("includes an insurance given as a rate of the initial capital", () => {
        // The mockup: 610 € of budget, 3.8 %, insurance of 0.30 % of the initial capital, chosen duration of 22 years.
        const capacities = calculateCapacityByDuration({
            monthlyBudget: 610,
            interestRate: 3.8,
            insurance: { mode: "rate", annualRate: 0.3, basis: "initial" },
            durationYears: 22,
        });
        expect(capacities.map((capacity) => Math.floor(capacity.principal))).toEqual([80826, 98308, 104363, 112575]);
    });

    it("gives the same capacity as the capacity for the chosen duration alone", () => {
        const [capacity] = calculateCapacityByDuration({ monthlyBudget: 910, interestRate: 0, insurance: noInsurance, durationYears: 5 });
        expect(capacity.principal).toBe(calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate: 0, totalMonths: 60, insurance: noInsurance }));
    });
});

describe("loan periods", () => {
    const noInsurance = { mode: "flat", monthlyPremium: 0 } as const;
    const noFees = { applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false };

    // The loan of the mockup: budget of 910 €, 3.8 %, 25 years.
    const simulateBudgetLoan = (insurance: Parameters<typeof calculateMaxLoanPrincipal>[0]["insurance"], totalMonths = 300) => {
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 910, interestRate: 3.8, totalMonths, insurance });
        return simulateLoan({ principal, interestRate: 3.8, totalMonths, insurance, ...noFees });
    };

    describe("with an insurance of 0.30 % of the initial capital", () => {
        const simulation = simulateBudgetLoan({ mode: "rate", annualRate: 0.3, basis: "initial" });
        const years = groupByYear(simulation.amortizationTable, simulation.insurancePerMonth);

        it("gives month 1 as in the mockup", () => {
            const [month] = listMonths(simulation.amortizationTable, simulation.insurancePerMonth);

            expect(month.period).toBe(1);
            expect(month.capital).toBeCloseTo(336.2, 2);
            expect(month.interest).toBeCloseTo(531.81, 2);
            expect(month.insurance).toBeCloseTo(41.99, 2);
            expect(month.totalRepaid).toBeCloseTo(910, 2);
            expect(month.capitalAfter).toBeCloseTo(167604.92, 2);
        });

        it("lists one row per month, numbered from 1", () => {
            const months = listMonths(simulation.amortizationTable, simulation.insurancePerMonth);

            expect(months).toHaveLength(300);
            expect(months.map((month) => month.period)).toEqual(Array.from({ length: 300 }, (_, index) => index + 1));
        });

        it("gives year 1 as in the mockup", () => {
            expect(years[0].period).toBe(1);
            expect(years[0].capital).toBeCloseTo(4105.43, 2);
            expect(years[0].interest).toBeCloseTo(6310.75, 2);
            expect(years[0].insurance).toBeCloseTo(503.82, 2);
            expect(years[0].totalRepaid).toBeCloseTo(10920, 2);
            expect(years[0].capitalAfter).toBeCloseTo(163835.7, 2);
        });

        it("gives year 25 as in the mockup, with no capital left", () => {
            expect(years[24].period).toBe(25);
            expect(years[24].capital).toBeCloseTo(10204.91, 2);
            expect(years[24].interest).toBeCloseTo(211.27, 2);
            expect(years[24].insurance).toBeCloseTo(503.82, 2);
            expect(years[24].totalRepaid).toBeCloseTo(10920, 2);
            expect(years[24].capitalAfter).toBeCloseTo(0, 6);
        });

        it("gives one row per year of the loan, numbered from 1", () => {
            expect(years.map((year) => year.period)).toEqual(Array.from({ length: 25 }, (_, index) => index + 1));
        });

        it("adds up to the loan totals", () => {
            const totals = calculateLoanTotals({ ...simulation, applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false });
            const sum = (key: "capital" | "interest" | "insurance" | "totalRepaid") => years.reduce((acc, year) => acc + year[key], 0);

            expect(sum("interest")).toBeCloseTo(totals.totalInterest, 6);
            expect(sum("insurance")).toBeCloseTo(totals.totalInsurance, 6);
            expect(sum("totalRepaid")).toBeCloseTo(totals.totalRepaid, 6);
            expect(sum("capital")).toBeCloseTo(simulation.amortizationTable[0].capitalBefore, 6);
        });
    });

    it("follows the falling insurance on the remaining capital: 10 914.39 € in year 1, 10 432.86 € in year 25", () => {
        const simulation = simulateBudgetLoan({ mode: "rate", annualRate: 0.3, basis: "remaining" });
        const years = groupByYear(simulation.amortizationTable, simulation.insurancePerMonth);

        expect(years[0].totalRepaid).toBeCloseTo(10914.39, 2);
        expect(years[24].totalRepaid).toBeCloseTo(10432.86, 2);
    });

    it("gives a single year for a loan of 1 year, with no capital left", () => {
        const simulation = simulateBudgetLoan(noInsurance, 12);
        const years = groupByYear(simulation.amortizationTable, simulation.insurancePerMonth);

        expect(years).toHaveLength(1);
        expect(Math.floor(years[0].capital)).toBe(10698);
        expect(Math.floor(years[0].interest)).toBe(221);
        expect(years[0].insurance).toBe(0);
        expect(years[0].totalRepaid).toBeCloseTo(10920, 2);
        expect(years[0].capitalAfter).toBeCloseTo(0, 6);
    });

    it("gives no row for an empty table", () => {
        expect(listMonths([], [])).toEqual([]);
        expect(groupByYear([], [])).toEqual([]);
    });
});

describe("validatePrincipal", () => {
    it("accepts a positive capital", () => {
        expect(validatePrincipal(200000)).toBeUndefined();
        expect(validatePrincipal(0.01)).toBeUndefined();
    });

    it.each([undefined, 0, -1, -200000, Number.NaN])("rejects an empty, zero or negative capital: %s", (principal) => {
        expect(validatePrincipal(principal)).toBe("Le capital à emprunter doit être supérieur à 0");
    });
});

describe("groupByYear and listMonths with one-off payments", () => {
    // The loan of the board “deux” of the mockup: the capacity of 910 € a month, then an insurance of 0.30 % of the initial capital.
    const principal = calculateMaxLoanPrincipal({
        monthlyBudget: 910,
        interestRate: 3.8,
        totalMonths: 300,
        insurance: { mode: "flat", monthlyPremium: 0 },
    });
    const payment = (amount: number, installmentNumber: number, effect: OneOffPaymentInput["effect"]): OneOffPaymentInput => ({
        amount,
        installmentNumber,
        effect,
        earlyRepaymentFee: undefined,
    });
    const simulation = simulateEarlyRepayment({
        principal,
        interestRate: 3.8,
        totalMonths: 300,
        insurance: { mode: "rate", annualRate: 0.3, basis: "initial" },
        installmentIncrease: { amount: 100, installmentNumber: 13 },
        oneOffPayments: [payment(20000, 60, "shorten"), payment(15000, 120, "reduceInstallment")],
    });
    const years = groupByYear(simulation.amortizationTable, simulation.insurancePerMonth);
    const cents = (value: number) => Math.round(value * 100) / 100;

    // Year, capital of the installments, one-off payments, interest, insurance, total repaid, capital remaining.
    it.each([
        [1, 4304, 0, 6616, 528.19, 11448.19, 171760.32],
        [2, 5691.56, 0, 6428.44, 528.19, 12648.19, 166068.76],
        [5, 6377.68, 20000, 5742.32, 528.19, 32648.19, 127639.2],
        [10, 8610.01, 15000, 3509.99, 528.19, 27648.19, 72677.48],
        [19, 4695.79, 0, 49.99, 264.1, 5009.88, 0],
    ])("gives year %i as in the table of the mockup", (year, capital, oneOffPayment, interest, insurance, totalRepaid, capitalAfter) => {
        const row = years[year - 1];

        expect({
            period: row.period,
            capital: cents(row.capital),
            oneOffPayment: cents(row.oneOffPayment),
            interest: cents(row.interest),
            insurance: cents(row.insurance),
            totalRepaid: cents(row.totalRepaid),
            capitalAfter: cents(row.capitalAfter),
        }).toEqual({ period: year, capital, oneOffPayment, interest, insurance, totalRepaid, capitalAfter });
    });

    it("stops with the year in which the loan is repaid", () => {
        expect(years).toHaveLength(19);
    });

    it("repays the borrowed capital with the capital of the installments and the one-off payments, month by month and year by year", () => {
        for (const rows of [years, listMonths(simulation.amortizationTable, simulation.insurancePerMonth)]) {
            expect(rows.reduce((sum, row) => sum + row.capital + row.oneOffPayment, 0)).toBeCloseTo(principal, 6);
        }
    });

    it("puts the one-off payment in its month", () => {
        const months = listMonths(simulation.amortizationTable, simulation.insurancePerMonth);

        expect(months[59].oneOffPayment).toBe(20000);
        expect(months[60].oneOffPayment).toBe(0);
    });
});
