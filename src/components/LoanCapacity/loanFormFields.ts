import type { ErrorFieldName } from "../../lib/errorFields";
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
} as const;

// The sections of “Pour affiner”. The parent keeps the open ones.
export const FORM_SECTIONS = { insurance: "insurance", guarantee: "guarantee", applicationFee: "application-fee" } as const;

// The section that holds a field. The fields that are not in this list are always visible.
export const FIELD_SECTIONS: Partial<Record<ErrorFieldName, string>> = {
    insuranceMonthly: FORM_SECTIONS.insurance,
    insuranceRateAnnual: FORM_SECTIONS.insurance,
    guaranteeFee: FORM_SECTIONS.guarantee,
    applicationFee: FORM_SECTIONS.applicationFee,
};

export const MIN_LOAN_DURATION_YEARS = 1;
export const MAX_LOAN_DURATION_YEARS = 25;
