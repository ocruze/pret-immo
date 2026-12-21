import { describe, expect, it } from "vitest";

import { buildDebtSummary, debtRatioErrorIntro } from "./debtSummary";
import { simulateLoan, type GuaranteeType, type Insurance } from "./loan";

// The texts hold no-break spaces. The tests read them as plain text.
const plain = (text: string | null | undefined) => text?.replace(/[\u00A0\u202F]/g, " ");

type Scenario = {
    principal?: number;
    monthlyIncome?: number;
    currentLoanInstallments?: number;
    durationYears?: number;
    interestRate?: number;
    insurance?: Insurance;
    applicationFee?: number;
    guaranteeType?: GuaranteeType;
    guaranteeFee?: number;
    isGuaranteeFinanced?: boolean;
};

// The same calls as the page: the simulation of the entered capital, then the summary.
const summarize = (scenario: Scenario = {}) => {
    const {
        principal = 200000,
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
    const simulation = simulateLoan({
        principal,
        interestRate,
        totalMonths: durationYears * 12,
        insurance,
        applicationFee,
        guaranteeFee,
        isGuaranteeFinanced,
    });
    return buildDebtSummary({
        monthlyIncome,
        currentLoanInstallments,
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

const insuranceOnInitialCapital: Insurance = { mode: "rate", annualRate: 0.3, basis: "initial" };

describe("200 000 €, over the limit (board “dessus”)", () => {
    const summary = summarize();

    it("shows the rate, the verdict and the note of the card", () => {
        expect(plain(summary.debtRatio)).toBe("39,8 %");
        expect(summary.isOverLimit).toBe(true);
        expect(plain(summary.verdict)).toBe("Au-dessus de la limite de 35 %");
        expect(summary.note).toBe("Sans assurance, sur 25 ans");
    });

    it("draws one part of the gauge, up to 79,52 % of the scale of 50 %, and the limit at 70 %", () => {
        expect(summary.gauge.parts.map((part) => part.key)).toEqual(["installment"]);
        expect(summary.gauge.parts[0].share).toBeCloseTo(0.397582 / 0.5, 5);
        expect(summary.gauge.limitShare).toBeCloseTo(0.7, 10);
        expect(plain(summary.gauge.limitLabel)).toBe("Limite : 35 %");
        expect(plain(summary.gauge.scaleLabel)).toBe("50 % du revenu");
    });

    it("gives the gauge a text with the three parts, even a part at 0,00 €, and the limit", () => {
        expect(plain(summary.gauge.text)).toBe(
            "Taux d’endettement de 39,8 %. Par mois : crédits en cours 0,00 €, mensualité de crédit 1 033,71 €, assurance 0,00 €. Limite : 35 %."
        );
    });

    it("tells how to go back under the limit: borrow less, or earn more", () => {
        expect(summary.remedy?.rows.map((row) => [row.label, plain(row.value), row.note])).toEqual([
            ["Emprunter au plus", "176 064 €", "même durée, même taux d’intérêt"],
            ["Ou gagner au moins", "2 954 €", "par mois, net avant impôt"],
        ]);
        expect(summary.remedy?.blocker).toBeNull();
    });

    it("explains the rate line by line, with the excess last", () => {
        expect(summary.originRows.map((row) => [row.label, plain(row.value), plain(row.note)])).toEqual([
            ["Mensualité de crédit", "1 033,71 €", "300 mensualités, au taux de 3,8 %"],
            ["Assurance", "0,00 €", "non saisie"],
            ["Total des crédits par mois", "1 033,71 €", "39,8 % de votre revenu de 2 600,00 €"],
            ["Limite d’endettement", "910,00 €", "35 % du revenu"],
            ["Dépassement", "123,71 €", "par mois"],
        ]);
    });

    it("marks the total line, and gives a swatch to the parts of the gauge only", () => {
        expect(summary.originRows.map((row) => row.swatch)).toEqual(["installment", undefined, undefined, undefined, undefined]);
        expect(summary.originRows.map((row) => row.emphasized === true)).toEqual([false, false, true, false, false]);
    });

    it("compares 15, 20 and 25 years on one scale of 60 %, with the limit at the same place", () => {
        expect(summary.durations.map((row) => [row.label, plain(row.value), row.limitNote, row.chosen])).toEqual([
            ["15 ans", "56,1 %", "au-dessus de la limite", false],
            ["20 ans", "45,8 %", "au-dessus de la limite", false],
            ["25 ans", "39,8 %", "au-dessus de la limite", true],
        ]);
        expect(summary.durations[0].share).toBeCloseTo(0.561 / 0.6, 2);
        expect(summary.durations[2].share).toBeCloseTo(0.3976 / 0.6, 3);
        expect(new Set(summary.durations.map((row) => row.limitShare))).toEqual(new Set([0.35 / 0.6]));
    });

    it("keeps the repayment chart and the title of the amounts", () => {
        expect(plain(summary.repayment.title)).toBe("Vous rembourserez 310 114 €");
        expect(summary.repayment.parts.map((part) => [part.label, plain(part.value)])).toEqual([
            ["Capital", "200 000 €"],
            ["Intérêts", "110 114 €"],
        ]);
        expect(plain(summary.costSummary)).toBe("coût total : 110 114 €");
    });

    it("puts the TAEG in the costs, before the rate without insurance", () => {
        expect(summary.costRows.map((row) => row.label)).toEqual(["Total remboursé", "Coût total", "TAEG partiel", "Taux effectif hors assurance"]);
        expect(summary.costRows[2].note).toBe("assurance et frais de dossier non saisis");
    });

    it("reads the result for screen readers", () => {
        expect(plain(summary.status)).toBe("Taux d’endettement : 39,8 %. Au-dessus de la limite de 35 %.");
    });
});

describe("150 000 €, under the limit (board “dessous”)", () => {
    const summary = summarize({ principal: 150000 });

    it("shows 29,8 % under the limit, without the way back", () => {
        expect(plain(summary.debtRatio)).toBe("29,8 %");
        expect(summary.isOverLimit).toBe(false);
        expect(plain(summary.verdict)).toBe("Sous la limite de 35 %");
        expect(summary.remedy).toBeNull();
    });

    it("ends the list with the margin of 134,72 €", () => {
        const last = summary.originRows.at(-1);
        expect([last?.label, plain(last?.value), plain(last?.note)]).toEqual(["Marge", "134,72 €", "par mois, avant la limite"]);
    });

    it("says “sous la limite” for the durations at 29,8 %, and the scale stays at 50 %", () => {
        expect(plain(summary.gauge.scaleLabel)).toBe("50 % du revenu");
        expect(summary.durations.map((row) => [row.label, plain(row.value), row.limitNote])).toEqual([
            ["15 ans", "42,1 %", "au-dessus de la limite"],
            ["20 ans", "34,4 %", "sous la limite"],
            ["25 ans", "29,8 %", "sous la limite"],
        ]);
    });
});

describe("200 000 €, insurance of 0,30 %, current loans of 200 € (board “complet”)", () => {
    const summary = summarize({ insurance: insuranceOnInitialCapital, currentLoanInstallments: 200 });

    it("shows 49,4 %, with the insurance in the note of the card", () => {
        expect(plain(summary.debtRatio)).toBe("49,4 %");
        expect(summary.note).toBe("Assurance comprise, sur 25 ans");
    });

    it("draws the three parts in order: current loans, credit, insurance", () => {
        expect(summary.gauge.parts.map((part) => part.key)).toEqual(["currentLoans", "installment", "insurance"]);
        // 200 / 2 600 of a scale of 50 %: 15,38 %.
        expect(summary.gauge.parts[0].share).toBeCloseTo(200 / 2600 / 0.5, 5);
        expect(plain(summary.gauge.text)).toBe(
            "Taux d’endettement de 49,4 %. Par mois : crédits en cours 200,00 €, mensualité de crédit 1 033,71 €, assurance 50,00 €. Limite : 35 %."
        );
    });

    it("lists the current loans first, and a swatch for each part", () => {
        expect(summary.originRows.map((row) => [row.label, plain(row.value), row.swatch])).toEqual([
            ["Crédits en cours", "200,00 €", "currentLoans"],
            ["Mensualité de crédit", "1 033,71 €", "installment"],
            ["Assurance", "50,00 €", "insurance"],
            ["Total des crédits par mois", "1 283,71 €", undefined],
            ["Limite d’endettement", "910,00 €", undefined],
            ["Dépassement", "373,71 €", undefined],
        ]);
        expect(summary.originRows[0].note).toBe("votre saisie");
        expect(plain(summary.originRows[2].note)).toBe("0,3 % par an du capital initial");
    });

    it("shows the way back with the amounts of the issue", () => {
        expect(summary.remedy?.rows.map((row) => plain(row.value))).toEqual(["131 030 €", "3 668 €"]);
    });

    it("shows the TAEG in the costs with its partial label", () => {
        const taeg = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect([taeg?.label, plain(taeg?.value), taeg?.note]).toEqual(["TAEG partiel", "4,34 %", "frais de dossier non saisis"]);
        expect(plain(summary.costSummary)).toBe("coût total : 125 114 €");
    });

    it("compares the durations with the insurance and the loans", () => {
        expect(summary.durations.map((row) => plain(row.value))).toEqual(["65,7 %", "55,4 %", "49,4 %"]);
    });
});

describe("200 000 €, current loans of 910 € (board “credits”)", () => {
    const summary = summarize({ currentLoanInstallments: 910 });

    it("shows 74,8 %, a capacity of 0 € and the income that would be needed", () => {
        expect(plain(summary.debtRatio)).toBe("74,8 %");
        expect(summary.remedy?.rows.map((row) => plain(row.value))).toEqual(["0 €", "5 554 €"]);
    });

    it("says that the current loans take the whole limit", () => {
        expect(plain(summary.remedy?.blocker)).toBe("Vos crédits en cours atteignent déjà 35 % de votre revenu. Il ne reste rien pour un nouveau prêt.");
    });

    it("extends the scale of the gauge to 80 %, with the limit at 43,75 %", () => {
        expect(plain(summary.gauge.scaleLabel)).toBe("80 % du revenu");
        expect(summary.gauge.limitShare).toBeCloseTo(0.35 / 0.8, 10);
        expect(summary.gauge.parts.map((part) => part.share)[0]).toBeCloseTo(0.35 / 0.8, 10);
    });

    it("shows 91,1 %, 80,8 % and 74,8 % on the scale of 100 %", () => {
        expect(summary.durations.map((row) => plain(row.value))).toEqual(["91,1 %", "80,8 %", "74,8 %"]);
        expect(summary.durations[0].share).toBeCloseTo(0.911 / 1, 2);
    });
});

describe("a flat insurance that takes the whole room under the limit", () => {
    it("says that the insurance takes what is left under the limit", () => {
        const summary = summarize({ insurance: { mode: "flat", monthlyPremium: 910 } });

        expect(plain(summary.remedy?.blocker)).toBe(
            "Votre assurance prend déjà tout ce qui reste sous la limite de 35 %. Il ne reste rien pour la mensualité de crédit."
        );
    });
});

describe("the texts keep the limit and its sign together", () => {
    it("writes a no-break space before the % of the hard-coded sentences", () => {
        const loans = summarize({ currentLoanInstallments: 910 });
        const insurance = summarize({ insurance: { mode: "flat", monthlyPremium: 910 } });

        expect(loans.remedy?.blocker).toContain("35\u00A0%");
        expect(insurance.remedy?.blocker).toContain("35\u00A0%");
    });
});

describe("the limit", () => {
    it("shows “Sous la limite” and a margin of 0,00 € at 176 065 € (a total of 910,0035 €)", () => {
        const summary = summarize({ principal: 176065 });

        expect(summary.isOverLimit).toBe(false);
        expect(plain(summary.debtRatio)).toBe("35,0 %");
        const last = summary.originRows.at(-1);
        expect([last?.label, plain(last?.value)]).toEqual(["Marge", "0,00 €"]);
    });

    it("shows at least 35,1 % above the limit: 176 100 € gives 35,007 %", () => {
        const summary = summarize({ principal: 176100 });

        expect(summary.isOverLimit).toBe(true);
        expect(plain(summary.debtRatio)).toBe("35,1 %");
    });

    it("shows a required income of 4 000 € at a rate of 0 %, for 300 000 € and current loans of 400 €", () => {
        const summary = summarize({ principal: 300000, interestRate: 0, currentLoanInstallments: 400 });

        expect(plain(summary.remedy?.rows[1].value)).toBe("4 000 €");
    });
});

describe("a financed guarantee", () => {
    it("names the capital to borrow, not the capacity, when the fees reach the capital", () => {
        const summary = summarize({ principal: 3000, guaranteeFee: 3000, isGuaranteeFinanced: true });

        expect(summary.feeNote).toBe(
            "Les frais atteignent ou dépassent le capital à emprunter : le TAEG et le taux effectif hors assurance ne sont pas calculables."
        );
    });

    it("shows the net available amount in the costs", () => {
        const summary = summarize({ guaranteeFee: 2000, isGuaranteeFinanced: true });

        const net = summary.costRows.find((row) => row.label === "Montant net disponible");
        expect(plain(net?.value)).toBe("198 000 €");
    });
});

describe("debtRatioErrorIntro", () => {
    it("says “ce champ” for one field and “ces champs” for several", () => {
        expect(debtRatioErrorIntro(1)).toBe("Corrigez ce champ pour voir votre taux d’endettement :");
        expect(debtRatioErrorIntro(2)).toBe("Corrigez ces champs pour voir votre taux d’endettement :");
    });
});

describe("the TAEG label and the guarantee type (amount objective)", () => {
    it("says “TAEG estimé” without a guarantee when insurance and application fees are entered", () => {
        const summary = summarize({
            guaranteeType: "none",
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });

    it("says “frais de garantie non saisis” for a caution without guarantee fees", () => {
        const summary = summarize({
            guaranteeType: "caution",
            guaranteeFee: 0,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG partiel");
        expect(plain(rateRow?.note)).toBe("frais de garantie non saisis");
    });

    it("says “frais de garantie non saisis” for a mortgage without guarantee fees", () => {
        const summary = summarize({
            guaranteeType: "mortgage",
            guaranteeFee: 0,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG partiel");
        expect(plain(rateRow?.note)).toBe("frais de garantie non saisis");
    });

    it("says “TAEG estimé” for a caution with guarantee fees entered", () => {
        const summary = summarize({
            guaranteeType: "caution",
            guaranteeFee: 2000,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });

    it("says “TAEG estimé” for a mortgage with guarantee fees entered", () => {
        const summary = summarize({
            guaranteeType: "mortgage",
            guaranteeFee: 2000,
            insurance: { mode: "flat", monthlyPremium: 30 },
            applicationFee: 1000,
        });

        const rateRow = summary.costRows.find((row) => row.label.startsWith("TAEG"));
        expect(rateRow?.label).toBe("TAEG estimé");
        expect(rateRow?.note).toBeUndefined();
    });
});
