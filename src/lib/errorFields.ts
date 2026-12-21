import type { InsuranceMode } from "./loan";

export type ErrorFieldName =
    | "principal"
    | "monthlyIncome"
    | "currentLoanInstallments"
    | "monthlyBudget"
    | "interestRate"
    | "insuranceMonthly"
    | "insuranceRateAnnual"
    | "guaranteeFee"
    | "applicationFee";

export type ErrorField = { name: ErrorFieldName; label: string };

// The labels of the fields, for the form and for the list of errors.
export const FIELD_LABELS: Record<ErrorFieldName, string> = {
    principal: "Capital à emprunter",
    monthlyIncome: "Revenu mensuel",
    currentLoanInstallments: "Crédits en cours",
    monthlyBudget: "Budget mensuel",
    interestRate: "Taux d’intérêt",
    insuranceMonthly: "Prime d’assurance",
    insuranceRateAnnual: "Taux d’assurance",
    guaranteeFee: "Frais de garantie",
    applicationFee: "Frais de dossier",
};

// The errors as the form validation gives them. The insurance has one error for its premium and its rate: only one of them is visible.
export type FieldErrors = {
    principal?: string;
    monthlyIncome?: string;
    currentLoanInstallments?: string;
    monthlyBudget?: string;
    interestRate?: string;
    insurance?: string;
    guaranteeFee?: string;
    applicationFee?: string;
};

// The fields in error, in screen order, with the label that the form shows.
export const listErrorFields = (errors: FieldErrors, insuranceMode: InsuranceMode): ErrorField[] => {
    const inScreenOrder: [string | undefined, ErrorFieldName][] = [
        [errors.principal, "principal"],
        [errors.monthlyIncome, "monthlyIncome"],
        [errors.currentLoanInstallments, "currentLoanInstallments"],
        [errors.monthlyBudget, "monthlyBudget"],
        [errors.interestRate, "interestRate"],
        [errors.insurance, insuranceMode === "flat" ? "insuranceMonthly" : "insuranceRateAnnual"],
        [errors.guaranteeFee, "guaranteeFee"],
        [errors.applicationFee, "applicationFee"],
    ];
    return inScreenOrder.filter(([error]) => error !== undefined).map(([, name]) => ({ name, label: FIELD_LABELS[name] }));
};
