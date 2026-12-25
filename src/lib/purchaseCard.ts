import { getInterestRateWarning, simulateLoan, type GuaranteeType, type InputMode, type Insurance } from "./loan";
import type { Loan } from "./loanDetail";
import { floorToEuro, formatCardRate, formatCurrency, formatExactCurrency, formatWholeCurrency, formatYears, removeResidue } from "./number";
import {
    buildContributionSteps,
    calculateMaxContribution,
    calculatePurchaseCost,
    calculatePurchasePrice,
    calculatePurchaseSetting,
    interestShade,
    type PurchaseInputErrors,
    type PurchaseInputs,
} from "./purchase";
import { PURCHASE_DURATIONS, type PurchaseDuration } from "./purchaseRates";

// A column of the card: a fixed duration, or the free one.
export type PurchaseColumn = PurchaseDuration | "other";

export const PURCHASE_COLUMNS: PurchaseColumn[] = [...PURCHASE_DURATIONS, "other"];

export type PurchaseCardParams = {
    inputs: PurchaseInputs;
    errors: PurchaseInputErrors;
    // False with an error in a field of the form: then nothing is calculated.
    isFormValid: boolean;
    insurance: Insurance;
    applicationFee: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
};

export const buildPurchaseCard = (params: PurchaseCardParams) => {
    const { inputs, errors, isFormValid, insurance, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;
    const price = inputs.price ?? 0;
    const purchaseFees = inputs.purchaseFees ?? 0;
    const availableContribution = inputs.availableContribution ?? 0;
    const maxContribution = calculateMaxContribution(availableContribution, calculatePurchaseCost(price, purchaseFees));

    // Null is a cell that is not calculated: its column, its row or the form has a field in error or still empty.
    const buildCell = (contribution: number | undefined, column: PurchaseColumn) => {
        if (!isFormValid || contribution === undefined) return null;
        const durationYears = column === "other" ? inputs.otherDuration : column;
        const interestRate = column === "other" ? inputs.otherRate : inputs.rates[column];
        const columnError = column === "other" ? (errors.otherDuration ?? errors.otherRate) : errors[`rate${column}`];
        if (durationYears === undefined || interestRate === undefined || columnError !== undefined) return null;

        const setting = calculatePurchaseSetting({
            price,
            purchaseFees,
            availableContribution,
            contribution,
            durationYears,
            interestRate,
            monthlyIncome: inputs.monthlyIncome!,
            currentLoanInstallments: inputs.currentLoanInstallments ?? 0,
            insurance,
            applicationFee,
            guaranteeFee,
            isGuaranteeFinanced,
        });
        const { hasLoan, isOverLimit } = setting;
        return { contribution, durationYears, interestRate, setting, hasLoan, isOverLimit };
    };
    const buildRow = (contribution: number | undefined) => ({ contribution, cells: PURCHASE_COLUMNS.map((column) => buildCell(contribution, column)) });

    // With an error in the form, the card keeps a single row.
    const rows = isFormValid ? buildContributionSteps(maxContribution).map((step) => buildRow(step)) : [buildRow(undefined)];
    const otherRow = buildRow(errors.otherContribution === undefined ? inputs.otherContribution : undefined).cells;

    const maxInterest = Math.max(0, ...[...rows.flatMap((row) => row.cells), ...otherRow].map((cell) => cell?.setting.totalInterest ?? 0));
    // A cell over the limit is hatched, and a cell without a loan stays white: they have no shade.
    const addShade = (cell: ReturnType<typeof buildCell>) =>
        cell === null ? null : { ...cell, shade: cell.hasLoan && !cell.isOverLimit ? interestShade(cell.setting.totalInterest, maxInterest) : null };

    return {
        rows: rows.map((row) => ({ contribution: row.contribution, cells: row.cells.map(addShade) })),
        otherRow: otherRow.map(addShade),
        // The limit of the free contribution. An error in the form leaves it unknown.
        maxContribution: isFormValid ? maxContribution : undefined,
    };
};

export type PurchaseCard = ReturnType<typeof buildPurchaseCard>;
export type PurchaseCell = PurchaseCard["otherRow"][number];

// What a cell says besides its amounts. The rate of a fixed duration is in its column header, not the rate of the free one.
export const describeCellContext = (cell: NonNullable<PurchaseCell>, column: PurchaseColumn): { setting: string; limit: string } => {
    const { contribution, durationYears, interestRate, isOverLimit } = cell;
    const rate = column === "other" ? ` à ${formatCardRate(interestRate)}` : "";

    return {
        setting: `${formatExactCurrency(contribution)} d’apport, ${formatYears(durationYears)}${rate}`,
        limit: isOverLimit ? ", plus de 35\u00A0% d’endettement" : "",
    };
};

// A cell in one sentence, for the announcement of the selected one.
export const describePurchaseCell = (cell: NonNullable<PurchaseCell>, column: PurchaseColumn): string => {
    const { setting, limit } = describeCellContext(cell, column);
    if (!cell.hasLoan) return `${setting} : aucun emprunt nécessaire`;

    const { installment, totalInterest } = cell.setting;
    return `${setting} : ${formatCurrency(installment)} par mois, ${formatWholeCurrency(totalInterest)} d’intérêts${limit}`;
};

// The selected cell. The row is a contribution of the card, “first” for the first row, or “other” for the free one.
export type PurchaseSelection = { row: number | "first" | "other"; column: PurchaseColumn };

export const INITIAL_PURCHASE_SELECTION: PurchaseSelection = { row: "first", column: 20 };

// The selection goes to the first row when its row leaves the card. A card without rows, after an error in the form, changes nothing.
export const keepSelection = (selection: PurchaseSelection, card: PurchaseCard): PurchaseSelection => {
    const isGone = typeof selection.row === "number" && card.rows.every((row) => row.contribution !== undefined && row.contribution !== selection.row);
    return isGone ? { ...selection, row: "first" } : selection;
};

// The index of the selected row among the steps, or -1 for the free row.
export const findSelectedRow = (card: PurchaseCard, selection: PurchaseSelection): number => {
    if (selection.row === "other") return -1;
    return selection.row === "first" ? 0 : card.rows.findIndex((row) => row.contribution === selection.row);
};

// Null when the selected cell is not calculated.
export const findSelectedCell = (card: PurchaseCard, selection: PurchaseSelection): PurchaseCell => {
    const cells = selection.row === "other" ? card.otherRow : card.rows[findSelectedRow(card, selection)]?.cells;
    return cells?.[PURCHASE_COLUMNS.indexOf(selection.column)] ?? null;
};

// The fields of “Financer un achat” that a loan fills: the price, then the rate of its column.
type ComparisonFields = { price: number } & Partial<Record<`rate${PurchaseDuration}` | "otherDuration" | "otherRate", number>>;

// The way from a loan of the capacity or of the amount to the card: the fields of “Financer un achat” to fill and the cell to select.
// Null when the card cannot show this loan: then there is no button.
export const buildPurchaseComparison = (params: {
    objective: "capacity" | "amount";
    inputMode: InputMode;
    principal: number;
    interestRate: number;
    durationYears: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
    inputs: PurchaseInputs;
    errors: PurchaseInputErrors;
}) => {
    const { objective, inputMode, principal, interestRate, durationYears, guaranteeFee, isGuaranteeFinanced, inputs, errors } = params;
    // The card needs the income, and the two amounts that the price is made of.
    if (inputMode === "installment" || errors.availableContribution !== undefined || errors.purchaseFees !== undefined) return null;

    const price = calculatePurchasePrice({
        // The capacity goes as its screen shows it. The amount is the user's own input.
        principal: objective === "capacity" ? floorToEuro(principal) : principal,
        guaranteeFee,
        isGuaranteeFinanced,
        availableContribution: inputs.availableContribution ?? 0,
        purchaseFees: inputs.purchaseFees ?? 0,
    });
    if (price === null) return null;

    const column: PurchaseColumn = PURCHASE_DURATIONS.find((duration) => duration === durationYears) ?? "other";
    const values: ComparisonFields = { price };
    if (column === "other") {
        values.otherDuration = durationYears;
        values.otherRate = interestRate;
    } else {
        values[`rate${column}`] = interestRate;
    }

    return { values, selection: { row: "first" as const, column } };
};

// The loan of the selected setting, for the detail. Null without a loan to show: an error, or a setting without loan or not calculated.
export const buildPurchaseLoan = (
    params: PurchaseCardParams & { card: PurchaseCard; selection: PurchaseSelection; guaranteeType: GuaranteeType }
): Loan | null => {
    const { card, selection, insurance, applicationFee, guaranteeType, guaranteeFee, isGuaranteeFinanced } = params;
    const cell = findSelectedCell(card, selection);
    if (cell === null || !cell.hasLoan) return null;

    const { durationYears, interestRate, setting } = cell;
    const principal = removeResidue(setting.principal);
    const terms = { principal, interestRate, insurance, applicationFee, guaranteeFee, isGuaranteeFinanced };
    return {
        ...terms,
        principalName: "le capital emprunté",
        durationYears,
        guaranteeType,
        simulation: simulateLoan({ ...terms, totalMonths: durationYears * 12 }),
    };
};

// The title of the warning over the card: it names each duration with a very high rate, the free column included. Undefined without one.
export const describeHighRates = ({ rates, otherRate }: Pick<PurchaseInputs, "rates" | "otherRate">): string | undefined => {
    const columns = [
        ...PURCHASE_DURATIONS.map((duration) => ({ name: formatYears(duration), rate: rates[duration] })),
        { name: "l’autre durée", rate: otherRate },
    ];
    const names = columns.filter(({ rate }) => getInterestRateWarning(rate) !== undefined).map(({ name }) => `sur ${name}`);
    return names.length === 0 ? undefined : `Taux très élevé ${names.join(" et ")}`;
};
