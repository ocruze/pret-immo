import { calculateDebtRatio } from "./debtRatio";
import { buildLoanSchedule, calculateLoanTotals, HALF_CENT, validateBudgetInputs, validateInterestRate, type Insurance } from "./loan";
import { formatExactCurrency, removeResidue } from "./number";
import { PURCHASE_DURATIONS, type PurchaseDuration } from "./purchaseRates";

export const calculatePurchaseCost = (price: number, purchaseFees: number): number => price + purchaseFees;

// The contribution of the first row: the available one, capped at the cost of the purchase.
export const calculateMaxContribution = (availableContribution: number, purchaseCost: number): number => Math.min(availableContribution, purchaseCost);

const ROUND_STEPS = [1000, 2000, 5000, 10000, 20000, 25000, 50000, 100000];
const LARGEST_ROUND_STEP = 100000;
// The maximum, then at most 6 round amounts below it, 0 included.
const MAX_STEPS_BELOW = 6;

// The contributions of the rows: the maximum, then the multiples of a round step below it, down to 0. At most 7 rows.
export const buildContributionSteps = (maxContribution: number): number[] => {
    const countBelow = (step: number) => Math.ceil(removeResidue(maxContribution / step));
    const step =
        ROUND_STEPS.find((value) => countBelow(value) <= MAX_STEPS_BELOW) ??
        Math.ceil(removeResidue(maxContribution / MAX_STEPS_BELOW / LARGEST_ROUND_STEP)) * LARGEST_ROUND_STEP;
    const count = countBelow(step);

    return [maxContribution, ...Array.from({ length: count }, (_, index) => (count - 1 - index) * step)];
};

// HCSF: the duration does not exceed 25 years (decision D-HCSF-2021-7).
const MAX_DURATION_YEARS = 25;

export type PurchaseInputErrors = {
    price?: string;
    purchaseFees?: string;
    availableContribution?: string;
    monthlyIncome?: string;
    currentLoanInstallments?: string;
    rate15?: string;
    rate20?: string;
    rate25?: string;
    otherContribution?: string;
    otherDuration?: string;
    otherRate?: string;
};

// A value of undefined means an empty field.
export type PurchaseInputs = {
    price: number | undefined;
    purchaseFees: number | undefined;
    availableContribution: number | undefined;
    monthlyIncome: number | undefined;
    currentLoanInstallments: number | undefined;
    rates: Record<PurchaseDuration, number | undefined>;
    otherContribution: number | undefined;
    otherDuration: number | undefined;
    otherRate: number | undefined;
};

// The insurance, the guarantee and the application fee have the validations of the other objectives.
export const validatePurchaseInputs = (params: PurchaseInputs): PurchaseInputErrors => {
    const { price, purchaseFees, availableContribution, monthlyIncome, currentLoanInstallments } = params;
    const errors: PurchaseInputErrors = validateBudgetInputs({
        inputMode: "income",
        monthlyIncome,
        currentLoanInstallments,
        monthlyBudget: undefined,
    });

    if (price === undefined || !(price > 0)) errors.price = "Le prix du bien doit être supérieur à 0";
    if (purchaseFees !== undefined && !(purchaseFees >= 0)) errors.purchaseFees = "Les frais d’achat ne peuvent pas être négatifs";
    if (availableContribution !== undefined && !(availableContribution >= 0)) {
        errors.availableContribution = "L’apport disponible ne peut pas être négatif";
    }

    for (const duration of PURCHASE_DURATIONS) {
        const error = validateInterestRate(params.rates[duration]);
        if (error !== undefined) errors[`rate${duration}`] = error;
    }

    // The free column and the free row: an empty field is not an error.
    const { otherDuration, otherRate } = params;
    if (otherDuration !== undefined && !(Number.isInteger(otherDuration) && otherDuration >= 1 && otherDuration <= MAX_DURATION_YEARS)) {
        errors.otherDuration = `La durée doit être comprise entre 1 et ${MAX_DURATION_YEARS} ans`;
    }
    const otherRateError = otherRate === undefined ? undefined : validateInterestRate(otherRate);
    if (otherRateError !== undefined) errors.otherRate = otherRateError;

    const { otherContribution } = params;
    if (otherContribution !== undefined && !(otherContribution >= 0)) {
        errors.otherContribution = "L’apport ne peut pas être négatif";
    } else if (otherContribution !== undefined && !errors.price && !errors.purchaseFees && !errors.availableContribution) {
        const purchaseCost = calculatePurchaseCost(price ?? 0, purchaseFees ?? 0);
        const maxContribution = calculateMaxContribution(availableContribution ?? 0, purchaseCost);
        if (otherContribution - maxContribution >= HALF_CENT) {
            errors.otherContribution = `L’apport ne peut pas dépasser ${formatExactCurrency(maxContribution)}`;
        }
    }

    return errors;
};

// The price of the property whose purchase, with all the available contribution, needs this capital: calculatePurchaseSetting backwards.
// Null when no property gives this loan: the price is not above 0, or the guarantee paid with the loan leaves nothing of the capital.
export const calculatePurchasePrice = (params: {
    principal: number;
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
    availableContribution: number;
    purchaseFees: number;
}): number | null => {
    const financedFee = params.isGuaranteeFinanced ? params.guaranteeFee : 0;
    const price = removeResidue(params.principal - financedFee + params.availableContribution - params.purchaseFees);
    return price > 0 && params.principal > financedFee ? price : null;
};

export type PurchaseSettingParams = {
    price: number;
    purchaseFees: number;
    availableContribution: number;
    contribution: number;
    durationYears: number;
    interestRate: number;
    monthlyIncome: number;
    currentLoanInstallments: number;
    insurance: Insurance;
    applicationFee: number;
    // 0 without a guarantee.
    guaranteeFee: number;
    isGuaranteeFinanced: boolean;
};

// One setting of the purchase: a contribution, a duration and a rate.
export const calculatePurchaseSetting = (params: PurchaseSettingParams) => {
    const { price, purchaseFees, availableContribution, contribution, durationYears, interestRate, monthlyIncome, currentLoanInstallments } = params;
    const { insurance, applicationFee, guaranteeFee, isGuaranteeFinanced } = params;

    const remainingCost = calculatePurchaseCost(price, purchaseFees) - contribution;
    const hasLoan = remainingCost >= HALF_CENT;
    const principal = hasLoan ? remainingCost + (isGuaranteeFinanced ? guaranteeFee : 0) : 0;
    const totalMonths = durationYears * 12;
    const { installment, debtRatio, isOverLimit } = calculateDebtRatio({
        principal,
        interestRate,
        totalMonths,
        insurance,
        monthlyIncome,
        currentLoanInstallments,
    });
    const { amortizationTable, insurancePerMonth } = buildLoanSchedule({ principal, interestRate, totalMonths, insurance });
    const { totalInterest } = calculateLoanTotals({ amortizationTable, insurancePerMonth, applicationFee, guaranteeFee, isGuaranteeFinanced });

    // Without a loan, there is no application fee and no guarantee.
    const loanFees = hasLoan ? applicationFee + (isGuaranteeFinanced ? 0 : guaranteeFee) : 0;
    const savings = availableContribution - contribution - loanFees;
    // A floating-point residue is not a saving: it would show “-0 €”.
    const keptSavings = Math.abs(savings) < HALF_CENT ? 0 : savings;

    return {
        hasLoan,
        principal,
        installment,
        totalInterest,
        debtRatio,
        // Without a loan, there is no installment: the current loans alone do not mark the setting.
        isOverLimit: hasLoan && isOverLimit,
        keptSavings,
        shortfall: Math.max(0, -keptSavings),
    };
};

const SHADE_COUNT = 5;

// The green shade of a cell, from 0 to 4, relative to the highest interest of the card.
export const interestShade = (interest: number, maxInterest: number): number =>
    maxInterest > 0 ? Math.min(Math.floor((interest / maxInterest) * SHADE_COUNT), SHADE_COUNT - 1) : 0;
