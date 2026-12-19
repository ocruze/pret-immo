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
    calculateMonthlyInstallmentForPrincipal,
    toMonthlyRate,
    validateApplicationFee,
    validateBudgetInputs,
    validateGuaranteeFee,
    validateInsurance,
    validateInterestRate,
    getInterestRateWarning,
    calculateTotalCostWithFees,
    calculateTotalPaid,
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
        [{ hasInsurance: true, hasApplicationFee: false, hasGuaranteeFee: true }, "TAEG partiel : frais de dossier non saisis"],
        [{ hasInsurance: true, hasApplicationFee: true, hasGuaranteeFee: false }, "TAEG partiel : frais de garantie non saisis"],
        [{ hasInsurance: true, hasApplicationFee: false, hasGuaranteeFee: false }, "TAEG partiel : frais de dossier et de garantie non saisis"],
        [{ hasInsurance: false, hasApplicationFee: false, hasGuaranteeFee: true }, "TAEG partiel : assurance et frais de dossier non saisis"],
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
        expect(validateApplicationFee(-1)).toBeTruthy();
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
