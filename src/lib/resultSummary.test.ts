import { describe, expect, it } from "vitest";

import { calculateMaxLoanPrincipal, calculateMonthlyBudget, simulateLoan, type InputMode, type Insurance, type GuaranteeType } from "./loan";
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
    guaranteeType?: GuaranteeType;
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
        guaranteeType = "none",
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
        applicationFee,
        guaranteeType,
        guaranteeFee,
        isGuaranteeFinanced,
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

    it("explains where the amount comes from", () => {
        expect(summary.originRows).toEqual([
            { label: "Revenu mensuel", value: `2${NNBSP}600,00${EURO}` },
            { label: "Crédits en cours", value: `300,00${EURO}` },
            { label: "Budget mensuel", value: `610,00${EURO}`, note: `35${NBSP}% du revenu, moins les crédits en cours` },
            { label: "Assurance", value: `26,09${EURO}`, note: `0,3${NBSP}% par an du capital initial` },
            { label: "Mensualité de crédit", value: `583,91${EURO}`, note: `264 mensualités, au taux de 3,8${NBSP}%` },
            { label: "TAEG estimé", value: `4,62${NBSP}%` },
        ]);
    });

    it("lists the fees, the totals and the rate without insurance", () => {
        expect(summary.costRows).toEqual([
            { label: "Frais de dossier", value: `500,00${EURO}`, note: "payés comptant" },
            { label: "Frais de garantie", value: `2${NNBSP}000,00${EURO}`, note: "payés avec le prêt" },
            { label: "Montant net disponible", value: `102${NNBSP}363${EURO}`, note: "capital emprunté, moins les frais payés avec le prêt" },
            { label: "Total remboursé", value: `161${NNBSP}040${EURO}`, note: "crédit et assurance" },
            { label: "Total payé", value: `161${NNBSP}540${EURO}`, note: "crédit, assurance et frais" },
            { label: "Coût total", value: `56${NNBSP}676${EURO}`, note: "intérêts et assurance" },
            { label: "Coût total avec les frais", value: `59${NNBSP}176${EURO}`, note: "intérêts, assurance et frais" },
            { label: "Taux effectif hors assurance", value: `4,13${NBSP}%`, note: "intérêts et frais" },
        ]);
    });

    it("shows the total cost with the fees when the costs are closed", () => {
        expect(summary.costSummary).toBe(`coût total avec les frais : 59${NNBSP}176${EURO}`);
    });

    it("says where the fees are", () => {
        expect(summary.feeNote).toBe("Sans les frais de dossier. Les frais de garantie, payés avec le prêt, sont dans le capital.");
    });
});

describe("a budget typed by the user, without insurance and fees", () => {
    const summary = summarize({ inputMode: "installment", monthlyBudget: 1000 });

    it("starts the list at the budget, which is the typed value", () => {
        expect(summary.originRows.map((row) => row.label)).toEqual(["Budget mensuel", "Assurance", "Mensualité de crédit", "TAEG partiel"]);
        expect(summary.originRows[0]).toEqual({ label: "Budget mensuel", value: `1${NNBSP}000,00${EURO}`, note: "votre saisie" });
    });

    it("shows an insurance that is not entered, at 0 €", () => {
        expect(summary.originRows[1]).toEqual({ label: "Assurance", value: `0,00${EURO}`, note: "non saisie" });
        expect(summary.capacityNote).toBe("Sans assurance, sur 25 ans");
    });

    it("gives the name of the partial rate as a label, and what is missing as a note", () => {
        expect(summary.originRows[3]).toEqual({ label: "TAEG partiel", value: `3,87${NBSP}%`, note: "assurance et frais de dossier non saisis" });
    });

    it("has no fee line, no total paid and no cost with fees", () => {
        expect(summary.costRows.map((row) => row.label)).toEqual(["Total remboursé", "Coût total", "Taux effectif hors assurance"]);
        expect(summary.costSummary).toBe(`coût total : 106${NNBSP}523${EURO}`);
        expect(summary.feeNote).toBeNull();
    });
});

describe("the origin of the amount", () => {
    it("does not show current loans of 0 €, and says that the budget is 35 % of the income", () => {
        const { originRows } = summarize();

        expect(originRows.map((row) => row.label)).toEqual(["Revenu mensuel", "Budget mensuel", "Assurance", "Mensualité de crédit", "TAEG partiel"]);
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
        expect(summary.originRows.find((row) => row.label.startsWith("TAEG"))?.note).toContain("assurance");
    });

    it("counts the months of the duration", () => {
        const { originRows } = summarize({ durationYears: 15, interestRate: 4 });

        expect(originRows.find((row) => row.label === "Mensualité de crédit")?.note).toBe(`180 mensualités, au taux de 4${NBSP}%`);
    });
});

describe("the fees", () => {
    it("shows no net amount for a guarantee paid in cash", () => {
        const { costRows } = summarize({ guaranteeFee: 2000 });

        expect(costRows.map((row) => row.label)).toEqual([
            "Frais de garantie",
            "Total remboursé",
            "Total payé",
            "Coût total",
            "Coût total avec les frais",
            "Taux effectif hors assurance",
        ]);
        expect(costRows[0]).toEqual({ label: "Frais de garantie", value: `2${NNBSP}000,00${EURO}`, note: "payés comptant" });
    });

    it("shows a net amount for a guarantee fee paid with the loan, even without application fee", () => {
        const { costRows } = summarize({ guaranteeFee: 2000, isGuaranteeFinanced: true });

        expect(costRows.find((row) => row.label === "Montant net disponible")?.value).toBe(`174${NNBSP}064${EURO}`);
        expect(costRows.map((row) => row.label)).not.toContain("Frais de dossier");
    });

    it("shows no line of guarantee fees when the fee is 0 €, even paid with the loan", () => {
        const { costRows } = summarize({ guaranteeFee: 0, isGuaranteeFinanced: true });

        expect(costRows.map((row) => row.label)).toEqual(["Total remboursé", "Coût total", "Taux effectif hors assurance"]);
    });

    it("shows “—” for both rates and explains it when the fees reach the capacity", () => {
        // 2 600 € of income, 900 € of loans, 25 years, a guarantee of 2 000 € paid with the loan.
        const summary = summarize({ currentLoanInstallments: 900, guaranteeFee: 2000, isGuaranteeFinanced: true });

        expect(summary.originRows.find((row) => row.label === "Budget mensuel")?.value).toBe(`10,00${EURO}`);
        expect(summary.originRows.find((row) => row.label.startsWith("TAEG"))?.value).toBe("—");
        expect(summary.costRows.find((row) => row.label === "Montant net disponible")?.value).toBe(`0${NBSP}€`);
        expect(summary.costRows.find((row) => row.label === "Taux effectif hors assurance")?.value).toBe("—");
        expect(summary.feeNote).toBe(
            "Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables."
        );
    });
});

describe("what the user will repay", () => {
    const withInsurance = summarize({ insurance: { mode: "rate", annualRate: 0.3, basis: "initial" } }).repayment;

    it("gives the total in the title", () => {
        expect(withInsurance.title).toBe(`Vous rembourserez 273${NNBSP}000${EURO}`);
    });

    it("gives the capital, the interest and the insurance, with the capital floored", () => {
        expect(withInsurance.parts.map(({ key, label, value }) => ({ key, label, value }))).toEqual([
            { key: "capital", label: "Capital", value: `167${NNBSP}941${EURO}` },
            { key: "interest", label: "Intérêts", value: `92${NNBSP}463${EURO}` },
            { key: "insurance", label: "Assurance", value: `12${NNBSP}596${EURO}` },
        ]);
    });

    it("gives shares that come from the amounts, not rounded, and that add up to 1", () => {
        const shares = withInsurance.parts.map((part) => part.share);

        expect(shares[0]).toBeCloseTo(167941.6 / 273000, 3);
        expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 12);
    });

    it("has two parts without insurance", () => {
        const { title, parts } = summarize().repayment;

        expect(title).toBe(`Vous rembourserez 273${NNBSP}000${EURO}`);
        expect(parts.map(({ key, value }) => ({ key, value }))).toEqual([
            { key: "capital", value: `176${NNBSP}064${EURO}` },
            { key: "interest", value: `96${NNBSP}936${EURO}` },
        ]);
    });

    it("has no part for an insurance of 0 € or 0 %", () => {
        expect(summarize({ insurance: { mode: "rate", annualRate: 0, basis: "initial" } }).repayment.parts.map((part) => part.key)).toEqual([
            "capital",
            "interest",
        ]);
    });

    it("keeps the interest at 0 € in the list, with a share of 0, at a rate of 0 %", () => {
        const { title, parts } = summarize({ interestRate: 0 }).repayment;

        expect(title).toBe(`Vous rembourserez 273${NNBSP}000${EURO}`);
        expect(parts.map(({ key, value }) => ({ key, value }))).toEqual([
            { key: "capital", value: `273${NNBSP}000${EURO}` },
            { key: "interest", value: `0${NBSP}€` },
        ]);
        expect(parts[0].share).toBeCloseTo(1, 12);
        expect(parts[1].share).toBe(0);
    });
});

describe("the capacity by duration", () => {
    it("lists 15, 20 and 25 years, the longest being the largest", () => {
        const { durations } = summarize();

        expect(durations.map(({ label, value, chosen }) => ({ label, value, chosen }))).toEqual([
            { label: "15 ans", value: `124${NNBSP}707${EURO}`, chosen: false },
            { label: "20 ans", value: `152${NNBSP}814${EURO}`, chosen: false },
            { label: "25 ans", value: `176${NNBSP}064${EURO}`, chosen: true },
        ]);
        // The lengths of the mockup: 70,8 % and 86,8 % of the largest capacity.
        expect(durations.map(({ share }) => share)[0]).toBeCloseTo(0.708, 3);
        expect(durations[1].share).toBeCloseTo(0.868, 3);
        expect(durations[2].share).toBe(1);
    });

    it("adds the chosen duration at its place, and scales the bars on the largest capacity", () => {
        const { durations } = summarize({ durationYears: 22 });

        expect(durations.map(({ label, value, chosen }) => ({ label, value, chosen }))).toEqual([
            { label: "15 ans", value: `124${NNBSP}707${EURO}`, chosen: false },
            { label: "20 ans", value: `152${NNBSP}814${EURO}`, chosen: false },
            { label: "22 ans", value: `162${NNBSP}646${EURO}`, chosen: true },
            { label: "25 ans", value: `176${NNBSP}064${EURO}`, chosen: false },
        ]);
        expect(durations.at(-1)?.share).toBe(1);
    });

    it("shows a duration of 10 years before the others, and the longest as the reference", () => {
        const { durations } = summarize({ durationYears: 10 });

        expect(durations.map((duration) => duration.label)).toEqual(["10 ans", "15 ans", "20 ans", "25 ans"]);
        expect(durations.filter((duration) => duration.chosen).map((duration) => duration.label)).toEqual(["10 ans"]);
        expect(durations[0].share).toBeLessThan(durations[1].share);
    });

    it("includes the insurance rate in each capacity", () => {
        const { durations } = summarize({
            inputMode: "installment",
            monthlyBudget: 610,
            durationYears: 22,
            insurance: { mode: "rate", annualRate: 0.3, basis: "initial" },
        });

        expect(durations.map((duration) => duration.value)).toEqual([
            `80${NNBSP}826${EURO}`,
            `98${NNBSP}308${EURO}`,
            `104${NNBSP}363${EURO}`,
            `112${NNBSP}575${EURO}`,
        ]);
    });
});

describe("the TAEG label and the guarantee type", () => {
    it("says “TAEG estimé” without a guarantee when insurance and application fees are entered", () => {
        // The example of the issue #29: no guarantee, insurance of 30 € per month, 1 000 € of application fees.
        const { originRows } = summarize({
            guaranteeType: "none",
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = originRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });

    it("says “frais de garantie non saisis” for a caution without guarantee fees", () => {
        const { originRows } = summarize({
            guaranteeType: "caution",
            guaranteeFee: 0,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = originRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG partiel");
        expect(rateRow?.note).toBe("frais de garantie non saisis");
    });

    it("says “frais de garantie non saisis” for a mortgage without guarantee fees", () => {
        const { originRows } = summarize({
            guaranteeType: "mortgage",
            guaranteeFee: 0,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = originRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG partiel");
        expect(rateRow?.note).toBe("frais de garantie non saisis");
    });

    it("says “TAEG estimé” for a caution with guarantee fees entered", () => {
        const { originRows } = summarize({
            guaranteeType: "caution",
            guaranteeFee: 2000,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = originRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });

    it("says “TAEG estimé” for a mortgage with guarantee fees entered", () => {
        const { originRows } = summarize({
            guaranteeType: "mortgage",
            guaranteeFee: 2000,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = originRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });
});
