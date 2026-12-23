import { describeFees } from "./feeNote";
import { hasInsurance, type GuaranteeType, type Insurance, type simulateLoan } from "./loan";
import { formatCurrency, formatFlooredCurrency, formatWholeCurrency } from "./number";
import { buildRateRow, formatOptionalRate, type SummaryRow } from "./resultSummary";

// A part of the repaid amount. The share comes from the amounts before rounding.
export type RepaymentPart = { key: "capital" | "interest" | "insurance"; label: string; value: string; share: number };

// The title and the parts of the chart “Vous rembourserez”. The capital is floored like the capacity. The other amounts are rounded.
const buildRepayment = (params: { principal: number; insurance: Insurance; simulation: ReturnType<typeof simulateLoan> }) => {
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

// The lines of “Frais”. Empty without fees.
const buildFeeRows = (params: {
    applicationFee: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
    simulation: ReturnType<typeof simulateLoan>;
}): SummaryRow[] => {
    const { applicationFee, guaranteeFee, isGuaranteeFinanced, simulation } = params;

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

// The lines of “Coûts et taux”.
const buildCostRows = (params: {
    insurance: Insurance;
    applicationFee: number;
    guaranteeType: GuaranteeType;
    guaranteeFee: number;
    simulation: ReturnType<typeof simulateLoan>;
}): SummaryRow[] => {
    const { insurance, applicationFee, guaranteeType, guaranteeFee, simulation } = params;
    const { totals, annualEffectiveRate, annualEffectiveRateWithoutInsurance } = simulation;
    const hasFees = applicationFee + guaranteeFee > 0;

    return [
        { label: "Total remboursé", value: formatWholeCurrency(totals.totalRepaid), note: "crédit et assurance" },
        ...(hasFees ? [{ label: "Total payé", value: formatWholeCurrency(totals.totalPaidIncludingFees), note: "crédit, assurance et frais" }] : []),
        { label: "Coût total", value: formatWholeCurrency(totals.totalCost), note: "intérêts et assurance" },
        ...(hasFees
            ? [{ label: "Coût total avec les frais", value: formatWholeCurrency(totals.totalCostIncludingFees), note: "intérêts, assurance et frais" }]
            : []),
        buildRateRow({ insurance, applicationFee, guaranteeType, guaranteeFee, annualEffectiveRate }),
        { label: "Taux effectif hors assurance", value: formatOptionalRate(annualEffectiveRateWithoutInsurance), note: "intérêts et frais" },
    ];
};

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

// Everything that the view of the costs says in words and amounts.
export const buildLoanDetail = (loan: Loan) => ({
    repayment: buildRepayment(loan),
    feeNote: describeFees(loan, loan.principalName),
    feeRows: buildFeeRows(loan),
    costRows: buildCostRows(loan),
});
