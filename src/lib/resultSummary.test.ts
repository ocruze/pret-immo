import { describe, expect, it } from "vitest";

import { calculateMaxLoanPrincipal, calculateMonthlyBudget, simulateLoan, type InputMode, type Insurance } from "./loan";
import { buildResultSummary } from "./resultSummary";

const NBSP = "\u00A0";
const NNBSP = "\u202F";
const EURO = `${NBSP}€`;

type Scenario = {
    inputMode?: InputMode;
    monthlyIncome?: number;
    currentLoanInstallments?: number;
    monthlyBudget?: number;
    durationYears?: number;
    interestRate?: number;
    insurance?: Insurance;
    applicationFee?: number;
    guaranteeFee?: number;
    isGuaranteeFinanced?: boolean;
};

// The same calls as the page: the budget, then the capacity, then the simulation of that capacity.
const summarize = (scenario: Scenario = {}) => {
    const {
        inputMode = "income",
        monthlyIncome = 2600,
        currentLoanInstallments = 0,
        durationYears = 25,
        interestRate = 3.8,
        insurance = { mode: "flat", monthlyPremium: 0 },
        applicationFee = 0,
        guaranteeFee = 0,
        isGuaranteeFinanced = false,
    } = scenario;
    const monthlyBudget = scenario.monthlyBudget ?? calculateMonthlyBudget(monthlyIncome, currentLoanInstallments);
    const totalMonths = durationYears * 12;
    const principal = calculateMaxLoanPrincipal({ monthlyBudget, interestRate, totalMonths, insurance });
    const simulation = simulateLoan({ principal, interestRate, totalMonths, insurance, applicationFee, guaranteeFee, isGuaranteeFinanced });
    return buildResultSummary({
        inputMode,
        monthlyIncome,
        currentLoanInstallments,
        monthlyBudget,
        durationYears,
        interestRate,
        insurance,
        principal,
        simulation,
    });
};

describe("the full example over 22 years", () => {
    // 2 600 € of income, 300 € of loans, 22 years, 3.8 %, insurance of 0.30 % of the initial capital,
    // 500 € of application fee, a guarantee of 2 000 € paid with the loan.
    const summary = summarize({
        currentLoanInstallments: 300,
        durationYears: 22,
        insurance: { mode: "rate", annualRate: 0.3, basis: "initial" },
        applicationFee: 500,
        guaranteeFee: 2000,
        isGuaranteeFinanced: true,
    });

    it("says that the insurance is included, over the duration", () => {
        expect(summary.capacityNote).toBe("Assurance comprise, sur 22 ans");
    });

    it("explains where the amount comes from, without the TAEG", () => {
        expect(summary.originRows).toEqual([
            { label: "Revenu mensuel", value: `2${NNBSP}600,00${EURO}` },
            { label: "Crédits en cours", value: `300,00${EURO}` },
            { label: "Budget mensuel", value: `610,00${EURO}`, note: `35${NBSP}% du revenu, moins les crédits en cours` },
            { label: "Assurance", value: `26,09${EURO}`, note: `0,3${NBSP}% par an du capital initial` },
            { label: "Mensualité de crédit", value: `583,91${EURO}`, note: `264 mensualités, au taux de 3,8${NBSP}%` },
        ]);
    });
});

describe("a budget typed by the user, without insurance and fees", () => {
    const summary = summarize({ inputMode: "installment", monthlyBudget: 1000 });

    it("starts the list at the budget, which is the typed value", () => {
        expect(summary.originRows.map((row) => row.label)).toEqual(["Budget mensuel", "Assurance", "Mensualité de crédit"]);
        expect(summary.originRows[0]).toEqual({ label: "Budget mensuel", value: `1${NNBSP}000,00${EURO}`, note: "votre saisie" });
    });

    it("shows an insurance that is not entered, at 0 €", () => {
        expect(summary.originRows[1]).toEqual({ label: "Assurance", value: `0,00${EURO}`, note: "non saisie" });
        expect(summary.capacityNote).toBe("Sans assurance, sur 25 ans");
    });
});

describe("the origin of the amount", () => {
    it("does not show current loans of 0 €, and says that the budget is 35 % of the income", () => {
        const { originRows } = summarize();

        expect(originRows.map((row) => row.label)).toEqual(["Revenu mensuel", "Budget mensuel", "Assurance", "Mensualité de crédit"]);
        expect(originRows[1]).toEqual({ label: "Budget mensuel", value: `910,00${EURO}`, note: `35${NBSP}% du revenu` });
    });

    it("gives the premium of the first month, and says that it goes down, for an insurance on the remaining capital", () => {
        const { originRows } = summarize({ monthlyIncome: 2600, insurance: { mode: "rate", annualRate: 0.3, basis: "remaining" } });

        expect(originRows.find((row) => row.label === "Assurance")).toEqual({
            label: "Assurance",
            value: `41,99${EURO}`,
            note: `0,3${NBSP}% par an du capital restant dû. Prime du premier mois, elle baisse ensuite.`,
        });
    });

    it("says that a fixed premium is what the user typed", () => {
        const { originRows } = summarize({ insurance: { mode: "flat", monthlyPremium: 40 } });

        expect(originRows.find((row) => row.label === "Assurance")).toEqual({ label: "Assurance", value: `40,00${EURO}`, note: "prime fixe, votre saisie" });
    });

    it.each<Insurance>([
        { mode: "flat", monthlyPremium: 0 },
        { mode: "rate", annualRate: 0, basis: "initial" },
        { mode: "rate", annualRate: 0, basis: "remaining" },
    ])("counts %o as an insurance that is not entered, everywhere", (insurance) => {
        const summary = summarize({ insurance });

        expect(summary.capacityNote).toBe("Sans assurance, sur 25 ans");
        expect(summary.originRows.find((row) => row.label === "Assurance")).toEqual({ label: "Assurance", value: `0,00${EURO}`, note: "non saisie" });
    });

    it("counts the months of the duration", () => {
        const { originRows } = summarize({ durationYears: 15, interestRate: 4 });

        expect(originRows.find((row) => row.label === "Mensualité de crédit")?.note).toBe(`180 mensualités, au taux de 4${NBSP}%`);
    });
});
