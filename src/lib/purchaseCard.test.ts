import { describe, expect, it } from "vitest";

import { calculateMaxLoanPrincipal, type GuaranteeType, type Insurance } from "./loan";
import { buildLoanDetail } from "./loanDetail";
import { formatCurrency, formatDebtRatio } from "./number";
import { validatePurchaseInputs, type PurchaseInputs } from "./purchase";
import {
    buildPurchaseCard,
    buildPurchaseComparison,
    buildPurchaseLoan,
    describeHighRates,
    describePurchaseCell,
    findSelectedCell,
    INITIAL_PURCHASE_SELECTION,
    keepSelection,
    type PurchaseSelection,
} from "./purchaseCard";

const plain = (text: string) => text.replace(/[\u00A0\u202F]/g, " ");

// The purchase of the issue: 216 000 € with the fees, 60 000 € of contribution, the average rates of August 2026.
const INPUTS: PurchaseInputs = {
    price: 200000,
    purchaseFees: 16000,
    availableContribution: 60000,
    monthlyIncome: 3600,
    currentLoanInstallments: 0,
    rates: { 15: 3.14, 20: 3.27, 25: 3.35 },
    otherContribution: undefined,
    otherDuration: undefined,
    otherRate: undefined,
};

const buildCard = (changes: Partial<PurchaseInputs> = {}, loan: { isFormValid?: boolean; guaranteeFee?: number } = {}) => {
    const inputs = { ...INPUTS, ...changes };
    return buildPurchaseCard({
        inputs,
        errors: validatePurchaseInputs(inputs),
        isFormValid: loan.isFormValid ?? true,
        insurance: { mode: "flat", monthlyPremium: 0 },
        applicationFee: 0,
        guaranteeFee: loan.guaranteeFee ?? 0,
        isGuaranteeFinanced: loan.guaranteeFee !== undefined,
    });
};

// The columns of a row: 15, 20 and 25 years, then the free duration.
const [Y15, Y20, Y25, OTHER] = [0, 1, 2, 3];

const stepRow = (card: ReturnType<typeof buildCard>, contribution: number) => card.rows.find((row) => row.contribution === contribution)!;
const installment = (cell: ReturnType<typeof buildCard>["otherRow"][number]) => cell?.setting.installment.toFixed(2);
const interest = (cell: ReturnType<typeof buildCard>["otherRow"][number]) => Math.round(cell?.setting.totalInterest ?? Number.NaN);

describe("buildPurchaseCard", () => {
    it("has a row for each contribution step, with a cell for each duration", () => {
        const card = buildCard();

        expect(card.rows.map((row) => row.contribution)).toEqual([60000, 50000, 40000, 30000, 20000, 10000, 0]);
        expect(card.maxContribution).toBe(60000);
        const cell = stepRow(card, 40000).cells[Y20];
        expect(installment(cell)).toBe("1000.05");
        expect(interest(cell)).toBe(64012);
    });

    it("gives the free setting in the free row and column: 42 500 € over 22 years at 3,30 %", () => {
        const card = buildCard({ otherContribution: 42500, otherDuration: 22, otherRate: 3.3 });

        const cell = card.otherRow[OTHER];
        expect(installment(cell)).toBe("925.24");
        expect(interest(cell)).toBe(70763);
        expect(installment(stepRow(card, 40000).cells[OTHER])).toBe("938.57");
    });

    it("leaves the free column and the free row empty while their fields are empty", () => {
        const card = buildCard();

        expect(card.rows.map((row) => row.cells[OTHER])).toEqual(Array(7).fill(null));
        expect(card.otherRow).toEqual([null, null, null, null]);
    });

    it("needs the duration and its rate for the free column", () => {
        expect(buildCard({ otherDuration: 22 }).rows[0].cells[OTHER]).toBeNull();
        expect(buildCard({ otherRate: 3.3 }).rows[0].cells[OTHER]).toBeNull();
    });

    it("does not calculate the columns and the row in error, and calculates the others", () => {
        const card = buildCard({ rates: { 15: 3.14, 20: undefined, 25: -3.35 }, otherDuration: 30, otherRate: 3.3, otherContribution: 75000 });

        expect(card.rows[0].cells.map((cell) => cell !== null)).toEqual([true, false, false, false]);
        expect(card.otherRow).toEqual([null, null, null, null]);
    });

    it("has a single row without contribution, and calculates nothing, with an error in the form", () => {
        const card = buildCard({ price: undefined, otherContribution: 42500, otherDuration: 22, otherRate: 3.3 }, { isFormValid: false });

        expect(card.rows).toEqual([{ contribution: undefined, cells: [null, null, null, null] }]);
        expect(card.otherRow).toEqual([null, null, null, null]);
    });

    it("adds the guarantee paid with the loan to the principal: 1 011,42 € a month", () => {
        const card = buildCard({}, { guaranteeFee: 2000 });

        expect(installment(stepRow(card, 40000).cells[Y20])).toBe("1011.42");
    });

    it("shades each cell relative to the highest interest of the card: 64 012 € out of 103 215 € is the 4th shade", () => {
        const card = buildCard();

        expect(interest(stepRow(card, 0).cells[Y25])).toBe(103215);
        expect(stepRow(card, 0).cells[Y25]?.shade).toBe(4);
        expect(stepRow(card, 40000).cells[Y20]?.shade).toBe(3);
    });

    it("counts the free column and the free row in the highest interest", () => {
        // 216 000 € borrowed over 25 years at 10 % costs far more than the other cells. The income keeps it under 35 %.
        const card = buildCard({ monthlyIncome: 10000, otherContribution: 0, otherDuration: 25, otherRate: 10 });

        expect(card.otherRow[OTHER]?.shade).toBe(4);
        expect(stepRow(card, 0).cells[Y25]?.shade).toBe(1);
    });

    it("gives the lightest shade to every cell when the highest interest is 0 €", () => {
        const card = buildCard({ rates: { 15: 0, 20: 0, 25: 0 } });

        expect(card.rows.flatMap((row) => row.cells.slice(0, OTHER).map((cell) => cell?.shade))).toEqual(Array(21).fill(0));
    });

    it("gives no shade to a cell over the limit of 35 %: 1 297,04 € a month for an income of 3 600 €", () => {
        const card = buildCard({ availableContribution: 30000 });

        const cell = stepRow(card, 30000).cells[Y15];
        expect(installment(cell)).toBe("1297.04");
        expect(cell?.setting.debtRatio.toFixed(3)).toBe("0.360");
        expect([cell?.isOverLimit, cell?.shade]).toEqual([true, null]);
        expect([stepRow(card, 30000).cells[Y20]?.isOverLimit, stepRow(card, 30000).cells[Y20]?.shade]).not.toEqual([true, null]);
    });

    it("gives neither shade nor limit to a cell without a loan, even when the current loans alone exceed 35 %", () => {
        const card = buildCard({ availableContribution: 230000, currentLoanInstallments: 2000 });

        const cell = stepRow(card, 216000).cells[Y20];
        expect([cell?.hasLoan, cell?.isOverLimit, cell?.shade]).toEqual([false, false, null]);
    });
});

describe("describePurchaseCell", () => {
    const describeCell = (cell: ReturnType<typeof buildCard>["otherRow"][number], column: Parameters<typeof describePurchaseCell>[1]) =>
        plain(describePurchaseCell(cell!, column));

    it("says the contribution, the duration, the installment and the interest", () => {
        expect(describeCell(stepRow(buildCard(), 40000).cells[Y20], 20)).toBe("40 000 € d’apport, 20 ans : 1 000,05 € par mois, 64 012 € d’intérêts");
    });

    it("says the rate of the free column, which the card does not show in its header", () => {
        const card = buildCard({ otherContribution: 42500, otherDuration: 22, otherRate: 3.3 });

        expect(describeCell(card.otherRow[OTHER], "other")).toBe("42 500 € d’apport, 22 ans à 3,30 % : 925,24 € par mois, 70 763 € d’intérêts");
    });

    it("says that the cell is over the limit", () => {
        const card = buildCard({ availableContribution: 30000 });

        expect(describeCell(stepRow(card, 30000).cells[Y15], 15)).toMatch(/1 297,04 € par mois, .* d’intérêts, plus de 35 % d’endettement$/);
    });

    it("says that no loan is needed", () => {
        const card = buildCard({ availableContribution: 230000 });

        expect(describeCell(stepRow(card, 216000).cells[Y20], 20)).toBe("216 000 € d’apport, 20 ans : aucun emprunt nécessaire");
    });
});

describe("selection", () => {
    const selected = (card: ReturnType<typeof buildCard>, selection: Parameters<typeof findSelectedCell>[1]) => {
        const cell = findSelectedCell(card, selection);
        return cell === null ? null : [cell.contribution, cell.durationYears];
    };

    it("is the first row over 20 years at the start, and follows the first row", () => {
        expect(selected(buildCard(), INITIAL_PURCHASE_SELECTION)).toEqual([60000, 20]);
        expect(selected(buildCard({ availableContribution: 80000 }), INITIAL_PURCHASE_SELECTION)).toEqual([80000, 20]);
    });

    it("stays on its row while the row is in the card", () => {
        const selection = { row: 40000, column: 15 } as const;

        expect(keepSelection(selection, buildCard({ availableContribution: 80000 }))).toEqual(selection);
        expect(selected(buildCard(), selection)).toEqual([40000, 15]);
    });

    it("goes to the first row, in the same column, when its row disappears", () => {
        const card = buildCard({ availableContribution: 35000 });

        const selection = keepSelection({ row: 40000, column: 15 }, card);

        expect(selection).toEqual({ row: "first", column: 15 });
        expect(selected(card, selection)).toEqual([35000, 15]);
    });

    it("keeps the row while an error in the form hides the rows", () => {
        const selection = { row: 40000, column: 15 } as const;

        expect(keepSelection(selection, buildCard({ price: undefined }, { isFormValid: false }))).toEqual(selection);
    });

    it("reads the free row and the free column", () => {
        const card = buildCard({ otherContribution: 42500, otherDuration: 22, otherRate: 3.3 });

        expect(selected(card, { row: "other", column: "other" })).toEqual([42500, 22]);
        expect(selected(buildCard(), { row: "other", column: 20 })).toBeNull();
    });
});

// The way from a loan of the capacity or of the amount to the card. The examples of issue #36: 25 years at 3.8 %, 60 000 € and 16 000 € of fees.
const compare = (changes: Partial<Parameters<typeof buildPurchaseComparison>[0]> = {}, inputChanges: Partial<PurchaseInputs> = {}) => {
    const inputs = { ...INPUTS, ...inputChanges };
    return buildPurchaseComparison({
        objective: "amount",
        inputMode: "income",
        principal: 200000,
        interestRate: 3.8,
        durationYears: 25,
        guaranteeFee: 0,
        isGuaranteeFinanced: false,
        inputs,
        errors: validatePurchaseInputs(inputs),
        ...changes,
    });
};

// The selected cell of the card, once the fields are filled.
const comparedCell = (
    comparison: ReturnType<typeof compare>,
    loan: { monthlyIncome: number; currentLoanInstallments?: number; insurance?: Insurance; guaranteeFee?: number }
) => {
    const { price, rate15, rate20, rate25, otherDuration, otherRate } = comparison!.values;
    const inputs: PurchaseInputs = {
        ...INPUTS,
        price,
        monthlyIncome: loan.monthlyIncome,
        currentLoanInstallments: loan.currentLoanInstallments ?? 0,
        rates: { 15: rate15 ?? INPUTS.rates[15], 20: rate20 ?? INPUTS.rates[20], 25: rate25 ?? INPUTS.rates[25] },
        otherDuration,
        otherRate,
    };
    const card = buildPurchaseCard({
        inputs,
        errors: validatePurchaseInputs(inputs),
        isFormValid: true,
        insurance: loan.insurance ?? { mode: "flat", monthlyPremium: 0 },
        applicationFee: 0,
        guaranteeFee: loan.guaranteeFee ?? 0,
        isGuaranteeFinanced: loan.guaranteeFee !== undefined,
    });
    return findSelectedCell(card, comparison!.selection)!;
};

const amounts = (cell: ReturnType<typeof comparedCell>) => ({
    principal: cell!.setting.principal,
    installment: plain(formatCurrency(cell!.setting.installment)),
    debtRatio: plain(formatDebtRatio(cell!.setting.debtRatio, cell!.isOverLimit)),
    isOverLimit: cell!.isOverLimit,
    shortfall: cell!.setting.shortfall,
});

describe("buildPurchaseComparison", () => {
    it("fills the price and the rate of 25 years for 200 000 €: 244 000 €, 1 033,71 €, 39,8 %", () => {
        const comparison = compare();

        expect(comparison?.values).toEqual({ price: 244000, rate25: 3.8 });
        expect(comparison?.selection).toEqual({ row: "first", column: 25 });
        expect(amounts(comparedCell(comparison, { monthlyIncome: 2600 }))).toEqual({
            principal: 200000,
            installment: "1 033,71 €",
            debtRatio: "39,8 %",
            isOverLimit: true,
            shortfall: 0,
        });
    });

    it("floors the capacity to the lower euro, as the screen shows it: 220 064 € and 910,00 € under the limit", () => {
        // 910 € a month give 176 064,32 € of capacity.
        const principal = calculateMaxLoanPrincipal({
            monthlyBudget: 910,
            interestRate: 3.8,
            totalMonths: 300,
            insurance: { mode: "flat", monthlyPremium: 0 },
        });
        const comparison = compare({ objective: "capacity", principal });

        expect(comparison?.values.price).toBe(220064);
        expect(amounts(comparedCell(comparison, { monthlyIncome: 2600 }))).toEqual({
            principal: 176064,
            installment: "910,00 €",
            debtRatio: "35,0 %",
            isOverLimit: false,
            shortfall: 0,
        });
    });

    it("keeps the cents of the capital of an amount", () => {
        expect(compare({ principal: 176064.32 })?.values.price).toBe(220064.32);
    });

    it("removes the guarantee paid with the loan: 267 151 € and 1 163,71 € for the capacity of 225 151 €", () => {
        // 1 220 € a month, with an insurance of 0,3 % of the remaining capital.
        const insurance: Insurance = { mode: "rate", annualRate: 0.3, basis: "remaining" };
        const principal = calculateMaxLoanPrincipal({ monthlyBudget: 1220, interestRate: 3.8, totalMonths: 300, insurance });
        const comparison = compare({ objective: "capacity", principal, guaranteeFee: 2000, isGuaranteeFinanced: true });

        expect(comparison?.values).toEqual({ price: 267151, rate25: 3.8 });
        const loan = { monthlyIncome: 4200, currentLoanInstallments: 250, insurance, guaranteeFee: 2000 };
        expect(amounts(comparedCell(comparison, loan))).toEqual({
            principal: 225151,
            installment: "1 163,71 €",
            debtRatio: "35,0 %",
            isOverLimit: false,
            shortfall: 0,
        });
    });

    it.each([15, 20] as const)("fills the rate of the column of %s years", (durationYears) => {
        const comparison = compare({ durationYears });

        expect(comparison?.values).toEqual({ price: 244000, [`rate${durationYears}`]: 3.8 });
        expect(comparison?.selection).toEqual({ row: "first", column: durationYears });
    });

    it("fills the free column for another duration: 22 years", () => {
        const comparison = compare({ durationYears: 22 });

        expect(comparison?.values).toEqual({ price: 244000, otherDuration: 22, otherRate: 3.8 });
        expect(comparison?.selection).toEqual({ row: "first", column: "other" });
        expect(comparedCell(comparison, { monthlyIncome: 2600 })).toMatchObject({ durationYears: 22, interestRate: 3.8 });
    });

    it.each([
        { name: "a price of 0 €", changes: { principal: 16000 }, inputs: { availableContribution: 0 } },
        { name: "a financed guarantee that reaches the capital", changes: { principal: 2000, guaranteeFee: 2000, isGuaranteeFinanced: true }, inputs: {} },
        { name: "an available contribution in error", changes: {}, inputs: { availableContribution: -1 } },
        { name: "purchase fees in error", changes: {}, inputs: { purchaseFees: -1 } },
        // “Financer un achat” needs the income.
        { name: "a capacity from “mon budget”", changes: { objective: "capacity", inputMode: "installment" } as const, inputs: {} },
    ])("gives nothing with $name", ({ changes, inputs }) => {
        expect(compare(changes, inputs)).toBeNull();
    });
});

describe("buildPurchaseLoan", () => {
    type Options = {
        inputs?: Partial<PurchaseInputs>;
        selection?: PurchaseSelection;
        applicationFee?: number;
        guaranteeType?: GuaranteeType;
        guaranteeFee?: number;
        isGuaranteeFinanced?: boolean;
        isFormValid?: boolean;
    };

    // The board “detail-achat” of the mockup: 40 000 € of contribution over 20 years at 3,69 %, with 1 000 € of application fee.
    const loanOf = (options: Options = {}) => {
        const inputs: PurchaseInputs = { ...INPUTS, monthlyIncome: 2600, rates: { 15: 3.44, 20: 3.69, 25: 3.72 }, ...options.inputs };
        const guaranteeFee = options.guaranteeFee ?? 0;
        const params = {
            inputs,
            errors: validatePurchaseInputs(inputs),
            isFormValid: options.isFormValid ?? true,
            insurance: { mode: "flat", monthlyPremium: 0 } as const,
            applicationFee: options.applicationFee ?? 1000,
            guaranteeFee,
            isGuaranteeFinanced: options.isGuaranteeFinanced ?? false,
        };
        const selection = options.selection ?? { row: 40000, column: 20 };
        return buildPurchaseLoan({ ...params, guaranteeType: options.guaranteeType ?? "none", card: buildPurchaseCard(params), selection });
    };

    it("gives the loan of the selected setting, with the amounts of the mockup", () => {
        const loan = loanOf()!;

        expect(loan).toMatchObject({ principal: 176000, interestRate: 3.69, durationYears: 20, applicationFee: 1000 });
        expect(formatCurrency(loan.simulation.installment).replace(/[\u00A0\u202F]/g, " ")).toBe("1 038,00 €");
        const { sentence, costRows, rateRows } = buildLoanDetail(loan);
        expect(plain(sentence)).toBe("Vous rembourserez 249 119 €.");
        expect([...costRows, ...rateRows].map((row) => [row.label, plain(row.value)])).toEqual([
            ["Intérêts", "73 119 €"],
            ["Frais de dossier et de courtage", "1 000 €"],
            ["Coût total", "74 119 €"],
            ["TAEG partiel", "3,82 %"],
            ["Taux effectif hors assurance", "3,82 %"],
        ]);
    });

    it("borrows a capital without a floating-point residue, and the guarantee paid with the loan", () => {
        // 200 000,10 + 16 000,20 − 40 000 is 176 000,30000000002.
        expect(loanOf({ inputs: { price: 200000.1, purchaseFees: 16000.2 } })!.principal).toBe(176000.3);

        const financed = loanOf({ guaranteeType: "caution", guaranteeFee: 2000, isGuaranteeFinanced: true })!;
        expect(financed).toMatchObject({ principal: 178000, guaranteeType: "caution", guaranteeFee: 2000, isGuaranteeFinanced: true });
        expect(financed.simulation.netProjectAmount).toBe(176000);
    });

    it("names the capital as the screen does, when the fees reach it", () => {
        const loan = loanOf({ inputs: { price: 1000, purchaseFees: 0, availableContribution: 0 }, selection: { row: "first", column: 20 } })!;

        expect(buildLoanDetail(loan).warning).toBe(
            "Les frais atteignent ou dépassent le capital emprunté : le TAEG et le taux effectif hors assurance ne sont pas calculables."
        );
    });

    it.each<[string, Options]>([
        ["an error in a field of the form", { isFormValid: false }],
        ["a setting without loan", { inputs: { availableContribution: 230000 }, selection: { row: "first", column: 20 } }],
        ["a free setting that is not calculated", { selection: { row: "other", column: "other" } }],
    ])("gives nothing with %s", (_, options) => {
        expect(loanOf(options)).toBeNull();
    });
});

describe("the title of the warning about a very high rate", () => {
    const title = (rates: Partial<PurchaseInputs["rates"]>, otherRate?: number) => {
        const result = describeHighRates({ rates: { ...INPUTS.rates, ...rates }, otherRate });
        return result === undefined ? undefined : plain(result);
    };

    // 10 % is the limit of the form: only a rate above it is very high.
    it("is absent up to 10 %", () => {
        expect(title({ 25: 10 }, 10)).toBeUndefined();
    });

    it("names the duration with a rate above 10 %", () => {
        expect(title({ 25: 12 })).toBe("Taux très élevé sur 25 ans");
    });

    it("names each duration, and the free column last", () => {
        expect(title({ 20: 11, 25: 12 })).toBe("Taux très élevé sur 20 ans et sur 25 ans");
        expect(title({}, 12)).toBe("Taux très élevé sur l’autre durée");
        expect(title({ 15: 11 }, 12)).toBe("Taux très élevé sur 15 ans et sur l’autre durée");
    });

    it("ignores an empty rate, and a rate in error", () => {
        expect(title({ 15: undefined, 20: 101, 25: -3 })).toBeUndefined();
    });
});
