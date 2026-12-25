import { calculateDebtRatio } from "./debtRatio";
import { describeFees, describeMissingRates } from "./feeNote";
import { hasInsurance, type GuaranteeType, type Insurance, type simulateLoan } from "./loan";
import { formatCurrency, formatDebtRatio, formatExactCurrency, formatFlooredCurrency, formatWholeCurrency } from "./number";
import { buildRateRow, formatOptionalRate, type SummaryRow } from "./resultSummary";

// A loan of the simulator, as the detail shows it: whatever the objective that it comes from.
export type Loan = {
    principal: number;
    // The words of the screen for the principal.
    principalName: string;
    interestRate: number;
    durationYears: number;
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
    simulation: ReturnType<typeof simulateLoan>;
};

// A part of the repaid amount. The share comes from the amounts before rounding.
export type RepaymentPart = { key: "capital" | "interest" | "insurance"; label: string; value: string; share: number };

// The title and the parts of the chart “Vous rembourserez”. The capital is floored like the capacity. The other amounts are rounded.
const buildRepayment = ({ principal, insurance, simulation }: Loan) => {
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

// The lines of “Frais”. Empty without fees.
const buildFeeRows = ({ applicationFee, guaranteeFee, isGuaranteeFinanced, simulation }: Loan): SummaryRow[] => {
    return [
        ...(applicationFee > 0 ? [{ label: "Frais de dossier et de courtage", value: formatCurrency(applicationFee), note: "payés comptant" }] : []),
        ...(guaranteeFee > 0
            ? [{ label: "Frais de garantie", value: formatCurrency(guaranteeFee), note: isGuaranteeFinanced ? "payés avec le prêt" : "payés comptant" }]
            : []),
        ...(guaranteeFee > 0 && isGuaranteeFinanced
            ? [
                  {
                      label: "Montant net disponible",
                      value: formatFlooredCurrency(simulation.netProjectAmount),
                      note: "capital emprunté, moins les frais payés avec le prêt",
                  },
              ]
            : []),
    ];
};

const hasFees = ({ applicationFee, guaranteeFee }: Loan) => applicationFee + guaranteeFee > 0;

const totalCostRow = ({ simulation }: Loan): SummaryRow => ({
    label: "Coût total",
    value: formatWholeCurrency(simulation.totals.totalCost),
    note: "intérêts et assurance",
});

const totalCostWithFeesRow = ({ simulation }: Loan): SummaryRow => ({
    label: "Coût total avec les frais",
    value: formatWholeCurrency(simulation.totals.totalCostIncludingFees),
    note: "intérêts, assurance et frais",
});

const rateRow = (loan: Loan): SummaryRow => buildRateRow({ ...loan, annualEffectiveRate: loan.simulation.annualEffectiveRate });

type Income = { monthlyIncome: number; currentLoanInstallments: number };

// From the budget, the income is not entered: the ratio is not calculated.
const debtRatioRow = (loan: Loan, income: Income | null): SummaryRow => {
    if (income === null) return { label: "Taux d’endettement", value: "non calculé", note: "il dépend de votre revenu, non saisi" };
    const debt = calculateDebtRatio({ ...loan, ...income, totalMonths: loan.durationYears * 12 });
    return {
        label: "Taux d’endettement",
        value: formatDebtRatio(debt.debtRatio, debt.isOverLimit),
        note: `${formatCurrency(debt.totalMonthlyCredits)} par mois sur un revenu de ${formatCurrency(income.monthlyIncome)}`,
    };
};

// Which form the loan comes from. The block does not repeat a line that its panel has higher up: the capacity is in the card of the
// capacity, and the debt ratio in the card of the amount.
export type LoanOrigin =
    | { objective: "capacity"; income: Income | null }
    | { objective: "amount" }
    // The note says what the capital of the setting is made of.
    | { objective: "purchase"; income: Income; capitalNote: string };

const principalRow = ({ principal }: Loan, note: string): SummaryRow => ({ label: "Capital emprunté", value: formatExactCurrency(principal), note });

const principalRows = (loan: Loan, origin: LoanOrigin): SummaryRow[] => {
    if (origin.objective === "capacity") return [];
    return [principalRow(loan, origin.objective === "amount" ? "votre saisie" : origin.capitalNote)];
};

// “Votre prêt”, the last block of the result of the three forms, and why the TAEG is missing.
export const buildYourLoan = (loan: Loan, origin: LoanOrigin): { rows: SummaryRow[]; warning: string | null } => ({
    rows: [
        ...principalRows(loan, origin),
        ...(origin.objective === "amount" ? [] : [debtRatioRow(loan, origin.income)]),
        {
            label: "Coût total",
            value: formatWholeCurrency(loan.simulation.totals.totalCostIncludingFees),
            note: hasFees(loan) ? "intérêts, assurance et frais" : "intérêts et assurance",
        },
        rateRow(loan),
    ],
    warning: describeMissingRates(loan),
});

// The lines of “Coûts et taux”.
const buildCostRows = (loan: Loan): SummaryRow[] => {
    const { totals, annualEffectiveRateWithoutInsurance } = loan.simulation;

    return [
        { label: "Total remboursé", value: formatWholeCurrency(totals.totalRepaid), note: "crédit et assurance" },
        ...(hasFees(loan) ? [{ label: "Total payé", value: formatWholeCurrency(totals.totalPaidIncludingFees), note: "crédit, assurance et frais" }] : []),
        totalCostRow(loan),
        ...(hasFees(loan) ? [totalCostWithFeesRow(loan)] : []),
        rateRow(loan),
        { label: "Taux effectif hors assurance", value: formatOptionalRate(annualEffectiveRateWithoutInsurance), note: "intérêts et frais" },
    ];
};

// Everything that the view of the costs says in words and amounts.
export const buildLoanDetail = (loan: Loan) => ({
    repayment: buildRepayment(loan),
    feeNote: describeFees(loan),
    feeRows: buildFeeRows(loan),
    costRows: buildCostRows(loan),
    // Under the rates: why they are missing.
    costWarning: describeMissingRates(loan),
});
