import type { InsuranceMode } from "./loan";
import type { PurchaseDuration } from "./purchaseRates";

export type ErrorFieldName =
    | "principal"
    | "price"
    | "purchaseFees"
    | "availableContribution"
    | "monthlyIncome"
    | "currentLoanInstallments"
    | "monthlyBudget"
    | "interestRate"
    | "insuranceMonthly"
    | "insuranceRateAnnual"
    | "guaranteeFee"
    | "applicationFee"
    | `rate${PurchaseDuration}`
    | "otherDuration"
    | "otherRate"
    | "otherContribution";

// The reason is given for the fields of the purchase card only: the other fields show their message under them.
export type ErrorField = { name: ErrorFieldName; label: string; reason?: string };

// The labels of the fields, for the form and for the list of errors.
export const FIELD_LABELS: Record<ErrorFieldName, string> = {
    principal: "Capital à emprunter",
    price: "Prix du bien",
    purchaseFees: "Frais d’achat",
    availableContribution: "Apport disponible",
    monthlyIncome: "Revenu mensuel",
    currentLoanInstallments: "Crédits en cours",
    monthlyBudget: "Budget mensuel",
    interestRate: "Taux d’intérêt",
    insuranceMonthly: "Prime d’assurance",
    insuranceRateAnnual: "Taux d’assurance",
    guaranteeFee: "Frais de garantie",
    applicationFee: "Frais de dossier et de courtage",
    rate15: "Taux sur 15 ans",
    rate20: "Taux sur 20 ans",
    rate25: "Taux sur 25 ans",
    otherDuration: "Autre durée",
    otherRate: "Taux sur l’autre durée",
    otherContribution: "Autre apport",
};

// The errors as the form validation gives them. The insurance has one error for its premium and its rate: only one of them is visible.
export type FieldErrors = {
    principal?: string;
    price?: string;
    purchaseFees?: string;
    availableContribution?: string;
    monthlyIncome?: string;
    currentLoanInstallments?: string;
    monthlyBudget?: string;
    interestRate?: string;
    insurance?: string;
    guaranteeFee?: string;
    applicationFee?: string;
    rate15?: string;
    rate20?: string;
    rate25?: string;
    otherDuration?: string;
    otherRate?: string;
    otherContribution?: string;
};

// The fields in error, in screen order, with the label that the form shows.
export const listErrorFields = (errors: FieldErrors, insuranceMode: InsuranceMode): ErrorField[] => {
    const inForm: [string | undefined, ErrorFieldName][] = [
        [errors.principal, "principal"],
        [errors.price, "price"],
        [errors.purchaseFees, "purchaseFees"],
        [errors.availableContribution, "availableContribution"],
        [errors.monthlyIncome, "monthlyIncome"],
        [errors.currentLoanInstallments, "currentLoanInstallments"],
        [errors.monthlyBudget, "monthlyBudget"],
        [errors.interestRate, "interestRate"],
        [errors.insurance, insuranceMode === "flat" ? "insuranceMonthly" : "insuranceRateAnnual"],
        [errors.guaranteeFee, "guaranteeFee"],
        [errors.applicationFee, "applicationFee"],
    ];
    const inCard: [string | undefined, ErrorFieldName][] = [
        [errors.rate15, "rate15"],
        [errors.rate20, "rate20"],
        [errors.rate25, "rate25"],
        [errors.otherDuration, "otherDuration"],
        [errors.otherRate, "otherRate"],
        [errors.otherContribution, "otherContribution"],
    ];
    return [
        ...inForm.filter(([error]) => error !== undefined).map(([, name]) => ({ name, label: FIELD_LABELS[name] })),
        ...inCard.filter(([error]) => error !== undefined).map(([reason, name]) => ({ name, label: FIELD_LABELS[name], reason })),
    ];
};

const frenchList = new Intl.ListFormat("fr-FR", { type: "conjunction" });
const RATE_NAME = /^rate(\d+)$/;

// The title and the sentence of the error message of the purchase. A field of the form removes the whole card, a field of the card removes its cells.
export const describePurchaseErrors = (errorFields: ErrorField[]): { title: string; intro: string } => {
    const isSingle = errorFields.length === 1;
    const fieldsToCorrect = isSingle ? "Corrigez ce champ" : "Corrigez ces champs";

    if (errorFields.some((field) => field.reason === undefined)) return { title: "Résultat non calculé", intro: `${fieldsToCorrect} pour voir la carte :` };

    const durations = errorFields.flatMap((field) => RATE_NAME.exec(field.name)?.[1] ?? []);
    const names = new Set(errorFields.map((field) => field.name));
    const missing = [
        durations.length > 0 ? `pour ${frenchList.format(durations)} ans` : null,
        names.has("otherDuration") || names.has("otherRate") ? "pour la colonne « Autre durée »" : null,
        names.has("otherContribution") ? "pour la ligne « Autre apport »" : null,
    ].filter((part) => part !== null);
    const onlyRates = durations.length === errorFields.length;
    const rates = isSingle ? "Corrigez ce taux" : "Corrigez ces taux";

    return { title: `Résultat non calculé ${frenchList.format(missing)}`, intro: `${onlyRates ? rates : fieldsToCorrect} :` };
};
