import { calculateDebtRatio, calculateDebtRatioByDuration, debtGaugeScale } from "./debtRatio";
import { describeFieldsToCorrect } from "./errorFields";
import { describeFees } from "./feeNote";
import { DEBT_TO_INCOME_LIMIT, hasInsurance, type BudgetBlocker, type GuaranteeType, type Insurance, type simulateLoan } from "./loan";
import { formatCeiledCurrency, formatCurrency, formatDebtRatio, formatFlooredCurrency, formatRate, formatYears } from "./number";
import { buildCostRows, buildRateRow, buildRepayment, describeCostSummary, describeInsurance, type DebtPartKey, type SummaryRow } from "./resultSummary";

// A part of the gauge. The share is a fraction of the scale of the gauge, which is a fraction of the income.
export type GaugePart = { key: DebtPartKey; share: number };

// A duration of the comparison. The share and the share of the limit are fractions of the scale shared by all the durations.
export type DebtDurationRow = { label: string; value: string; share: number; limitShare: number; limitNote: string; chosen: boolean };

const PART_KEYS = ["currentLoans", "installment", "insurance"] as const;

const PART_LABELS: Record<DebtPartKey, string> = { currentLoans: "crédits en cours", installment: "mensualité de crédit", insurance: "assurance" };

const BLOCKER_MESSAGES: Record<BudgetBlocker, string> = {
    currentLoans: "Vos crédits en cours atteignent déjà 35\u00A0% de votre revenu. Il ne reste rien pour un nouveau prêt.",
    insurance: "Votre assurance prend déjà tout ce qui reste sous la limite de 35\u00A0%. Il ne reste rien pour la mensualité de crédit.",
};

// The sentence over the links to the fields in error.
export const debtRatioErrorIntro = (fieldCount: number): string => `${describeFieldsToCorrect(fieldCount)} pour voir votre taux d’endettement :`;

// Everything that the panel says in words and amounts for a given capital, from the inputs and the simulation of that capital.
export const buildDebtSummary = (params: {
    monthlyIncome: number;
    currentLoanInstallments: number;
    durationYears: number;
    interestRate: number;
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
    principal: number;
    simulation: ReturnType<typeof simulateLoan>;
}) => {
    const { monthlyIncome, currentLoanInstallments, durationYears, interestRate, insurance } = params;
    const { applicationFee, guaranteeType, guaranteeFee, isGuaranteeFinanced, principal, simulation } = params;

    const debt = calculateDebtRatio({ principal, interestRate, totalMonths: durationYears * 12, insurance, monthlyIncome, currentLoanInstallments });
    const { isOverLimit } = debt;
    const limit = formatRate(DEBT_TO_INCOME_LIMIT * 100);
    const debtRatio = formatDebtRatio(debt.debtRatio, isOverLimit);
    const verdict = `${isOverLimit ? "Au-dessus de la" : "Sous la"} limite de ${limit}`;

    // The gauge shows the parts that cost something, on a scale that goes from 0 to a fraction of the income.
    const scale = debtGaugeScale(debt.debtRatio);
    const amounts: Record<DebtPartKey, number> = {
        currentLoans: debt.currentLoanInstallments,
        installment: debt.installment,
        insurance: debt.monthlyInsurance,
    };
    const partKeys = PART_KEYS.filter((key) => amounts[key] > 0);
    const parts: GaugePart[] = partKeys.map((key) => ({ key, share: amounts[key] / monthlyIncome / scale }));
    // The text names the three parts, even a part at 0,00 €.
    const partsText = PART_KEYS.map((key) => `${PART_LABELS[key]} ${formatCurrency(amounts[key])}`).join(", ");

    const originRows: SummaryRow[] = [
        ...(debt.currentLoanInstallments > 0
            ? [{ label: "Crédits en cours", value: formatCurrency(debt.currentLoanInstallments), note: "votre saisie", swatch: "currentLoans" as const }]
            : []),
        {
            label: "Mensualité de crédit",
            value: formatCurrency(debt.installment),
            note: `${durationYears * 12} mensualités, au taux de ${formatRate(interestRate)}`,
            swatch: "installment",
        },
        {
            label: "Assurance",
            value: formatCurrency(debt.monthlyInsurance),
            note: describeInsurance(insurance),
            ...(debt.monthlyInsurance > 0 ? { swatch: "insurance" as const } : {}),
        },
        {
            label: "Total des crédits par mois",
            value: formatCurrency(debt.totalMonthlyCredits),
            note: `${debtRatio} de votre revenu de ${formatCurrency(monthlyIncome)}`,
            emphasized: true,
        },
        { label: "Limite d’endettement", value: formatCurrency(debt.debtLimitAmount), note: `${limit} du revenu` },
        isOverLimit
            ? { label: "Dépassement", value: formatCurrency(debt.excess), note: "par mois" }
            : { label: "Marge", value: formatCurrency(debt.margin), note: "par mois, avant la limite" },
    ];

    // All the durations share one scale, so that the bars compare with each other. The limit is at the same place in each bar.
    const byDuration = calculateDebtRatioByDuration({ principal, interestRate, insurance, monthlyIncome, currentLoanInstallments, durationYears });
    const durationScale = debtGaugeScale(Math.max(...byDuration.map((row) => row.debtRatio)));
    const durations: DebtDurationRow[] = byDuration.map((row) => ({
        label: formatYears(row.years),
        value: formatDebtRatio(row.debtRatio, row.isOverLimit),
        share: row.debtRatio / durationScale,
        limitShare: DEBT_TO_INCOME_LIMIT / durationScale,
        limitNote: row.isOverLimit ? "au-dessus de la limite" : "sous la limite",
        chosen: row.years === durationYears,
    }));

    return {
        debtRatio,
        isOverLimit,
        verdict,
        note: `${hasInsurance(insurance) ? "Assurance comprise" : "Sans assurance"}, sur ${formatYears(durationYears)}`,
        // The message for screen readers: the same texts as the card.
        status: `Taux d’endettement : ${debtRatio}. ${verdict}.`,
        gauge: {
            parts,
            limitShare: DEBT_TO_INCOME_LIMIT / scale,
            limitLabel: `Limite : ${limit}`,
            scaleLabel: `${formatRate(Math.round(scale * 100))} du revenu`,
            text: `Taux d’endettement de ${debtRatio}. Par mois : ${partsText}. Limite : ${limit}.`,
        },
        // The way back under the limit. Only above it.
        remedy: isOverLimit
            ? {
                  rows: [
                      { label: "Emprunter au plus", value: formatFlooredCurrency(debt.maxLoanPrincipal), note: "même durée, même taux d’intérêt" },
                      { label: "Ou gagner au moins", value: formatCeiledCurrency(debt.requiredIncome), note: "par mois, net avant impôt" },
                  ] satisfies SummaryRow[],
                  blocker: debt.budgetBlocker === null ? null : BLOCKER_MESSAGES[debt.budgetBlocker],
              }
            : null,
        originRows,
        durations,
        repayment: buildRepayment({ principal, insurance, simulation }),
        costRows: buildCostRows(
            { applicationFee, guaranteeFee, isGuaranteeFinanced, simulation },
            buildRateRow({ insurance, applicationFee, guaranteeType, guaranteeFee, annualEffectiveRate: simulation.annualEffectiveRate })
        ),
        costSummary: describeCostSummary({ hasFees: applicationFee + guaranteeFee > 0, simulation }),
        feeNote: describeFees({ applicationFee, guaranteeFee, isGuaranteeFinanced, principal }, "le capital à emprunter"),
    };
};

export type DebtSummary = ReturnType<typeof buildDebtSummary>;
