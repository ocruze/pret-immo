import { calculateDebtRatio } from "./debtRatio";
import type { simulateEarlyRepayment } from "./earlyRepayment";
import { describeFeeSource, listCountedPayments } from "./earlyRepaymentSummary";
import { describeMissingRates } from "./feeNote";
import { calculateTotalCostWithFees, hasInsurance, type GuaranteeType, type Insurance, type simulateLoan } from "./loan";
import { formatCurrency, formatDebtRatio, formatExactCurrency, formatFlooredCurrency, formatWholeCurrency } from "./number";
import { buildRateRow, formatOptionalRate, type ChartPartKey, type SummaryRow } from "./resultSummary";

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

const hasFees = ({ applicationFee, guaranteeFee }: Loan) => applicationFee + guaranteeFee > 0;

// The note names only what the loan has. The fees are those of the loan, and those of the early repayment.
const totalCostNote = (loan: Loan, earlyRepaymentFees = 0) => {
    const withFees = hasFees(loan) || earlyRepaymentFees > 0;
    if (hasInsurance(loan.insurance)) return withFees ? "intérêts, assurance et frais" : "intérêts et assurance";
    return withFees ? "intérêts et frais" : "intérêts";
};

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
            note: totalCostNote(loan),
        },
        rateRow(loan),
    ],
    warning: describeMissingRates(loan),
});

// A part of a bar. The share comes from the amounts before rounding.
export type LoanBarPart = { key: ChartPartKey; share: number };

// The repaid amount of a loan as a bar. The width is a share of the longest bar, so that two bars have one scale.
export type LoanBar = { label?: string; total: string; width: number; parts: LoanBarPart[] };

// A line of a table of the costs: one amount, or the amount without the simulation and the one with it.
export type LoanRow = SummaryRow & { simulatedValue?: string };

type Simulation = ReturnType<typeof simulateEarlyRepayment>;

type Repaid = { total: number; interest: number; insurance: number };

// The same amounts with the simulation. The capital is repaid too, by the installments and the one-off payments.
const repaidWith = (principal: number, { simulated }: Simulation): Repaid => ({
    total: principal + simulated.interest + simulated.insurance,
    interest: simulated.interest,
    insurance: simulated.insurance,
});

// A part of 0 € is not drawn: it would only add a separator.
const barOf = (principal: number, { total, interest, insurance }: Repaid, longest: number, label?: string): LoanBar => ({
    ...(label === undefined ? {} : { label }),
    total: formatWholeCurrency(total),
    width: total / longest,
    parts: (
        [
            { key: "capital", share: principal / total },
            { key: "interest", share: interest / total },
            { key: "insurance", share: insurance / total },
        ] as const
    ).filter((part) => part.share > 0),
});

// A line with its amount without the simulation, and the one with it when there is one.
const amountRow = (row: Omit<LoanRow, "value" | "simulatedValue">, format: (value: number) => string, value: number, simulated?: number): LoanRow => ({
    ...row,
    value: format(value),
    ...(simulated === undefined ? {} : { simulatedValue: format(simulated) }),
});

// “Ce que vous remboursez”. The capital is floored like the capacity. The other amounts are rounded.
const buildRepaymentRows = ({ principal, insurance }: Loan, repaid: Repaid, withSimulation: Repaid | null): LoanRow[] => [
    amountRow({ label: "Capital", swatch: "capital" }, formatFlooredCurrency, principal, withSimulation === null ? undefined : principal),
    amountRow({ label: "Intérêts", swatch: "interest" }, formatWholeCurrency, repaid.interest, withSimulation?.interest),
    ...(hasInsurance(insurance)
        ? [amountRow({ label: "Assurance", swatch: "insurance" }, formatWholeCurrency, repaid.insurance, withSimulation?.insurance)]
        : []),
    amountRow({ label: "Total remboursé", emphasized: true }, formatWholeCurrency, repaid.total, withSimulation?.total),
];

// “Ce que le prêt coûte”. A fee of 0 € has no line. The fees of the early repayment cost, but they are not a part of the repaid amount.
const buildCostRows = (loan: Loan, simulation: Simulation | null): LoanRow[] => {
    const { insurance, applicationFee, guaranteeFee, isGuaranteeFinanced } = loan;
    const { totals, netProjectAmount } = loan.simulation;
    const guaranteeNote = isGuaranteeFinanced
        ? `payés avec le prêt : il vous reste ${formatFlooredCurrency(netProjectAmount)} pour votre projet`
        : "payés comptant";
    const counted = simulation === null ? [] : listCountedPayments(simulation);
    // A fee of the loan is the same with the simulation.
    const feeRow = (label: string, fee: number, note: string): LoanRow[] =>
        fee > 0 ? [amountRow({ label, note }, formatWholeCurrency, fee, simulation === null ? undefined : fee)] : [];

    return [
        amountRow(
            { label: hasInsurance(insurance) ? "Intérêts et assurance" : "Intérêts" },
            formatWholeCurrency,
            totals.totalCost,
            simulation === null ? undefined : simulation.simulated.interest + simulation.simulated.insurance
        ),
        ...feeRow("Frais de dossier et de courtage", applicationFee, "payés comptant"),
        ...feeRow("Frais de garantie", guaranteeFee, guaranteeNote),
        ...(simulation === null || counted.length === 0
            ? []
            : [
                  amountRow(
                      { label: "Indemnités de remboursement anticipé", note: describeFeeSource(counted) },
                      formatWholeCurrency,
                      0,
                      simulation.earlyRepaymentFees
                  ),
              ]),
        amountRow(
            { label: "Coût total", note: totalCostNote(loan, simulation?.earlyRepaymentFees), emphasized: true },
            formatWholeCurrency,
            totals.totalCostIncludingFees,
            simulation === null
                ? undefined
                : simulation.earlyRepaymentFees +
                      calculateTotalCostWithFees({
                          totalInterest: simulation.simulated.interest,
                          totalInsurance: simulation.simulated.insurance,
                          applicationFee,
                          guaranteeFee,
                      })
        ),
    ];
};

// The effective rates stay those of the loan without the simulation: the TAEG says it.
const buildRateRows = (loan: Loan, isCompared: boolean): SummaryRow[] => {
    const rate = rateRow(loan);
    const note = [rate.note, isCompared ? "pour le prêt d’origine, sans la simulation" : undefined].filter(Boolean).join("\u00A0; ");

    return [
        { ...rate, ...(note === "" ? {} : { note }) },
        { label: "Taux effectif hors assurance", value: formatOptionalRate(loan.simulation.annualEffectiveRateWithoutInsurance), note: "intérêts et frais" },
    ];
};

// For screen readers: what the switch of the simulation shows when it is off.
export const describeSimulationOff = (loan: Loan): string => `Simulation désactivée. ${buildLoanDetail(loan).sentence}`;

// Everything that the section of the costs says in words and amounts.
// `simulation`: only an early repayment with a result, which the section then compares with the loan.
export const buildLoanDetail = (loan: Loan, simulation: Simulation | null = null) => {
    const { principal } = loan;
    const { totals } = loan.simulation;
    const repaid: Repaid = { total: totals.totalRepaid, interest: totals.totalInterest, insurance: totals.totalInsurance };
    const withSimulation = simulation === null ? null : repaidWith(principal, simulation);
    const total = formatWholeCurrency(repaid.total);
    const longest = Math.max(repaid.total, withSimulation?.total ?? 0);

    return {
        sentence:
            withSimulation === null ? `Vous rembourserez ${total}.` : `Vous rembourserez ${formatWholeCurrency(withSimulation.total)} au lieu de ${total}.`,
        bars:
            withSimulation === null
                ? [barOf(principal, repaid, longest)]
                : [barOf(principal, repaid, longest, "Sans remboursement anticipé"), barOf(principal, withSimulation, longest, "Avec votre simulation")],
        repaymentRows: buildRepaymentRows(loan, repaid, withSimulation),
        costRows: buildCostRows(loan, simulation),
        rateRows: buildRateRows(loan, simulation !== null),
        // Under the rates: why they are missing.
        warning: describeMissingRates(loan),
    };
};
