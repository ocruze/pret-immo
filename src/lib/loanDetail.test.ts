import { describe, expect, it } from "vitest";

import { calculateMaxLoanPrincipal, simulateLoan, type GuaranteeType, type Insurance } from "./loan";
import { buildLoanDetail, buildYourLoan, type Loan } from "./loanDetail";

const NBSP = "\u00A0";
const NNBSP = "\u202F";
const EURO = `${NBSP}€`;

type Scenario = {
    principal: number;
    principalName?: string;
    durationYears?: number;
    interestRate?: number;
    insurance?: Insurance;
    applicationFee?: number;
    guaranteeType?: GuaranteeType;
    guaranteeFee?: number;
    isGuaranteeFinanced?: boolean;
};

// The same calls as the page: the simulation of the capital gives the loan.
const loanOf = (scenario: Scenario): Loan => {
    const {
        principal,
        principalName = "le capital à emprunter",
        durationYears = 25,
        interestRate = 3.8,
        insurance = { mode: "flat", monthlyPremium: 0 },
        applicationFee = 0,
        guaranteeType = "none",
        guaranteeFee = 0,
        isGuaranteeFinanced = false,
    } = scenario;
    const totalMonths = durationYears * 12;
    const simulation = simulateLoan({ principal, interestRate, totalMonths, insurance, applicationFee, guaranteeFee, isGuaranteeFinanced });
    return {
        principal,
        principalName,
        interestRate,
        durationYears,
        insurance,
        applicationFee,
        guaranteeType,
        guaranteeFee,
        isGuaranteeFinanced,
        simulation,
    };
};
const detail = (scenario: Scenario) => buildLoanDetail(loanOf(scenario));

const NO_INSURANCE: Insurance = { mode: "flat", monthlyPremium: 0 };
const remaining: Insurance = { mode: "rate", annualRate: 0.3, basis: "remaining" };

// The loan of the mockup: the capacity of a budget of 1 220 € over 25 years, 225 151 €, with an insurance of 0.30 % of the remaining
// capital, 1 000 € of application fee and a guarantee of 2 000 € paid with the loan.
const mockup: Scenario = {
    principal: calculateMaxLoanPrincipal({ monthlyBudget: 1220, interestRate: 3.8, totalMonths: 300, insurance: remaining }),
    insurance: remaining,
    applicationFee: 1000,
    guaranteeType: "caution",
    guaranteeFee: 2000,
    isGuaranteeFinanced: true,
};

describe("the fees of the detail", () => {
    it("lists each fee with how it is paid, then the net amount", () => {
        expect(detail(mockup).feeRows).toEqual([
            { label: "Frais de dossier et de courtage", value: `1${NNBSP}000,00${EURO}`, note: "payés comptant" },
            { label: "Frais de garantie", value: `2${NNBSP}000,00${EURO}`, note: "payés avec le prêt" },
            { label: "Montant net disponible", value: `223${NNBSP}151${EURO}`, note: "capital emprunté, moins les frais payés avec le prêt" },
        ]);
    });

    it("is empty without fees, even for a guarantee of 0 € paid with the loan", () => {
        expect(detail({ principal: 176064 }).feeRows).toEqual([]);
        expect(detail({ principal: 176064, isGuaranteeFinanced: true }).feeRows).toEqual([]);
    });

    it("gives a net amount for a guarantee paid with the loan, even without application fee", () => {
        const { feeRows } = detail({ principal: 176064, guaranteeFee: 2000, isGuaranteeFinanced: true });

        expect(feeRows.map((row) => [row.label, row.value])).toEqual([
            ["Frais de garantie", `2${NNBSP}000,00${EURO}`],
            ["Montant net disponible", `174${NNBSP}064${EURO}`],
        ]);
    });

    it("has no net amount for a guarantee paid in cash", () => {
        expect(detail({ principal: 176064, guaranteeFee: 2000 }).feeRows).toEqual([
            { label: "Frais de garantie", value: `2${NNBSP}000,00${EURO}`, note: "payés comptant" },
        ]);
    });
});

describe("the costs and rates of the detail", () => {
    it("gives the totals, the costs, the TAEG and the rate without insurance, in the order of the mockup", () => {
        expect(detail(mockup).costRows).toEqual([
            { label: "Total remboursé", value: `358${NNBSP}900${EURO}`, note: "crédit et assurance" },
            { label: "Total payé", value: `359${NNBSP}900${EURO}`, note: "crédit, assurance et frais" },
            { label: "Coût total", value: `133${NNBSP}748${EURO}`, note: "intérêts et assurance" },
            { label: "Coût total avec les frais", value: `136${NNBSP}748${EURO}`, note: "intérêts, assurance et frais" },
            { label: "TAEG estimé", value: `4,31${NBSP}%` },
            { label: "Taux effectif hors assurance", value: `4,00${NBSP}%`, note: "intérêts et frais" },
        ]);
    });

    it("has no total paid and no cost with fees without fees", () => {
        expect(detail({ principal: 176064 }).costRows.map((row) => row.label)).toEqual([
            "Total remboursé",
            "Coût total",
            "TAEG partiel",
            "Taux effectif hors assurance",
        ]);
    });

    it("shows “—” for both rates and explains it under them when the fees reach the capital", () => {
        const { costRows, costWarning, feeNote } = detail({ principal: 1000, applicationFee: 1000 });

        expect(costRows.find((row) => row.label.startsWith("TAEG"))?.value).toBe("—");
        expect(costRows.find((row) => row.label === "Taux effectif hors assurance")?.value).toBe("—");
        expect(costWarning).toBe(
            "Les frais atteignent ou dépassent le capital à emprunter : le TAEG et le taux effectif hors assurance ne sont pas calculables."
        );
        expect(feeNote).toBe("Sans les frais de dossier et de courtage.");
        expect(detail(mockup).costWarning).toBeNull();
    });
});

describe("what the user will repay", () => {
    it("says where the fees are", () => {
        expect(detail(mockup).feeNote).toBe("Sans les frais de dossier et de courtage. Les frais de garantie, payés avec le prêt, sont dans le capital.");
        expect(detail({ principal: 176064 }).feeNote).toBeNull();
    });

    // 2 600 € of income, 25 years at 3.8 %, insurance of 0.30 % of the initial capital: a capacity of 167 941,x €.
    const withInsurance = detail({ principal: 167941.4, insurance: { mode: "rate", annualRate: 0.3, basis: "initial" } }).repayment;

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

        expect(shares[0]).toBeCloseTo(167941.4 / 273000, 3);
        expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 12);
    });

    it("has two parts without insurance", () => {
        const { title, parts } = detail({ principal: 176064.06 }).repayment;

        expect(title).toBe(`Vous rembourserez 273${NNBSP}000${EURO}`);
        expect(parts.map(({ key, value }) => ({ key, value }))).toEqual([
            { key: "capital", value: `176${NNBSP}064${EURO}` },
            { key: "interest", value: `96${NNBSP}936${EURO}` },
        ]);
    });

    it("has no part for an insurance of 0 € or 0 %", () => {
        const { parts } = detail({ principal: 176064, insurance: { mode: "rate", annualRate: 0, basis: "initial" } }).repayment;

        expect(parts.map((part) => part.key)).toEqual(["capital", "interest"]);
    });

    it("keeps the interest at 0 € in the list, with a share of 0, at a rate of 0 %", () => {
        // 910 € a month over 300 months, without interest.
        const { title, parts } = detail({ principal: 273000, interestRate: 0 }).repayment;

        expect(title).toBe(`Vous rembourserez 273${NNBSP}000${EURO}`);
        expect(parts.map(({ key, value }) => ({ key, value }))).toEqual([
            { key: "capital", value: `273${NNBSP}000${EURO}` },
            { key: "interest", value: `0${NBSP}€` },
        ]);
        expect(parts[0].share).toBeCloseTo(1, 12);
        expect(parts[1].share).toBe(0);
    });
});

describe("the TAEG label and the guarantee type", () => {
    // The first case is the example of the issue #29: no guarantee, insurance of 30 € per month, 1 000 € of application fees.
    it.each<{ guaranteeType: GuaranteeType; guaranteeFee: number; label: string; note?: string }>([
        { guaranteeType: "none", guaranteeFee: 0, label: "TAEG estimé" },
        { guaranteeType: "caution", guaranteeFee: 0, label: "TAEG partiel", note: "frais de garantie non saisis" },
        { guaranteeType: "mortgage", guaranteeFee: 0, label: "TAEG partiel", note: "frais de garantie non saisis" },
        { guaranteeType: "caution", guaranteeFee: 2000, label: "TAEG estimé" },
        { guaranteeType: "mortgage", guaranteeFee: 2000, label: "TAEG estimé" },
    ])("says “$label” for the guarantee “$guaranteeType” with $guaranteeFee € of fees", ({ guaranteeType, guaranteeFee, label, note }) => {
        const loan = loanOf({ principal: 200000, guaranteeType, guaranteeFee, insurance: { mode: "flat", monthlyPremium: 30 }, applicationFee: 1000 });
        const yourLoan = buildYourLoan(loan, { objective: "amount" });

        const rateRow = yourLoan.rows.find((row) => row.label.startsWith("TAEG"));
        expect([rateRow?.label, rateRow?.note]).toEqual([label, note]);
    });
});

// The four examples of the block “Votre prêt”, with every line, its note and its order.
describe("the block “Votre prêt”", () => {
    it("gives the debt ratio, the total cost and the TAEG for a capacity from the income", () => {
        // 2 600 € of income, 300 € of loans, 22 years at 3.8 %, insurance of 0.30 % of the initial capital, 500 € of application fee and
        // a guarantee of 2 000 € paid with the loan: a budget of 610 €.
        const insurance: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };
        const loan = loanOf({
            principal: calculateMaxLoanPrincipal({ monthlyBudget: 610, interestRate: 3.8, totalMonths: 264, insurance }),
            principalName: "la capacité d’emprunt",
            durationYears: 22,
            insurance,
            applicationFee: 500,
            guaranteeType: "caution",
            guaranteeFee: 2000,
            isGuaranteeFinanced: true,
        });

        expect(buildYourLoan(loan, { objective: "capacity", income: { monthlyIncome: 2600, currentLoanInstallments: 300 } })).toEqual({
            rows: [
                { label: "Taux d’endettement", value: `35,0${NBSP}%`, note: `910,00${EURO} par mois sur un revenu de 2${NNBSP}600,00${EURO}` },
                { label: "Coût total", value: `59${NNBSP}176${EURO}`, note: "intérêts, assurance et frais" },
                { label: "TAEG estimé", value: `4,62${NBSP}%` },
            ],
            warning: null,
        });
    });

    it("cannot give the debt ratio of a capacity from the budget: the income is not entered", () => {
        // A budget of 1 000 €, 25 years at 3.8 %, without insurance or fees.
        const loan = loanOf({
            principal: calculateMaxLoanPrincipal({ monthlyBudget: 1000, interestRate: 3.8, totalMonths: 300, insurance: NO_INSURANCE }),
            principalName: "la capacité d’emprunt",
        });

        expect(buildYourLoan(loan, { objective: "capacity", income: null })).toEqual({
            rows: [
                { label: "Taux d’endettement", value: "non calculé", note: "il dépend de votre revenu, non saisi" },
                { label: "Coût total", value: `106${NNBSP}523${EURO}`, note: "intérêts et assurance" },
                { label: "TAEG partiel", value: `3,87${NBSP}%`, note: "assurance et frais de dossier et de courtage non saisis" },
            ],
            warning: null,
        });
    });

    it("starts with the entered capital for an amount, without the debt ratio that the card gives", () => {
        const loan = loanOf({ principal: 200000, insurance: { mode: "rate", annualRate: 0.3, basis: "initial" } });

        expect(buildYourLoan(loan, { objective: "amount" })).toEqual({
            rows: [
                { label: "Capital emprunté", value: `200${NNBSP}000${EURO}`, note: "votre saisie" },
                { label: "Coût total", value: `125${NNBSP}114${EURO}`, note: "intérêts et assurance" },
                { label: "TAEG partiel", value: `4,34${NBSP}%`, note: "frais de dossier et de courtage non saisis" },
            ],
            warning: null,
        });
    });

    it("gives the capital, the debt ratio, the total cost and the TAEG for a setting of the purchase", () => {
        // 176 000 € over 20 years at 3.69 %, 1 000 € of application fee, on an income of 3 600 €: 1 038,00 € a month.
        const loan = loanOf({ principal: 176000, principalName: "le capital emprunté", durationYears: 20, interestRate: 3.69, applicationFee: 1000 });
        const capitalNote = "216 000 € d’achat, moins 40 000 € d’apport";

        expect(buildYourLoan(loan, { objective: "purchase", income: { monthlyIncome: 3600, currentLoanInstallments: 0 }, capitalNote })).toEqual({
            rows: [
                { label: "Capital emprunté", value: `176${NNBSP}000${EURO}`, note: capitalNote },
                { label: "Taux d’endettement", value: `28,8${NBSP}%`, note: `1${NNBSP}038,00${EURO} par mois sur un revenu de 3${NNBSP}600,00${EURO}` },
                { label: "Coût total", value: `74${NNBSP}119${EURO}`, note: "intérêts, assurance et frais" },
                { label: "TAEG partiel", value: `3,82${NBSP}%`, note: "assurance non saisie" },
            ],
            warning: null,
        });
    });

    it("says under the lines why there is no TAEG when the fees reach the principal, with the name that the screen gives it", () => {
        const loan = loanOf({ principal: 1934, principalName: "la capacité d’emprunt", guaranteeFee: 2000, isGuaranteeFinanced: true });

        const { rows, warning } = buildYourLoan(loan, { objective: "capacity", income: null });

        expect(rows.at(-1)?.value).toBe("—");
        expect(warning).toBe("Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables.");
    });
});
