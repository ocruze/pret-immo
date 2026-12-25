import { describe, expect, it } from "vitest";

import { simulateEarlyRepayment, type InstallmentIncreaseInput, type OneOffPaymentInput } from "./earlyRepayment";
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

// The texts hold no-break spaces: the tests read them as normal spaces.
const asRead = (text: string) => text.replace(/\s/g, " ");
type Detail = ReturnType<typeof buildLoanDetail>;
// A line: its label, its note or “”, then one amount, or “Sans” and “Avec”.
const lines = (rows: Detail["costRows"]) =>
    rows.map(({ label, note = "", value, simulatedValue }) => [label, note, value, ...(simulatedValue === undefined ? [] : [simulatedValue])].map(asRead));

describe("the costs of the detail, without simulation", () => {
    it("gives the sentence, one bar, what is repaid, what the loan costs and the rates, as in the mockup", () => {
        const costs = detail(mockup);

        expect(asRead(costs.sentence)).toBe("Vous rembourserez 358 900 €.");
        expect(costs.bars.map(({ label, total, width }) => ({ label, total: asRead(total), width }))).toEqual([
            { label: undefined, total: "358 900 €", width: 1 },
        ]);
        expect(lines(costs.repaymentRows)).toEqual([
            ["Capital", "", "225 151 €"],
            ["Intérêts", "", "123 962 €"],
            ["Assurance", "", "9 786 €"],
            ["Total remboursé", "", "358 900 €"],
        ]);
        expect(lines(costs.costRows)).toEqual([
            ["Intérêts et assurance", "", "133 748 €"],
            ["Frais de dossier et de courtage", "payés comptant", "1 000 €"],
            ["Frais de garantie", "payés avec le prêt : il vous reste 223 151 € pour votre projet", "2 000 €"],
            ["Coût total", "intérêts, assurance et frais", "136 748 €"],
        ]);
        expect(costs.rateRows.map(({ label, note = "", value }) => [label, note, asRead(value)])).toEqual([
            ["TAEG estimé", "", "4,31 %"],
            ["Taux effectif hors assurance", "intérêts et frais", "4,00 %"],
        ]);
        expect(costs.warning).toBeNull();
    });

    it("gives each part its swatch, and the totals a heavier line", () => {
        const { repaymentRows, costRows } = detail(mockup);

        expect(repaymentRows.map((row) => [row.swatch, row.emphasized])).toEqual([
            ["capital", undefined],
            ["interest", undefined],
            ["insurance", undefined],
            [undefined, true],
        ]);
        expect(costRows.filter((row) => row.emphasized).map((row) => row.label)).toEqual(["Coût total"]);
    });

    // 2 600 € of income, 25 years at 3.8 %, insurance of 0.30 % of the initial capital: a capacity of 167 941,x €.
    it("gives shares of the bar that come from the amounts, not rounded, and that add up to 1", () => {
        const [bar] = detail({ principal: 167941.4, insurance: { mode: "rate", annualRate: 0.3, basis: "initial" } }).bars;

        expect(bar.parts.map((part) => part.key)).toEqual(["capital", "interest", "insurance"]);
        expect(bar.parts[0].share).toBeCloseTo(167941.4 / 273000, 3);
        expect(bar.parts.reduce((sum, part) => sum + part.share, 0)).toBeCloseTo(1, 12);
    });
});

describe("the costs of the detail: without fees or insurance", () => {
    it("has no line of fee, names the interest alone, and floors the capital", () => {
        const costs = detail({ principal: 176064.06 });

        expect(lines(costs.repaymentRows)).toEqual([
            ["Capital", "", "176 064 €"],
            ["Intérêts", "", "96 936 €"],
            ["Total remboursé", "", "273 000 €"],
        ]);
        expect(lines(costs.costRows)).toEqual([
            ["Intérêts", "", "96 936 €"],
            ["Coût total", "intérêts", "96 936 €"],
        ]);
        expect(costs.bars[0].parts.map((part) => part.key)).toEqual(["capital", "interest"]);
    });

    it("has no line for an insurance of 0 € or 0 %, or a guarantee of 0 € paid with the loan", () => {
        const costs = detail({ principal: 176064, insurance: { mode: "rate", annualRate: 0, basis: "initial" }, isGuaranteeFinanced: true });

        expect(costs.repaymentRows.map((row) => row.label)).toEqual(["Capital", "Intérêts", "Total remboursé"]);
        expect(costs.costRows.map((row) => row.label)).toEqual(["Intérêts", "Coût total"]);
    });

    it("keeps the interest at 0 € at a rate of 0 %, without a part of the bar", () => {
        // 910 € a month over 300 months, without interest.
        const costs = detail({ principal: 273000, interestRate: 0 });

        expect(lines(costs.repaymentRows)).toEqual([
            ["Capital", "", "273 000 €"],
            ["Intérêts", "", "0 €"],
            ["Total remboursé", "", "273 000 €"],
        ]);
        expect(costs.bars[0].parts).toEqual([{ key: "capital", share: 1 }]);
    });
});

describe("the costs of the detail: the guarantee fee", () => {
    it("is paid with the loan, with what is left for the project, even without application fee", () => {
        expect(lines(detail({ principal: 176064, guaranteeFee: 2000, isGuaranteeFinanced: true }).costRows)[1]).toEqual([
            "Frais de garantie",
            "payés avec le prêt : il vous reste 174 064 € pour votre projet",
            "2 000 €",
        ]);
    });

    it("is paid in cash", () => {
        const { costRows } = detail({ principal: 176064, guaranteeFee: 2000 });

        expect(lines(costRows)[1]).toEqual(["Frais de garantie", "payés comptant", "2 000 €"]);
        expect(lines(costRows).at(-1)).toEqual(["Coût total", "intérêts et frais", "98 936 €"]);
    });
});

describe("the costs of the detail: missing rates", () => {
    it("shows “—” for both rates and explains it when the fees reach the capital", () => {
        const { rateRows, warning } = detail({ principal: 1000, applicationFee: 1000 });

        expect(rateRows.map((row) => row.value)).toEqual(["—", "—"]);
        expect(warning).toBe("Les frais atteignent ou dépassent le capital à emprunter : le TAEG et le taux effectif hors assurance ne sont pas calculables.");
    });
});

type Entry = { installmentIncrease?: InstallmentIncreaseInput; oneOffPayments?: OneOffPaymentInput[] };

// The same calls as the page: the early repayment of the capital, not rounded.
const compared = (scenario: Scenario, { installmentIncrease, oneOffPayments = [] }: Entry) => {
    const loan = loanOf(scenario);
    const { principal, interestRate, durationYears, insurance } = loan;
    const simulation = simulateEarlyRepayment({
        principal,
        interestRate,
        totalMonths: durationYears * 12,
        insurance,
        installmentIncrease,
        oneOffPayments,
    });
    return buildLoanDetail(loan, simulation);
};

const shorten = (amount: number, installmentNumber: number): OneOffPaymentInput => ({
    amount,
    installmentNumber,
    effect: "shorten",
    earlyRepaymentFee: undefined,
});
const reduce = (amount: number, installmentNumber: number): OneOffPaymentInput => ({ ...shorten(amount, installmentNumber), effect: "reduceInstallment" });
const increase = { amount: 100, installmentNumber: 13 };
// The board “deux” of the mockup: an increase and two payments, the fee of the second one at 0 €.
const two: Entry = { installmentIncrease: increase, oneOffPayments: [shorten(20000, 60), { ...reduce(15000, 120), earlyRepaymentFee: 0 }] };

describe("the costs of the detail, with a simulation", () => {
    // The four simulations of the issue: the total repaid and the total cost, without and with.
    it.each<[string, Entry, string, string]>([
        ["an increase of 100 € from the n° 13", { installmentIncrease: increase }, "342 038 €", "119 887 €"],
        ["20 000 € with the n° 60, to finish earlier", { oneOffPayments: [shorten(20000, 60)] }, "336 811 €", "115 040 €"],
        ["20 000 € with the n° 60, to pay less each month", { oneOffPayments: [reduce(20000, 60)] }, "349 639 €", "127 867 €"],
        ["the increase and two payments", two, "320 997 €", "99 225 €"],
    ])("gives the total repaid and the total cost with %s", (_, entry, totalRepaid, totalCost) => {
        const costs = compared(mockup, entry);

        expect(lines(costs.repaymentRows).at(-1)).toEqual(["Total remboursé", "", "358 900 €", totalRepaid]);
        expect(lines(costs.costRows).at(-1)).toEqual(["Coût total", "intérêts, assurance et frais", "136 748 €", totalCost]);
        expect(asRead(costs.sentence)).toBe(`Vous rembourserez ${totalRepaid} au lieu de 358 900 €.`);
    });

    it("gives every line of the board “deux”", () => {
        const costs = compared(mockup, two);

        expect(lines(costs.repaymentRows)).toEqual([
            ["Capital", "", "225 151 €", "225 151 €"],
            ["Intérêts", "", "123 962 €", "88 832 €"],
            ["Assurance", "", "9 786 €", "7 013 €"],
            ["Total remboursé", "", "358 900 €", "320 997 €"],
        ]);
        expect(lines(costs.costRows)).toEqual([
            ["Intérêts et assurance", "", "133 748 €", "95 845 €"],
            ["Frais de dossier et de courtage", "payés comptant", "1 000 €", "1 000 €"],
            ["Frais de garantie", "payés avec le prêt : il vous reste 223 151 € pour votre projet", "2 000 €", "2 000 €"],
            ["Indemnités de remboursement anticipé", "total de vos versements en une fois", "0 €", "380 €"],
            ["Coût total", "intérêts, assurance et frais", "136 748 €", "99 225 €"],
        ]);
        expect(costs.rateRows.map(({ label, note = "", value }) => [label, note, asRead(value)])).toEqual([
            ["TAEG estimé", "pour le prêt d’origine, sans la simulation", "4,31 %"],
            ["Taux effectif hors assurance", "intérêts et frais", "4,00 %"],
        ]);
    });

    it("draws two bars at one scale, each with the shares of its own amounts", () => {
        const { bars } = compared(mockup, two);

        expect(bars.map(({ label, total }) => [label, asRead(total)])).toEqual([
            ["Sans remboursement anticipé", "358 900 €"],
            ["Avec votre simulation", "320 997 €"],
        ]);
        expect(bars[0].width).toBe(1);
        expect(bars[1].width).toBeCloseTo(320997 / 358900, 4);
        expect(bars[1].parts.map((part) => part.key)).toEqual(["capital", "interest", "insurance"]);
        expect(bars[1].parts[0].share).toBeCloseTo(225151.84 / 320997, 4);
        expect(bars[1].parts.reduce((sum, part) => sum + part.share, 0)).toBeCloseTo(1, 12);
    });

    it("has no line of fees of the early repayment for an increase alone", () => {
        const { costRows } = compared(mockup, { installmentIncrease: increase });

        expect(costRows.map((row) => row.label)).not.toContain("Indemnités de remboursement anticipé");
    });

    it("has no line of fees either when the only payment is after the end of the loan", () => {
        const { costRows } = compared(mockup, { installmentIncrease: increase, oneOffPayments: [shorten(20000, 299)] });

        expect(costRows.map((row) => row.label)).not.toContain("Indemnités de remboursement anticipé");
    });

    it("says that the total cost has fees when the only ones are those of the early repayment", () => {
        const withPayment = compared({ principal: 200000 }, { oneOffPayments: [shorten(20000, 60)] });
        const withIncrease = compared({ principal: 200000 }, { installmentIncrease: increase });

        expect(withPayment.costRows.at(-1)?.note).toBe("intérêts et frais");
        expect(withIncrease.costRows.at(-1)?.note).toBe("intérêts");
    });

    it("says after the missing elements of a partial TAEG that it is the one of the loan without the simulation", () => {
        const { rateRows } = compared({ principal: 176000, durationYears: 20, interestRate: 3.69, applicationFee: 1000 }, { installmentIncrease: increase });

        expect([rateRows[0].label, asRead(rateRows[0].note ?? "")]).toEqual([
            "TAEG partiel",
            "assurance non saisie ; pour le prêt d’origine, sans la simulation",
        ]);
    });
});

// The board “achat”: 176 000 € over 20 years at 3.69 %, 1 000 € of application fee, without insurance.
describe("the costs of the detail of a purchase", () => {
    it("gives every line of the board “achat”", () => {
        const costs = detail({ principal: 176000, principalName: "le capital emprunté", durationYears: 20, interestRate: 3.69, applicationFee: 1000 });

        expect(asRead(costs.sentence)).toBe("Vous rembourserez 249 119 €.");
        expect(lines(costs.repaymentRows)).toEqual([
            ["Capital", "", "176 000 €"],
            ["Intérêts", "", "73 119 €"],
            ["Total remboursé", "", "249 119 €"],
        ]);
        expect(lines(costs.costRows)).toEqual([
            ["Intérêts", "", "73 119 €"],
            ["Frais de dossier et de courtage", "payés comptant", "1 000 €"],
            ["Coût total", "intérêts et frais", "74 119 €"],
        ]);
        expect(costs.rateRows.map(({ label, note = "", value }) => [label, note, asRead(value)])).toEqual([
            ["TAEG partiel", "assurance non saisie", "3,82 %"],
            ["Taux effectif hors assurance", "intérêts et frais", "3,82 %"],
        ]);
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
                { label: "Coût total", value: `106${NNBSP}523${EURO}`, note: "intérêts" },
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
                { label: "Coût total", value: `74${NNBSP}119${EURO}`, note: "intérêts et frais" },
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

// The note names only what the loan has: the insurance when one is entered, and the fees, those of the early repayment included.
describe("the note of the total cost", () => {
    const insurance: Insurance = { mode: "flat", monthlyPremium: 30 };

    it.each<[string, string, Omit<Scenario, "principal">]>([
        ["without insurance or fees", "intérêts", {}],
        ["with an insurance, without fees", "intérêts et assurance", { insurance }],
        ["with fees, without insurance", "intérêts et frais", { applicationFee: 1000 }],
        ["with an insurance and fees", "intérêts, assurance et frais", { insurance, guaranteeFee: 2000 }],
    ])("says, %s, “%s” in the detail and in “Votre prêt”", (_, note, scenario) => {
        const loan = loanOf({ principal: 200000, ...scenario });

        expect(buildLoanDetail(loan).costRows.at(-1)?.note).toBe(note);
        expect(buildYourLoan(loan, { objective: "amount" }).rows.find((row) => row.label === "Coût total")?.note).toBe(note);
    });

    it.each<[string, string, Omit<Scenario, "principal">]>([
        ["without insurance", "intérêts et frais", {}],
        ["with an insurance", "intérêts, assurance et frais", { insurance }],
    ])("counts the fees of the early repayment as fees, %s: “%s”", (_, note, scenario) => {
        const costs = compared({ principal: 200000, ...scenario }, { oneOffPayments: [shorten(20000, 60)] });

        expect(costs.costRows.at(-1)?.note).toBe(note);
    });
});
