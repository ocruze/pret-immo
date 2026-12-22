import { describeFees } from "./feeNote";
import {
    calculateCapacityByDuration,
    DEBT_TO_INCOME_LIMIT,
    getAnnualEffectiveRateLabel,
    hasInsurance,
    type GuaranteeType,
    type InputMode,
    type Insurance,
    type simulateLoan,
} from "./loan";
import { formatCurrency, formatEffectiveRate, formatFlooredCurrency, formatRate, formatWholeCurrency, formatYears } from "./number";

// The parts of the debt ratio, as the gauge and the lines of its list show them.
export type DebtPartKey = "currentLoans" | "installment" | "insurance";

// A line of a list of the panel: a label, a value, and a short text under the label.
// The swatch gives the color of a part of the gauge. An emphasized line is a total.
export type SummaryRow = { label: string; value: string; note?: string; swatch?: DebtPartKey; emphasized?: boolean };

// A part of the repaid amount. The share comes from the amounts before rounding.
export type RepaymentPart = { key: "capital" | "interest" | "insurance"; label: string; value: string; share: number };

// A duration of the comparison. The share is the capacity over the largest capacity.
export type DurationRow = { label: string; value: string; share: number; chosen: boolean };

const NO_VALUE = "—";

const formatOptionalRate = (rate: number | null): string => (rate === null ? NO_VALUE : formatEffectiveRate(rate));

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

// The lines of “Frais et coûts”, from the simulation of the loan. The rate row, if any, comes before the rate without insurance.
export const buildCostRows = (
    params: { applicationFee: number; guaranteeFee: number; isGuaranteeFinanced: boolean; simulation: ReturnType<typeof simulateLoan> },
    rateRow?: SummaryRow
): SummaryRow[] => {
    const { applicationFee, guaranteeFee, isGuaranteeFinanced, simulation } = params;
    const { totals, netProjectAmount, annualEffectiveRateWithoutInsurance } = simulation;
    const hasFees = applicationFee + guaranteeFee > 0;

    return [
        ...(applicationFee > 0 ? [{ label: "Frais de dossier et de courtage", value: formatCurrency(applicationFee), note: "payés comptant" }] : []),
        ...(guaranteeFee > 0
            ? [{ label: "Frais de garantie", value: formatCurrency(guaranteeFee), note: isGuaranteeFinanced ? "payés avec le prêt" : "payés comptant" }]
            : []),
        ...(guaranteeFee > 0 && isGuaranteeFinanced
            ? [
                  {
                      label: "Montant net disponible",
                      value: formatFlooredCurrency(netProjectAmount),
                      note: "capital emprunté, moins les frais payés avec le prêt",
                  },
              ]
            : []),
        { label: "Total remboursé", value: formatWholeCurrency(totals.totalRepaid), note: "crédit et assurance" },
        ...(hasFees ? [{ label: "Total payé", value: formatWholeCurrency(totals.totalPaidIncludingFees), note: "crédit, assurance et frais" }] : []),
        { label: "Coût total", value: formatWholeCurrency(totals.totalCost), note: "intérêts et assurance" },
        ...(hasFees
            ? [{ label: "Coût total avec les frais", value: formatWholeCurrency(totals.totalCostIncludingFees), note: "intérêts, assurance et frais" }]
            : []),
        ...(rateRow === undefined ? [] : [rateRow]),
        { label: "Taux effectif hors assurance", value: formatOptionalRate(annualEffectiveRateWithoutInsurance), note: "intérêts et frais" },
    ];
};

// The title and the parts of the chart “Vous rembourserez”. The capital is floored like the capacity. The other amounts are rounded.
export const buildRepayment = (params: { principal: number; insurance: Insurance; simulation: ReturnType<typeof simulateLoan> }) => {
    const { principal, insurance, simulation } = params;
    const { totals } = simulation;
    const repaidAmount = totals.totalRepaid;

    const parts: RepaymentPart[] = [
        { key: "capital", label: "Capital", value: formatFlooredCurrency(principal), share: principal / repaidAmount },
        { key: "interest", label: "Intérêts", value: formatWholeCurrency(totals.totalInterest), share: totals.totalInterest / repaidAmount },
        ...(hasInsurance(insurance)
            ? [
                  {
                      key: "insurance" as const,
                      label: "Assurance",
                      value: formatWholeCurrency(totals.totalInsurance),
                      share: totals.totalInsurance / repaidAmount,
                  },
              ]
            : []),
    ];
    return { title: `Vous rembourserez ${formatWholeCurrency(repaidAmount)}`, parts };
};

// The sentence of the title of “Frais et coûts”.
export const describeCostSummary = (params: { hasFees: boolean; simulation: ReturnType<typeof simulateLoan> }): string => {
    const { totals } = params.simulation;
    return params.hasFees
        ? `coût total avec les frais : ${formatWholeCurrency(totals.totalCostIncludingFees)}`
        : `coût total : ${formatWholeCurrency(totals.totalCost)}`;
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
    isGuaranteeFinanced: boolean;
    principal: number;
    simulation: ReturnType<typeof simulateLoan>;
}) => {
    const { inputMode, monthlyIncome, currentLoanInstallments, monthlyBudget, durationYears, interestRate, insurance } = params;
    const { applicationFee, guaranteeType, guaranteeFee, isGuaranteeFinanced, principal, simulation } = params;
    const { installment, insurancePerMonth, annualEffectiveRate } = simulation;
    const hasFees = applicationFee + guaranteeFee > 0;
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
        buildRateRow({ insurance, applicationFee, guaranteeType, guaranteeFee, annualEffectiveRate }),
    ];

    const capacities = calculateCapacityByDuration({ monthlyBudget, interestRate, insurance, durationYears });
    const largestCapacity = Math.max(...capacities.map((capacity) => capacity.principal));
    const durations: DurationRow[] = capacities.map(({ years, principal: capacity }) => ({
        label: formatYears(years),
        value: formatFlooredCurrency(capacity),
        share: capacity / largestCapacity,
        chosen: years === durationYears,
    }));

    return {
        capacity: formatFlooredCurrency(principal),
        repayment: buildRepayment({ principal, insurance, simulation }),
        durations,
        capacityNote: `${hasInsurance(insurance) ? "Assurance comprise" : "Sans assurance"}, sur ${formatYears(durationYears)}`,
        originRows,
        costRows: buildCostRows({ applicationFee, guaranteeFee, isGuaranteeFinanced, simulation }),
        costSummary: describeCostSummary({ hasFees, simulation }),
        feeNote: describeFees({ applicationFee, guaranteeFee, isGuaranteeFinanced, principal }, "la capacité d’emprunt"),
    };
};

export type ResultSummary = ReturnType<typeof buildResultSummary>;
