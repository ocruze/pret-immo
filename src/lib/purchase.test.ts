import { describe, expect, it } from "vitest";

import type { Insurance } from "./loan";
import { formatCurrency, formatDebtRatio, formatExactCurrency, formatWholeCurrency } from "./number";
import { buildContributionSteps, calculatePurchasePrice, calculatePurchaseSetting, interestShade, validatePurchaseInputs } from "./purchase";

describe("buildContributionSteps", () => {
    it.each([
        { max: 60000, steps: [60000, 50000, 40000, 30000, 20000, 10000, 0] },
        { max: 47500, steps: [47500, 40000, 30000, 20000, 10000, 0] },
        { max: 6000, steps: [6000, 5000, 4000, 3000, 2000, 1000, 0] },
        { max: 6001, steps: [6001, 6000, 4000, 2000, 0] },
        { max: 500, steps: [500, 0] },
        { max: 0, steps: [0] },
        { max: 216000, steps: [216000, 200000, 150000, 100000, 50000, 0] },
        { max: 600000, steps: [600000, 500000, 400000, 300000, 200000, 100000, 0] },
        { max: 1000000, steps: [1000000, 800000, 600000, 400000, 200000, 0] },
        { max: 2500000, steps: [2500000, 2000000, 1500000, 1000000, 500000, 0] },
    ])("gives at most 7 round steps from $max down to 0", ({ max, steps }) => {
        expect(buildContributionSteps(max)).toEqual(steps);
    });

    it("ignores a floating-point residue of the maximum", () => {
        const max = 60000.00000000001;
        expect(buildContributionSteps(max)).toEqual([max, 50000, 40000, 30000, 20000, 10000, 0]);
    });
});

const noInsurance: Insurance = { mode: "flat", monthlyPremium: 0 };

// The amounts as the screen shows them.
const show = (setting: ReturnType<typeof calculatePurchaseSetting>) => ({
    principal: formatWholeCurrency(setting.principal),
    installment: formatCurrency(setting.installment),
    totalInterest: formatWholeCurrency(setting.totalInterest),
    debtRatio: formatDebtRatio(setting.debtRatio, setting.isOverLimit),
    keptSavings: formatWholeCurrency(setting.keptSavings),
});

// The purchase of the examples of the issue: 200 000 € and 16 000 € of purchase fees.
const settingOf = (overrides: Partial<Parameters<typeof calculatePurchaseSetting>[0]> = {}) =>
    calculatePurchaseSetting({
        price: 200000,
        purchaseFees: 16000,
        availableContribution: 60000,
        contribution: 40000,
        durationYears: 20,
        interestRate: 3.27,
        monthlyIncome: 3600,
        currentLoanInstallments: 0,
        insurance: noInsurance,
        applicationFee: 1000,
        guaranteeFee: 0,
        isGuaranteeFinanced: false,
        ...overrides,
    });

describe("calculatePurchaseSetting", () => {
    it("gives the loan, the debt ratio and the kept savings of a setting", () => {
        const setting = settingOf();

        expect(show(setting)).toEqual({
            principal: formatWholeCurrency(176000),
            installment: formatCurrency(1000.05),
            totalInterest: formatWholeCurrency(64012),
            debtRatio: formatDebtRatio(0.278, false),
            keptSavings: formatWholeCurrency(19000),
        });
        expect(setting.isOverLimit).toBe(false);
        expect(setting.shortfall).toBe(0);
    });

    it("counts the insurance in the debt ratio", () => {
        const setting = settingOf({ insurance: { mode: "rate", annualRate: 0.3, basis: "initial" } });

        expect(formatDebtRatio(setting.debtRatio, setting.isOverLimit)).toBe(formatDebtRatio(0.29, false));
        expect(formatCurrency(setting.installment)).toBe(formatCurrency(1000.05));
    });

    it("counts the current loans in the debt ratio", () => {
        // (1 000,05 + 200) ÷ 3 600 = 33,3 %.
        const setting = settingOf({ currentLoanInstallments: 200 });

        expect(formatDebtRatio(setting.debtRatio, setting.isOverLimit)).toBe(formatDebtRatio(0.333, false));
    });

    it("adds a financed guarantee to the loan, and does not take it from the savings", () => {
        const setting = settingOf({ guaranteeFee: 2000, isGuaranteeFinanced: true });

        expect(setting.principal).toBe(178000);
        expect(formatCurrency(setting.installment)).toBe(formatCurrency(1011.42));
        expect(setting.keptSavings).toBe(19000);
    });

    it("takes a guarantee paid upfront from the savings", () => {
        const setting = settingOf({ guaranteeFee: 2000 });

        expect(setting.principal).toBe(176000);
        expect(setting.keptSavings).toBe(17000);
    });

    it("gives the free setting of the issue: 42 500 € over 22 years at 3,30 %", () => {
        const setting = settingOf({ contribution: 42500, durationYears: 22, interestRate: 3.3 });

        expect(show(setting)).toEqual({
            principal: formatWholeCurrency(173500),
            installment: formatCurrency(925.24),
            totalInterest: formatWholeCurrency(70763),
            debtRatio: formatDebtRatio(0.257, false),
            keptSavings: formatWholeCurrency(16500),
        });
        expect(formatCurrency(settingOf({ durationYears: 22, interestRate: 3.3 }).installment)).toBe(formatCurrency(938.57));
    });

    it("tells that a setting is above the limit of 35 %", () => {
        const setting = settingOf({ contribution: 30000, durationYears: 15, interestRate: 3.14 });

        expect(formatCurrency(setting.installment)).toBe(formatCurrency(1297.04));
        expect(formatDebtRatio(setting.debtRatio, setting.isOverLimit)).toBe(formatDebtRatio(0.36, true));
        expect(setting.isOverLimit).toBe(true);
    });

    it("gives the missing sum when the savings do not cover the fees", () => {
        const setting = settingOf({ contribution: 60000 });

        expect(setting.keptSavings).toBe(-1000);
        expect(setting.shortfall).toBe(1000);
    });

    it("repays the capital alone at 0 %", () => {
        const setting = settingOf({ interestRate: 0 });

        // 176 000 € ÷ 240 months.
        expect(formatCurrency(setting.installment)).toBe(formatCurrency(733.33));
        expect(setting.totalInterest).toBe(0);
    });
});

describe("calculatePurchaseSetting without a loan", () => {
    it.each([
        { name: "guarantee paid upfront", isGuaranteeFinanced: false },
        { name: "financed guarantee", isGuaranteeFinanced: true },
    ])("borrows nothing and deducts no fee when the contribution reaches the cost ($name)", ({ isGuaranteeFinanced }) => {
        const setting = settingOf({ availableContribution: 230000, contribution: 216000, guaranteeFee: 2000, isGuaranteeFinanced });

        expect(setting).toEqual({
            hasLoan: false,
            principal: 0,
            installment: 0,
            totalInterest: 0,
            debtRatio: 0,
            isOverLimit: false,
            keptSavings: 14000,
            shortfall: 0,
        });
    });

    it("is not above the limit of 35 % when the current loans alone exceed it", () => {
        // 1 000 € of current loans on an income of 2 600 € is 38,5 %.
        const setting = settingOf({ contribution: 216000, availableContribution: 216000, currentLoanInstallments: 1000, monthlyIncome: 2600 });

        expect(setting.hasLoan).toBe(false);
        expect(setting.isOverLimit).toBe(false);
    });

    it("borrows nothing when only a floating-point residue separates the contribution from the cost", () => {
        // 200 000,10 + 16 000,20 is 216 000,30000000002.
        const setting = settingOf({ price: 200000.1, purchaseFees: 16000.2, availableContribution: 216000.3, contribution: 216000.3 });

        expect(setting.principal).toBe(0);
        expect(setting.keptSavings).toBe(0);
    });
});

describe("interestShade", () => {
    it.each([
        { interest: 64012, maxInterest: 103215, shade: 3 },
        { interest: 103215, maxInterest: 103215, shade: 4 },
        { interest: 0, maxInterest: 103215, shade: 0 },
        { interest: 0, maxInterest: 0, shade: 0 },
    ])("gives shade $shade for $interest of $maxInterest", ({ interest, maxInterest, shade }) => {
        expect(interestShade(interest, maxInterest)).toBe(shade);
    });
});

// Valid inputs. A value of undefined means an empty field.
const errorsOf = (overrides: Partial<Parameters<typeof validatePurchaseInputs>[0]> = {}) =>
    validatePurchaseInputs({
        price: 200000,
        purchaseFees: 16000,
        availableContribution: 60000,
        monthlyIncome: 3600,
        currentLoanInstallments: 0,
        rates: { 15: 3.14, 20: 3.27, 25: 3.35 },
        otherContribution: undefined,
        otherDuration: undefined,
        otherRate: undefined,
        ...overrides,
    });

describe("validatePurchaseInputs: the form", () => {
    it("accepts valid inputs, and empty optional fields", () => {
        expect(errorsOf()).toEqual({});
        expect(errorsOf({ purchaseFees: undefined, availableContribution: undefined, currentLoanInstallments: undefined })).toEqual({});
    });

    it.each([undefined, 0, -1])("asks for a price above 0 (%s)", (price) => {
        expect(errorsOf({ price })).toEqual({ price: "Le prix du bien doit être supérieur à 0" });
    });

    it("refuses negative purchase fees and a negative available contribution", () => {
        expect(errorsOf({ purchaseFees: -1, availableContribution: -1 })).toEqual({
            purchaseFees: "Les frais d’achat ne peuvent pas être négatifs",
            availableContribution: "L’apport disponible ne peut pas être négatif",
        });
    });

    it("keeps the messages of the other objectives for the income and the current loans", () => {
        expect(errorsOf({ monthlyIncome: undefined, currentLoanInstallments: -1 })).toEqual({
            monthlyIncome: "Le revenu mensuel doit être supérieur à 0",
            currentLoanInstallments: "Les mensualités des crédits en cours ne peuvent pas être négatives",
        });
    });
});

describe("validatePurchaseInputs: the card", () => {
    it("checks each rate of 15, 20 and 25 years like the other objectives. A rate of 0 % is valid", () => {
        expect(errorsOf({ rates: { 15: 0, 20: undefined, 25: -1 } })).toEqual({
            rate20: "Veuillez saisir le taux d’intérêt",
            rate25: "Le taux d’intérêt ne peut pas être négatif",
        });
        expect(errorsOf({ rates: { 15: 101, 20: 3.27, 25: 3.35 } })).toEqual({ rate15: "Le taux d’intérêt ne peut pas dépasser 100 %" });
    });

    it.each([1, 22, 25, undefined])("accepts another duration of %s years", (otherDuration) => {
        expect(errorsOf({ otherDuration })).toEqual({});
    });

    it.each([0, -1, 26, 30, 22.5])("refuses another duration of %s years", (otherDuration) => {
        expect(errorsOf({ otherDuration })).toEqual({ otherDuration: "La durée doit être comprise entre 1 et 25 ans" });
    });

    it("checks the rate of the other duration as soon as it is entered", () => {
        expect(errorsOf({ otherRate: 0 })).toEqual({});
        expect(errorsOf({ otherRate: -1 })).toEqual({ otherRate: "Le taux d’intérêt ne peut pas être négatif" });
        expect(errorsOf({ otherRate: 101 })).toEqual({ otherRate: "Le taux d’intérêt ne peut pas dépasser 100 %" });
    });

    const tooHigh = (amount: number) => `L’apport ne peut pas dépasser ${formatExactCurrency(amount)}`;

    it("accepts another contribution from 0 up to the contribution of the first row", () => {
        expect(errorsOf({ otherContribution: 0 })).toEqual({});
        expect(errorsOf({ otherContribution: 60000 })).toEqual({});
    });

    it("refuses a negative other contribution", () => {
        expect(errorsOf({ otherContribution: -1 })).toEqual({ otherContribution: "L’apport ne peut pas être négatif" });
    });

    it("refuses another contribution above the available contribution", () => {
        expect(errorsOf({ otherContribution: 75000 })).toEqual({ otherContribution: tooHigh(60000) });
    });

    it("caps the other contribution at the cost of the purchase", () => {
        expect(errorsOf({ availableContribution: 230000, otherContribution: 220000 })).toEqual({ otherContribution: tooHigh(216000) });
    });

    it("counts an empty available contribution as 0 €", () => {
        expect(errorsOf({ availableContribution: undefined, otherContribution: 1 })).toEqual({ otherContribution: tooHigh(0) });
    });

    it.each([{ price: undefined }, { purchaseFees: -1 }, { availableContribution: -1 }])(
        "gives no upper bound while the first row is unknown (%o)",
        (overrides) => {
            expect(errorsOf({ ...overrides, otherContribution: 75000 }).otherContribution).toBeUndefined();
        }
    );
});

// The price of a property whose purchase needs a given loan. The three examples of issue #36: 25 years at 3.8 %, 60 000 € and 16 000 € of fees.
describe("calculatePurchasePrice", () => {
    const priceOf = (overrides: Partial<Parameters<typeof calculatePurchasePrice>[0]> = {}) =>
        calculatePurchasePrice({
            principal: 200000,
            guaranteeFee: 0,
            isGuaranteeFinanced: false,
            availableContribution: 60000,
            purchaseFees: 16000,
            ...overrides,
        });

    it("adds the contribution to the capital and removes the purchase fees: 244 000 € for 200 000 €", () => {
        expect(priceOf()).toBe(244000);
    });

    it("removes the guarantee paid with the loan, and not the guarantee paid in cash: 267 151 € for 225 151 €", () => {
        expect(priceOf({ principal: 225151, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(267151);
        expect(priceOf({ principal: 225151, guaranteeFee: 2000 })).toBe(269151);
    });

    it("gives no price of 0 € or less", () => {
        expect(priceOf({ principal: 16000, availableContribution: 0 })).toBeNull();
        expect(priceOf({ principal: 15000, availableContribution: 0 })).toBeNull();
        expect(priceOf({ principal: 16001, availableContribution: 0 })).toBe(1);
    });

    it("has no floating-point residue: it is not a price, and it does not show in the price", () => {
        expect(priceOf({ principal: 0.1, availableContribution: 0.2, purchaseFees: 0.3 })).toBeNull();
        expect(priceOf({ principal: 200000.4, availableContribution: 60000.3, purchaseFees: 16000.6 })).toBe(244000.1);
    });

    it("gives no price when the guarantee paid with the loan reaches or exceeds the capital", () => {
        const financed = { guaranteeFee: 2000, isGuaranteeFinanced: true };

        expect(priceOf({ principal: 1500, ...financed })).toBeNull();
        expect(priceOf({ principal: 2000, ...financed })).toBeNull();
        expect(priceOf({ principal: 2001, ...financed })).toBe(44001);
        // Paid in cash, the guarantee is not in the capital.
        expect(priceOf({ principal: 1500, guaranteeFee: 2000 })).toBe(45500);
    });
});
