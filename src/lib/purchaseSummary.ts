import { DEBT_TO_INCOME_LIMIT } from "./loan";
import { formatCardRate, formatCurrency, formatDebtRatio, formatExactCurrency, formatRate, formatWholeCurrency, formatYears, removeResidue } from "./number";
import { calculatePurchaseCost, type PurchaseInputErrors, type PurchaseInputs } from "./purchase";
import { findSelectedCell, type PurchaseCard, type PurchaseCardParams, type PurchaseSelection } from "./purchaseCard";
import type { SummaryRow } from "./resultSummary";

const frenchList = new Intl.ListFormat("fr-FR", { type: "conjunction" });

// The sentence that replaces the summary of a cell that is not calculated: its row first, then its column.
const describeMissingSetting = (selection: PurchaseSelection, inputs: PurchaseInputs, errors: PurchaseInputErrors): string => {
    const { row, column } = selection;
    if (row === "other" && errors.otherContribution !== undefined) return "L’autre apport est à corriger : ce réglage n’est pas calculé.";
    if (row === "other" && inputs.otherContribution === undefined) return "Saisissez un autre apport, ou choisissez une case de la carte.";
    if (column !== "other") return `Le taux sur ${column} ans est à corriger : le détail de ce réglage n’est pas calculé.`;
    if (errors.otherDuration !== undefined || errors.otherRate !== undefined) return "L’autre durée est à corriger : ce réglage n’est pas calculé.";
    return "Saisissez une durée et son taux dans la colonne « Autre durée », ou choisissez une autre case.";
};

export type PurchaseSummary = NonNullable<ReturnType<typeof buildPurchaseSummary>>;
// The fields of “Un montant précis” that the setting of a purchase fills.
export type SettingLoan = NonNullable<Extract<PurchaseSummary, { kind: "setting" }>["link"]>["values"];

// Everything that the panel says about the selected setting, under the card. Null with an error in a field of the form.
export const buildPurchaseSummary = (params: PurchaseCardParams & { card: PurchaseCard; selection: PurchaseSelection }) => {
    const { card, selection, inputs, errors, isFormValid, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;
    if (!isFormValid) return null;
    const cell = findSelectedCell(card, selection);
    if (cell === null) return { kind: "unavailable" as const, message: describeMissingSetting(selection, inputs, errors) };

    const { contribution, durationYears, interestRate, setting, hasLoan, isOverLimit } = cell;
    const monthlyIncome = inputs.monthlyIncome!;
    const availableContribution = inputs.availableContribution ?? 0;
    const purchaseCost = calculatePurchaseCost(inputs.price ?? 0, inputs.purchaseFees ?? 0);
    const usedContribution = `${formatExactCurrency(contribution)} d’apport`;
    const financedFee = isGuaranteeFinanced ? guaranteeFee : 0;
    // The fees that the savings pay, with their amount. A financed guarantee is in the loan.
    // Without a loan, there is no application fee and no guarantee.
    const upfrontFees = [
        { name: "les frais de dossier et de courtage", amount: applicationFee, of: "de frais de dossier et de courtage" },
        { name: "les frais de garantie", amount: guaranteeFee - financedFee, of: "de frais de garantie" },
    ].filter((fee) => hasLoan && fee.amount > 0);
    const deducted = [usedContribution, ...upfrontFees.map((fee) => `${formatExactCurrency(fee.amount)} ${fee.of}`)];
    const shortfall = formatExactCurrency(setting.shortfall);

    const loanRows: SummaryRow[] = [
        {
            label: "Taux d’endettement",
            value: formatDebtRatio(setting.debtRatio, isOverLimit),
            note: `${formatCurrency(setting.debtRatio * monthlyIncome)} par mois sur un revenu de ${formatCurrency(monthlyIncome)}`,
        },
        {
            label: "Capital emprunté",
            value: formatExactCurrency(setting.principal),
            note: `${formatExactCurrency(purchaseCost)} d’achat, moins ${usedContribution}${financedFee > 0 ? `, plus ${formatExactCurrency(financedFee)} de frais de garantie` : ""}`,
        },
        { label: "Intérêts sur toute la durée", value: formatWholeCurrency(setting.totalInterest), note: `${durationYears * 12} mensualités` },
    ];
    const savingsRow: SummaryRow = {
        label: "Épargne conservée",
        value: formatExactCurrency(setting.keptSavings),
        note: `${formatExactCurrency(availableContribution)} disponibles, moins ${frenchList.format(deducted)}`,
    };

    return {
        kind: "setting" as const,
        context: hasLoan ? `${usedContribution}, sur ${formatYears(durationYears)} au taux de ${formatCardRate(interestRate)}` : usedContribution,
        // Null without a loan.
        loan: hasLoan
            ? {
                  installment: formatCurrency(setting.installment),
                  verdict: `${isOverLimit ? "Au-dessus de la" : "Sous la"} limite de ${formatRate(DEBT_TO_INCOME_LIMIT * 100)}`,
                  isOverLimit,
              }
            : null,
        rows: hasLoan ? [...loanRows, savingsRow] : [savingsRow],
        shortfall:
            setting.shortfall > 0
                ? {
                      title: `Il vous manque ${shortfall}`,
                      message: `${frenchList.format(["L’apport utilisé", ...upfrontFees.map((fee) => fee.name)])} dépassent votre apport disponible de ${shortfall}.`,
                  }
                : null,
        // What the button writes in “Un montant précis”: its fields show the values without a floating-point residue.
        link: hasLoan
            ? {
                  help: `Ouvre « Un montant précis » avec ${formatExactCurrency(setting.principal)}, sur ${formatYears(durationYears)} à ${formatCardRate(interestRate)} : coûts, TAEG et tableau d’amortissement.`,
                  values: { principal: removeResidue(setting.principal), durationYears, interestRate },
              }
            : null,
    };
};
