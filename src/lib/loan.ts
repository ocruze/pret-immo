export type AmortizationRow = {
    month: number;
    capitalBefore: number;
    interest: number;
    amortization: number;
    installment: number;
    capitalAfter: number;
};

export type InsuranceBasis = "initial" | "remaining";

// HCSF: all loans together may not exceed 35 % of net income (decision D-HCSF-2021-7).
export const DEBT_TO_INCOME_LIMIT = 0.35;

// Floating-point subtraction can leave a tiny residue. Less than half a cent is not a payable amount.
export const HALF_CENT = 0.005;

export const calculateMonthlyBudget = (monthlyIncome: number, currentLoanInstallments: number): number => {
    const budget = monthlyIncome * DEBT_TO_INCOME_LIMIT - currentLoanInstallments;
    return budget < HALF_CENT ? 0 : budget;
};

export type InputMode = "income" | "installment";

export type BudgetInputErrors = {
    monthlyIncome?: string;
    currentLoanInstallments?: string;
    monthlyBudget?: string;
};

// A value of undefined means an empty field.
export const validateBudgetInputs = (params: {
    inputMode: InputMode;
    monthlyIncome: number | undefined;
    currentLoanInstallments: number | undefined;
    monthlyBudget: number | undefined;
}): BudgetInputErrors => {
    const { inputMode, monthlyIncome, currentLoanInstallments, monthlyBudget } = params;
    const errors: BudgetInputErrors = {};

    if (inputMode === "income") {
        if (monthlyIncome === undefined || !(monthlyIncome > 0)) {
            errors.monthlyIncome = "Le revenu mensuel doit être supérieur à 0";
        }
        if (currentLoanInstallments !== undefined && !(currentLoanInstallments >= 0)) {
            errors.currentLoanInstallments = "Les mensualités des crédits en cours ne peuvent pas être négatives";
        }
    } else if (monthlyBudget === undefined || !(monthlyBudget > 0)) {
        errors.monthlyBudget = "Le budget mensuel doit être supérieur à 0";
    }

    return errors;
};

// A value of undefined means an empty field. The capital to borrow is required.
export const validatePrincipal = (principal: number | undefined): string | undefined =>
    principal === undefined || !(principal > 0) ? "Le capital à emprunter doit être supérieur à 0" : undefined;

// A value of undefined means an empty field, which counts as no fee.
export const validateApplicationFee = (applicationFee: number | undefined): string | undefined =>
    applicationFee !== undefined && !(applicationFee >= 0) ? "Les frais de dossier et de courtage ne peuvent pas être négatifs" : undefined;

// Above 100 %, the amortization table is wrong: at 380 % over 25 years, the capital is never repaid.
const MAX_INTEREST_RATE = 100;

// Above this rate, the input is valid but probably a typing mistake.
const HIGH_INTEREST_RATE = 10;

// A value of undefined means an empty field. A rate of 0 % must be entered explicitly.
export const validateInterestRate = (interestRate: number | undefined): string | undefined => {
    if (interestRate === undefined) return "Veuillez saisir le taux d’intérêt";
    if (!(interestRate >= 0)) return "Le taux d’intérêt ne peut pas être négatif";
    return interestRate > MAX_INTEREST_RATE ? "Le taux d’intérêt ne peut pas dépasser 100 %" : undefined;
};

// Non-blocking. A rate with an error shows the error only.
export const getInterestRateWarning = (interestRate: number | undefined): string | undefined =>
    interestRate !== undefined && validateInterestRate(interestRate) === undefined && interestRate > HIGH_INTEREST_RATE
        ? "Ce taux est très élevé. Vérifiez votre saisie."
        : undefined;

export type InsuranceMode = "flat" | "rate";

// Only the visible field is checked. An empty premium counts as no insurance, but an empty rate is an error.
export const validateInsurance = (params: {
    insuranceMode: InsuranceMode;
    insuranceMonthly: number | undefined;
    insuranceRateAnnual: number | undefined;
}): string | undefined => {
    const { insuranceMode, insuranceMonthly, insuranceRateAnnual } = params;

    if (insuranceMode === "flat") {
        return insuranceMonthly !== undefined && !(insuranceMonthly >= 0) ? "La prime d’assurance ne peut pas être négative" : undefined;
    }
    if (insuranceRateAnnual === undefined) return "Veuillez saisir le taux d’assurance";
    return insuranceRateAnnual >= 0 ? undefined : "Le taux d’assurance ne peut pas être négatif";
};

export type GuaranteeType = "none" | "caution" | "mortgage";

// An empty field counts as no fee. The field is hidden without a guarantee.
export const validateGuaranteeFee = (guaranteeType: GuaranteeType, guaranteeFee: number | undefined): string | undefined =>
    guaranteeType !== "none" && guaranteeFee !== undefined && !(guaranteeFee >= 0) ? "Les frais de garantie ne peuvent pas être négatifs" : undefined;

export type BudgetBlocker = "currentLoans" | "insurance";

// Explains why no result can be computed although the inputs are valid.
export const findBudgetBlocker = (params: { monthlyBudget: number; currentLoanInstallments: number; monthlyInsurance: number }): BudgetBlocker | null => {
    const { monthlyBudget, currentLoanInstallments, monthlyInsurance } = params;

    if (monthlyBudget <= 0 && currentLoanInstallments > 0) return "currentLoans";
    if (monthlyBudget > 0 && monthlyInsurance > 0 && monthlyBudget - monthlyInsurance < HALF_CENT) return "insurance";
    return null;
};

export const toMonthlyRate = (annualRatePercent: number): number => (annualRatePercent > 0 ? annualRatePercent / 100 / 12 : 0);

export const calculateLoanPrincipalWithSingleRate = (maxInstallment: number, annualRatePercent: number, totalMonths: number): number => {
    if (totalMonths <= 0 || maxInstallment <= 0) return 0;

    const monthlyRate = toMonthlyRate(annualRatePercent);
    if (monthlyRate === 0) return maxInstallment * totalMonths;

    const denominator = monthlyRate / (1 - Math.pow(1 + monthlyRate, -totalMonths));
    return maxInstallment / denominator;
};

export const calculateMonthlyInstallmentForPrincipal = (principal: number, annualRatePercent: number, totalMonths: number): number => {
    if (principal <= 0 || totalMonths <= 0) return 0;

    const monthlyRate = toMonthlyRate(annualRatePercent);
    if (monthlyRate === 0) return principal / totalMonths;

    const denominator = 1 - Math.pow(1 + monthlyRate, -totalMonths);
    return (principal * monthlyRate) / denominator;
};

export const calculateMaxPrincipalWithInsuranceRate = (
    monthlyBudget: number,
    annualLoanRatePercent: number,
    annualInsuranceRatePercent: number,
    totalMonths: number,
    insuranceBasis: InsuranceBasis = "initial"
): number => {
    if (monthlyBudget <= 0 || totalMonths <= 0) return 0;

    const insuranceMonthlyRate = toMonthlyRate(annualInsuranceRatePercent);

    if (insuranceMonthlyRate === 0) {
        return calculateLoanPrincipalWithSingleRate(monthlyBudget, annualLoanRatePercent, totalMonths);
    }

    // Unit-principal scaling: with constant-rate annuities, installment and remaining capital scale linearly with principal.
    // We compute the maximum monthly outflow for principal = 1, then scale.
    const unitPrincipal = 1;
    const unitInstallment = calculateMonthlyInstallmentForPrincipal(unitPrincipal, annualLoanRatePercent, totalMonths);
    if (unitInstallment <= 0) return 0;

    const monthlyRates = buildMonthlyRatesArray(annualLoanRatePercent, totalMonths);
    const amortizationTable = buildAmortizationTable(unitPrincipal, unitInstallment, monthlyRates, totalMonths);
    if (amortizationTable.length === 0) return 0;

    let unitMaxOutflow = 0;

    if (insuranceBasis === "initial") {
        unitMaxOutflow = unitInstallment + unitPrincipal * insuranceMonthlyRate;
    } else {
        for (const row of amortizationTable) {
            const insurance = row.capitalBefore * insuranceMonthlyRate;
            unitMaxOutflow = Math.max(unitMaxOutflow, unitInstallment + insurance);
        }
    }

    if (unitMaxOutflow <= 0) return 0;
    return monthlyBudget / unitMaxOutflow;
};

export const buildMonthlyRatesArray = (singleAnnualRatePercent: number, totalMonths: number): number[] => {
    const monthlyRate = toMonthlyRate(singleAnnualRatePercent);
    return Array.from({ length: Math.max(0, totalMonths) }, () => monthlyRate);
};

// What an installment repays of a capital in one month: the interest first, then the capital.
export const repayMonth = (capital: number, installment: number, monthlyRate: number): { interest: number; amortization: number } => {
    const interest = capital * monthlyRate;
    return { interest, amortization: Math.min(Math.max(installment - interest, 0), capital) };
};

export const buildAmortizationTable = (principal: number, monthlyInstallment: number, monthlyRates: number[], totalMonths: number): AmortizationRow[] => {
    if (principal <= 0 || totalMonths <= 0) return [];

    const table: AmortizationRow[] = [];
    let remainingCapital = principal;

    for (let month = 1; month <= totalMonths; month++) {
        const capitalBefore = remainingCapital;
        const rate = monthlyRates[month - 1] || 0;
        const { interest, amortization } = repayMonth(capitalBefore, monthlyInstallment, rate);
        const installment = interest + amortization;
        const capitalAfter = capitalBefore - amortization;

        table.push({
            month,
            capitalBefore,
            interest,
            amortization,
            installment,
            capitalAfter,
        });

        remainingCapital = capitalAfter;
        if (amortization <= 0) break;
        if (remainingCapital <= 0) break;
    }

    return table;
};

export const calculateIrrMonthly = (cashflows: number[]): number | null => {
    if (cashflows.length < 2) return null;

    const npv = (rate: number): number => {
        if (rate <= -1) return Number.NaN;
        const step = 1 / (1 + rate);
        let discountFactor = 1;
        let sum = 0;

        for (let t = 0; t < cashflows.length; t++) {
            sum += cashflows[t] * discountFactor;
            discountFactor *= step;
        }

        return sum;
    };

    const maxIterations = 100;
    const tolerance = 1e-8;

    let low = 0;
    let high = 1;
    let fLow = npv(low);
    if (!Number.isFinite(fLow)) return null;
    if (Math.abs(fLow) < tolerance) return low;

    let fHigh = npv(high);
    if (!Number.isFinite(fHigh)) return null;

    while (fLow * fHigh > 0 && high < 100) {
        high *= 2;
        fHigh = npv(high);
        if (!Number.isFinite(fHigh)) return null;
    }

    if (fLow * fHigh > 0) return null;

    for (let i = 0; i < maxIterations; i++) {
        const mid = (low + high) / 2;
        const fMid = npv(mid);

        if (!Number.isFinite(fMid)) return null;
        if (Math.abs(fMid) < tolerance) return mid;

        if (fLow * fMid > 0) {
            low = mid;
            fLow = fMid;
        } else {
            high = mid;
            fHigh = fMid;
        }
    }

    return (low + high) / 2;
};

// With fees at or above the principal, the borrower receives nothing: the effective rates do not exist.
export const doFeesReachPrincipal = (principal: number, upfrontFees: number): boolean => upfrontFees >= principal;

// Annual effective rate as a fraction: (1 + monthly IRR)^12 - 1. The fees are paid at the start and reduce the amount received.
export const calculateAnnualEffectiveRate = (principal: number, upfrontFees: number, payments: number[]): number | null => {
    if (principal <= 0 || payments.length === 0 || doFeesReachPrincipal(principal, upfrontFees)) return null;

    const irrMonthly = calculateIrrMonthly([principal - upfrontFees, ...payments.map((payment) => -payment)]);
    if (irrMonthly === null) return null;

    return Math.pow(1 + irrMonthly, 12) - 1;
};

// The rate is partial when the user has not entered the insurance or a fee. The label names what is missing.
export const getAnnualEffectiveRateLabel = (params: { hasInsurance: boolean; hasApplicationFee: boolean; hasGuaranteeFee: boolean }): string => {
    const { hasInsurance, hasApplicationFee, hasGuaranteeFee } = params;

    if (hasInsurance && hasApplicationFee && hasGuaranteeFee) return "TAEG estimé";
    if (!hasInsurance && !hasApplicationFee && !hasGuaranteeFee) return "TAEG partiel : assurance et frais non saisis";

    const missingFees =
        !hasApplicationFee && !hasGuaranteeFee
            ? "frais de dossier, de courtage et de garantie"
            : !hasApplicationFee
              ? "frais de dossier et de courtage"
              : !hasGuaranteeFee
                ? "frais de garantie"
                : null;
    const missing = [hasInsurance ? null : "assurance", missingFees].filter((name) => name !== null);

    return `TAEG partiel : ${missing.join(" et ")} ${missing.length === 1 && !hasInsurance ? "non saisie" : "non saisis"}`;
};

export const calculateTotalCostWithFees = (params: { totalInterest: number; totalInsurance: number; applicationFee: number; guaranteeFee: number }): number =>
    params.totalInterest + params.totalInsurance + params.applicationFee + params.guaranteeFee;

// A financed guarantee fee is part of the principal, so the repayments already include it.
export const calculateTotalPaid = (params: { totalRepaid: number; applicationFee: number; guaranteeFee: number; isGuaranteeFinanced: boolean }): number => {
    const { totalRepaid, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;
    return totalRepaid + applicationFee + (isGuaranteeFinanced ? 0 : guaranteeFee);
};

export type Insurance = { mode: "flat"; monthlyPremium: number } | { mode: "rate"; annualRate: number; basis: InsuranceBasis };

// An insurance of 0 € or 0 % counts as not entered, everywhere.
export const hasInsurance = (insurance: Insurance): boolean => (insurance.mode === "flat" ? insurance.monthlyPremium > 0 : insurance.annualRate > 0);

// One value per row of the table. The initial capital is the capital before the first month.
export const calculateInsurancePerMonth = (amortizationTable: AmortizationRow[], insurance: Insurance): number[] => {
    if (amortizationTable.length === 0) return [];

    if (insurance.mode === "flat") {
        return amortizationTable.map(() => insurance.monthlyPremium);
    }

    const monthlyInsuranceRate = toMonthlyRate(insurance.annualRate);
    if (insurance.basis === "remaining") {
        return amortizationTable.map((row) => row.capitalBefore * monthlyInsuranceRate);
    }

    const premium = amortizationTable[0].capitalBefore * monthlyInsuranceRate;
    return amortizationTable.map(() => premium);
};

export const calculateLoanTotals = (params: {
    amortizationTable: AmortizationRow[];
    insurancePerMonth: number[];
    applicationFee: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
}) => {
    const { amortizationTable, insurancePerMonth, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;

    const totalCreditRepaid = amortizationTable.reduce((sum, row) => sum + row.installment, 0);
    const totalInterest = amortizationTable.reduce((sum, row) => sum + row.interest, 0);
    const totalInsurance = insurancePerMonth.reduce((sum, value) => sum + value, 0);
    const totalRepaid = totalCreditRepaid + totalInsurance;
    const totalCost = totalInterest + totalInsurance;

    return {
        totalInterest,
        totalInsurance,
        totalRepaid,
        totalCost,
        totalCostIncludingFees: calculateTotalCostWithFees({ totalInterest, totalInsurance, applicationFee, guaranteeFee }),
        totalPaidIncludingFees: calculateTotalPaid({ totalRepaid, applicationFee, guaranteeFee, isGuaranteeFinanced }),
    };
};

// The capital that the monthly budget can repay, insurance included.
export const calculateMaxLoanPrincipal = (params: { monthlyBudget: number; interestRate: number; totalMonths: number; insurance: Insurance }): number => {
    const { monthlyBudget, interestRate, totalMonths, insurance } = params;
    if (monthlyBudget <= 0) return 0;

    if (insurance.mode === "rate") {
        return calculateMaxPrincipalWithInsuranceRate(monthlyBudget, interestRate, insurance.annualRate, totalMonths, insurance.basis);
    }

    return calculateLoanPrincipalWithSingleRate(monthlyBudget - insurance.monthlyPremium, interestRate, totalMonths);
};

const COMPARISON_YEARS = [15, 20, 25];

// The durations of a comparison, in years: 15, 20 and 25, plus the chosen one. Sorted, without repeat.
export const listComparisonYears = (durationYears: number): number[] => [...new Set([...COMPARISON_YEARS, durationYears])].sort((a, b) => a - b);

// The capacity of the same budget, rate and insurance over 15, 20 and 25 years, and over the chosen duration.
export const calculateCapacityByDuration = (params: {
    monthlyBudget: number;
    interestRate: number;
    insurance: Insurance;
    durationYears: number;
}): { years: number; principal: number }[] => {
    const { monthlyBudget, interestRate, insurance, durationYears } = params;
    return listComparisonYears(durationYears).map((value) => ({
        years: value,
        principal: calculateMaxLoanPrincipal({ monthlyBudget, interestRate, totalMonths: value * 12, insurance }),
    }));
};

// The months of a loan: the installment, the amortization table and the insurance of each month.
export const buildLoanSchedule = (params: { principal: number; interestRate: number; totalMonths: number; insurance: Insurance }) => {
    const { principal, interestRate, totalMonths, insurance } = params;

    const installment = calculateMonthlyInstallmentForPrincipal(principal, interestRate, totalMonths);
    const amortizationTable = buildAmortizationTable(principal, installment, buildMonthlyRatesArray(interestRate, totalMonths), totalMonths);
    const insurancePerMonth = calculateInsurancePerMonth(amortizationTable, insurance);

    return { installment, amortizationTable, insurancePerMonth };
};

// Everything the user sees about a loan, from its capital. The budget does not matter here.
export const simulateLoan = (params: {
    principal: number;
    interestRate: number;
    totalMonths: number;
    insurance: Insurance;
    applicationFee: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
}) => {
    const { principal, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;

    const { installment, amortizationTable, insurancePerMonth } = buildLoanSchedule(params);
    const totals = calculateLoanTotals({ amortizationTable, insurancePerMonth, applicationFee, guaranteeFee, isGuaranteeFinanced });

    const netProjectAmount = Math.max(principal - (isGuaranteeFinanced ? guaranteeFee : 0), 0);

    const upfrontFees = applicationFee + guaranteeFee;
    const creditPayments = amortizationTable.map((row) => row.installment);
    const annualEffectiveRate = calculateAnnualEffectiveRate(
        principal,
        upfrontFees,
        creditPayments.map((payment, index) => payment + insurancePerMonth[index])
    );
    const annualEffectiveRateWithoutInsurance = calculateAnnualEffectiveRate(principal, upfrontFees, creditPayments);

    return { installment, insurancePerMonth, amortizationTable, totals, netProjectAmount, annualEffectiveRate, annualEffectiveRateWithoutInsurance };
};

// A month or a year of the loan, as shown in the table. The period starts at 1. The capital is the one of the installments.
// The total is the credit, the insurance and the one-off payments.
export type PeriodRow = {
    period: number;
    capital: number;
    oneOffPayment: number;
    interest: number;
    insurance: number;
    totalRepaid: number;
    capitalAfter: number;
};

export const MONTHS_PER_YEAR = 12;

// A month of a loan with early repayment also has its one-off payment, which is not in the amortization.
type RepaymentRow = AmortizationRow & { oneOffPayment?: number };

export const listMonths = (amortizationTable: RepaymentRow[], insurancePerMonth: number[]): PeriodRow[] =>
    amortizationTable.map((row, index) => {
        const { oneOffPayment = 0 } = row;
        return {
            period: row.month,
            capital: row.amortization,
            oneOffPayment,
            interest: row.interest,
            insurance: insurancePerMonth[index],
            totalRepaid: row.installment + insurancePerMonth[index] + oneOffPayment,
            capitalAfter: row.capitalAfter,
        };
    });

// A year is 12 installments from the start of the loan. The last year is shorter if the loan ends within it.
export const groupByYear = (amortizationTable: RepaymentRow[], insurancePerMonth: number[]): PeriodRow[] => {
    const months = listMonths(amortizationTable, insurancePerMonth);
    const years: PeriodRow[] = [];

    for (let start = 0; start < months.length; start += MONTHS_PER_YEAR) {
        const yearMonths = months.slice(start, start + MONTHS_PER_YEAR);
        const sum = (key: "capital" | "oneOffPayment" | "interest" | "insurance" | "totalRepaid") => yearMonths.reduce((acc, month) => acc + month[key], 0);

        years.push({
            period: start / MONTHS_PER_YEAR + 1,
            capital: sum("capital"),
            oneOffPayment: sum("oneOffPayment"),
            interest: sum("interest"),
            insurance: sum("insurance"),
            totalRepaid: sum("totalRepaid"),
            capitalAfter: yearMonths[yearMonths.length - 1].capitalAfter,
        });
    }

    return years;
};
