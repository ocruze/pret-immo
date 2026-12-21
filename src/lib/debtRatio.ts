import {
    buildLoanSchedule,
    calculateMaxLoanPrincipal,
    calculateMonthlyBudget,
    DEBT_TO_INCOME_LIMIT,
    findBudgetBlocker,
    HALF_CENT,
    listComparisonYears,
    type Insurance,
} from "./loan";
import { removeResidue } from "./number";

// What a given capital means for the debt ratio: the credits per month, the verdict, and the ways back under the limit.
export const calculateDebtRatio = (params: {
    principal: number;
    interestRate: number;
    totalMonths: number;
    insurance: Insurance;
    monthlyIncome: number;
    currentLoanInstallments: number;
}) => {
    const { principal, interestRate, totalMonths, insurance, monthlyIncome, currentLoanInstallments } = params;

    const { installment, insurancePerMonth } = buildLoanSchedule({ principal, interestRate, totalMonths, insurance });
    // The HCSF keeps the year where the credits cost the most. The simulator keeps the highest month.
    const monthlyInsurance = Math.max(0, ...insurancePerMonth);

    const totalMonthlyCredits = installment + monthlyInsurance + currentLoanInstallments;
    const debtLimitAmount = monthlyIncome * DEBT_TO_INCOME_LIMIT;
    const isOverLimit = totalMonthlyCredits - debtLimitAmount > HALF_CENT;

    const monthlyBudget = calculateMonthlyBudget(monthlyIncome, currentLoanInstallments);

    return {
        installment,
        monthlyInsurance,
        currentLoanInstallments,
        totalMonthlyCredits,
        debtRatio: totalMonthlyCredits / monthlyIncome,
        debtLimitAmount,
        isOverLimit,
        margin: Math.max(0, debtLimitAmount - totalMonthlyCredits),
        excess: isOverLimit ? totalMonthlyCredits - debtLimitAmount : 0,
        maxLoanPrincipal: calculateMaxLoanPrincipal({ monthlyBudget, interestRate, totalMonths, insurance }),
        requiredIncome: totalMonthlyCredits / DEBT_TO_INCOME_LIMIT,
        // Same rule as the capacity screen: only a fixed premium can take the whole budget.
        budgetBlocker: findBudgetBlocker({
            monthlyBudget,
            currentLoanInstallments,
            monthlyInsurance: insurance.mode === "flat" ? insurance.monthlyPremium : 0,
        }),
    };
};

// The debt ratio of the same capital, rate, insurance, income and current loans over 15, 20 and 25 years, and over the chosen duration.
// Sorted, without repeat.
export const calculateDebtRatioByDuration = (params: {
    principal: number;
    interestRate: number;
    insurance: Insurance;
    monthlyIncome: number;
    currentLoanInstallments: number;
    durationYears: number;
}): { years: number; debtRatio: number; isOverLimit: boolean }[] => {
    const { durationYears, ...loan } = params;
    return listComparisonYears(durationYears).map((value) => {
        const { debtRatio, isOverLimit } = calculateDebtRatio({ ...loan, totalMonths: value * 12 });
        return { years: value, debtRatio, isOverLimit };
    });
};

const GAUGE_MIN_SCALE = 0.5;

// The end of the gauge, as a fraction of the income: 0.5, or the ratio rounded up to the next tenth (0.748 gives 0.8).
// The rounding ignores a floating-point residue, so that 0.6 stays 0.6.
export const debtGaugeScale = (debtRatio: number): number => {
    if (debtRatio <= GAUGE_MIN_SCALE) return GAUGE_MIN_SCALE;
    return Math.ceil(removeResidue(debtRatio * 10)) / 10;
};
