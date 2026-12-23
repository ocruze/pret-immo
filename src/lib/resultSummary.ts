import { describeMissingRates } from "./feeNote";
import { DEBT_TO_INCOME_LIMIT, getAnnualEffectiveRateLabel, hasInsurance, type GuaranteeType, type InputMode, type Insurance, type simulateLoan } from "./loan";
import { formatCurrency, formatEffectiveRate, formatFlooredCurrency, formatRate, formatWholeCurrency, formatYears } from "./number";

// The parts of the debt ratio, as the gauge and the lines of its list show them.
export type DebtPartKey = "currentLoans" | "installment" | "insurance";

// A line of a list of the panel: a label, a value, and a short text under the label.
// The swatch gives the color of a part of the gauge. An emphasized line is a total.
export type SummaryRow = { label: string; value: string; note?: string; swatch?: DebtPartKey; emphasized?: boolean };

const NO_VALUE = "—";

export const formatOptionalRate = (rate: number | null): string => (rate === null ? NO_VALUE : formatEffectiveRate(rate));

export const describeInsurance = (insurance: Insurance): string => {
    if (!hasInsurance(insurance)) return "non saisie";
    if (insurance.mode === "flat") return "prime fixe, votre saisie";
    if (insurance.basis === "initial") return `${formatRate(insurance.annualRate)} par an du capital initial`;
    return `${formatRate(insurance.annualRate)} par an du capital restant dû. Prime du premier mois, elle baisse ensuite.`;
};

// The label of the rate says what is missing after a colon: “TAEG partiel : assurance et frais non saisis”.
const splitRateLabel = (label: string): { label: string; note?: string } => {
    const [name, ...rest] = label.split(" : ");
    return rest.length === 0 ? { label: name } : { label: name, note: rest.join(" : ") };
};

// The line of the effective rate. Its label says what is missing: “TAEG partiel : assurance et frais non saisis”.
export const buildRateRow = (params: {
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    annualEffectiveRate: number | null;
}): SummaryRow => {
    const { insurance, applicationFee, guaranteeType, guaranteeFee, annualEffectiveRate } = params;
    // Without a guarantee, no guarantee fee can be missing: it counts as entered.
    const hasGuaranteeFee = guaranteeType === "none" || guaranteeFee > 0;
    const rateLabel = splitRateLabel(
        getAnnualEffectiveRateLabel({ hasInsurance: hasInsurance(insurance), hasApplicationFee: applicationFee > 0, hasGuaranteeFee })
    );
    return { ...rateLabel, value: formatOptionalRate(annualEffectiveRate) };
};

// “Ce que ce prêt coûte”, the same on both screens of the answer: the total cost, then the TAEG, and why the TAEG is missing.
export const buildLoanCost = (params: {
    principal: number;
    // The words of the screen for the principal.
    principalName: string;
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    simulation: ReturnType<typeof simulateLoan>;
}): { rows: SummaryRow[]; warning: string | null } => {
    const { principal, principalName, insurance, applicationFee, guaranteeType, guaranteeFee, simulation } = params;
    const { totals, annualEffectiveRate } = simulation;
    const totalRow =
        applicationFee + guaranteeFee > 0
            ? { label: "Coût total avec les frais", value: formatWholeCurrency(totals.totalCostIncludingFees), note: "intérêts, assurance et frais" }
            : { label: "Coût total", value: formatWholeCurrency(totals.totalCost), note: "intérêts et assurance" };

    return {
        rows: [totalRow, buildRateRow({ insurance, applicationFee, guaranteeType, guaranteeFee, annualEffectiveRate })],
        warning: describeMissingRates({ applicationFee, guaranteeFee, principal }, principalName),
    };
};

// Everything that the panel says in words and amounts, from the inputs and the simulation of the capacity.
export const buildResultSummary = (params: {
    inputMode: InputMode;
    monthlyIncome: number;
    currentLoanInstallments: number;
    monthlyBudget: number;
    durationYears: number;
    interestRate: number;
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    principal: number;
    simulation: ReturnType<typeof simulateLoan>;
}) => {
    const { inputMode, monthlyIncome, currentLoanInstallments, monthlyBudget, durationYears, interestRate, insurance } = params;
    const { applicationFee, guaranteeType, guaranteeFee, principal, simulation } = params;
    const { installment, insurancePerMonth } = simulation;
    const incomeShare = formatRate(DEBT_TO_INCOME_LIMIT * 100);

    const budgetRows: SummaryRow[] =
        inputMode === "income"
            ? [
                  { label: "Revenu mensuel", value: formatCurrency(monthlyIncome) },
                  ...(currentLoanInstallments > 0 ? [{ label: "Crédits en cours", value: formatCurrency(currentLoanInstallments) }] : []),
                  {
                      label: "Budget mensuel",
                      value: formatCurrency(monthlyBudget),
                      note: currentLoanInstallments > 0 ? `${incomeShare} du revenu, moins les crédits en cours` : `${incomeShare} du revenu`,
                  },
              ]
            : [{ label: "Budget mensuel", value: formatCurrency(monthlyBudget), note: "votre saisie" }];

    const originRows: SummaryRow[] = [
        ...budgetRows,
        { label: "Assurance", value: formatCurrency(insurancePerMonth[0] ?? 0), note: describeInsurance(insurance) },
        {
            label: "Mensualité de crédit",
            value: formatCurrency(installment),
            note: `${durationYears * 12} mensualités, au taux de ${formatRate(interestRate)}`,
        },
    ];

    return {
        capacity: formatFlooredCurrency(principal),
        capacityNote: `${hasInsurance(insurance) ? "Assurance comprise" : "Sans assurance"}, sur ${formatYears(durationYears)}`,
        originRows,
        loanCost: buildLoanCost({
            principal,
            principalName: "la capacité d’emprunt",
            insurance,
            applicationFee,
            guaranteeType,
            guaranteeFee,
            simulation,
        }),
    };
};

export type ResultSummary = ReturnType<typeof buildResultSummary>;
