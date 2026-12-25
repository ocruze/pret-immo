import { DEBT_TO_INCOME_LIMIT, type GuaranteeType } from "./loan";
import { buildYourLoan } from "./loanDetail";
import { formatCardRate, formatCurrency, formatExactCurrency, formatRate, formatYears } from "./number";
import { calculatePurchaseCost, type PurchaseInputErrors, type PurchaseInputs } from "./purchase";
import { buildPurchaseLoan, findSelectedCell, type PurchaseCard, type PurchaseCardParams, type PurchaseSelection } from "./purchaseCard";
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

// Everything that the panel says about the selected setting, under the card. Null with an error in a field of the form.
export const buildPurchaseSummary = (params: PurchaseCardParams & { card: PurchaseCard; selection: PurchaseSelection; guaranteeType: GuaranteeType }) => {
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

    const savings: SummaryRow = {
        label: "Épargne conservée",
        value: formatExactCurrency(setting.keptSavings),
        note: `${formatExactCurrency(availableContribution)} disponibles, moins ${frenchList.format(deducted)}`,
    };
    // Null without a loan.
    const purchaseLoan = buildPurchaseLoan(params);
    const capitalNote = `${formatExactCurrency(purchaseCost)} d’achat, moins ${usedContribution}${financedFee > 0 ? `, plus ${formatExactCurrency(financedFee)} de frais de garantie` : ""}`;
    const income = { monthlyIncome, currentLoanInstallments: inputs.currentLoanInstallments ?? 0 };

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
        savings,
        yourLoan: purchaseLoan === null ? null : buildYourLoan(purchaseLoan, { objective: "purchase", income, capitalNote }),
        shortfall:
            setting.shortfall > 0
                ? {
                      title: `Il vous manque ${shortfall}`,
                      message: `${frenchList.format(["L’apport utilisé", ...upfrontFees.map((fee) => fee.name)])} dépassent votre apport disponible de ${shortfall}.`,
                  }
                : null,
    };
};
