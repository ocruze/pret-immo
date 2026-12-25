import type { ErrorFieldName, ScreenFieldName } from "../../lib/errorFields";
import type { GuaranteeType, InputMode, InsuranceBasis, InsuranceMode } from "../../lib/loan";

export type GuaranteePayment = "upfront" | "financed";

export type LoanFormValues = {
    principal: number | string;
    inputMode: InputMode;
    monthlyIncome: number | string;
    currentLoanInstallments: number | string;
    monthlyBudget: number | string;
    applicationFee: number | string;
    insuranceMode: InsuranceMode;
    insuranceMonthly: number | string;
    insuranceRateAnnual: number | string;
    insuranceBasis: InsuranceBasis;
    guaranteeType: GuaranteeType;
    guaranteeFee: number | string;
    guaranteePayment: GuaranteePayment;
    interestRate: number | string;
    durationYears: number;
    // The purchase. It keeps its own rates, one per duration of the card.
    price: number | string;
    purchaseFees: number | string;
    availableContribution: number | string;
    rate15: number | string;
    rate20: number | string;
    rate25: number | string;
    otherContribution: number | string;
    otherDuration: number | string;
    otherRate: number | string;
};

// Stable ids: a link outside the form puts the focus on a field through its id.
export const FIELD_IDS = {
    principal: "principal",
    monthlyIncome: "monthly-income",
    currentLoanInstallments: "current-loan-installments",
    monthlyBudget: "monthly-budget",
    durationYears: "duration-years",
    interestRate: "interest-rate",
    insuranceMonthly: "insurance-monthly",
    insuranceRateAnnual: "insurance-rate-annual",
    guaranteeFee: "guarantee-fee",
    applicationFee: "application-fee",
    price: "price",
    purchaseFees: "purchase-fees",
    availableContribution: "available-contribution",
    rate15: "rate-15",
    rate20: "rate-20",
    rate25: "rate-25",
    otherContribution: "other-contribution",
    otherDuration: "other-duration",
    otherRate: "other-rate",
} as const;

// The fields of the early repayment are not in the list: their name is also their id.
const isScreenField = (name: ErrorFieldName): name is ScreenFieldName => name in FIELD_IDS;

export const fieldId = (name: ErrorFieldName): string => (isScreenField(name) ? FIELD_IDS[name] : name);

// The line of a field in the box of the errors. A field without a message under it is described by this line.
export const errorLineId = (name: ErrorFieldName): string => `${fieldId(name)}-error-line`;

// The sections of “Pour affiner”. The parent keeps the open ones.
export const FORM_SECTIONS = { insurance: "insurance", guarantee: "guarantee", applicationFee: "application-fee" } as const;

// The section that holds a field. The fields that are not in this list are always visible.
const FIELD_SECTIONS: Partial<Record<ScreenFieldName, string>> = {
    insuranceMonthly: FORM_SECTIONS.insurance,
    insuranceRateAnnual: FORM_SECTIONS.insurance,
    guaranteeFee: FORM_SECTIONS.guarantee,
    applicationFee: FORM_SECTIONS.applicationFee,
};

// The fields of a one-off payment are in its section, whose name is theirs without its last part. The increase is always visible.
export const fieldSection = (name: ErrorFieldName): string | undefined => {
    if (isScreenField(name)) return FIELD_SECTIONS[name];
    return name.startsWith("one-off-payment-") ? name.slice(0, name.lastIndexOf("-")) : undefined;
};

export const MIN_LOAN_DURATION_YEARS = 1;
export const MAX_LOAN_DURATION_YEARS = 25;
