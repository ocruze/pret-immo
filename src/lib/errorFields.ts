import type { InstallmentIncreaseErrors, OneOffPaymentErrors } from "./earlyRepayment";
import type { InsuranceMode } from "./loan";
import { PURCHASE_DURATIONS, type PurchaseDuration } from "./purchaseRates";

// A field that the page has once.
export type ScreenFieldName =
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

export type OneOffPaymentField = keyof OneOffPaymentErrors;

// A field that each one-off payment has. The number identifies the payment: it does not change when another payment is removed.
export type OneOffPaymentFieldName = `one-off-payment-${number}-${OneOffPaymentField}`;

export const oneOffPaymentSection = (id: number): `one-off-payment-${number}` => `one-off-payment-${id}`;
export const oneOffPaymentFieldName = (id: number, field: OneOffPaymentField): OneOffPaymentFieldName => `${oneOffPaymentSection(id)}-${field}`;

export type InstallmentIncreaseField = keyof InstallmentIncreaseErrors;

// A field of the increase of the installment. Its name is also its id.
export type InstallmentIncreaseFieldName = `installment-increase-${InstallmentIncreaseField}`;

export const installmentIncreaseFieldName = (field: InstallmentIncreaseField): InstallmentIncreaseFieldName => `installment-increase-${field}`;

export type ErrorFieldName = ScreenFieldName | OneOffPaymentFieldName | InstallmentIncreaseFieldName;

// The reason is given for the fields of the purchase card only: the other fields show their message under them.
export type ErrorField = { name: ErrorFieldName; label: string; reason?: string };

// The labels of the fields, for the form and for the list of errors.
export const FIELD_LABELS: Record<ScreenFieldName, string> = {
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
    const inForm: [string | undefined, ScreenFieldName][] = [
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
    const inCard: [string | undefined, ScreenFieldName][] = [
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

// The errors in one short sentence, for screen readers.
export const describeErrorStatus = (title: string, errorFields: ErrorField[]): string =>
    `${title}. Champs à corriger : ${errorFields.map((field) => field.label).join(", ")}.`;

// The start of the sentence over the links to the fields in error.
export const describeFieldsToCorrect = (count: number): string => (count === 1 ? "Corrigez ce champ" : "Corrigez ces champs");

const frenchList = new Intl.ListFormat("fr-FR", { type: "conjunction" });

// The title and the sentence of the error message of the purchase. A field of the form removes the whole card, a field of the card removes its cells.
export const describePurchaseErrors = (errorFields: ErrorField[]): { title: string; intro: string } => {
    const isSingle = errorFields.length === 1;
    const fieldsToCorrect = describeFieldsToCorrect(errorFields.length);

    if (errorFields.some((field) => field.reason === undefined)) return { title: "Résultat non calculé", intro: `${fieldsToCorrect} pour voir la carte :` };

    const names = new Set(errorFields.map((field) => field.name));
    const durations = PURCHASE_DURATIONS.filter((duration) => names.has(`rate${duration}`));
    const missing = [
        durations.length > 0 ? `pour ${frenchList.format(durations.map(String))} ans` : null,
        names.has("otherDuration") || names.has("otherRate") ? "pour la colonne « Autre durée »" : null,
        names.has("otherContribution") ? "pour la ligne « Autre apport »" : null,
    ].filter((part) => part !== null);
    const onlyRates = durations.length === errorFields.length;
    const rates = isSingle ? "Corrigez ce taux" : "Corrigez ces taux";

    return { title: `Résultat non calculé ${frenchList.format(missing)}`, intro: `${onlyRates ? rates : fieldsToCorrect} :` };
};

export const ONE_OFF_PAYMENT_LABELS: Record<OneOffPaymentField, string> = {
    amount: "Montant",
    installmentNumber: "Avec la mensualité n°",
    earlyRepaymentFee: "Indemnités de remboursement anticipé",
};

// In the list of errors, the name of the payment comes first: “Versement 1 : mensualité n°”.
const ONE_OFF_PAYMENT_ERROR_LABELS: Record<OneOffPaymentField, string> = {
    amount: "montant",
    installmentNumber: "mensualité n°",
    earlyRepaymentFee: "indemnités de remboursement anticipé",
};

export const INSTALLMENT_INCREASE_LABELS: Record<InstallmentIncreaseField, string> = {
    amount: "Augmenter ma mensualité de",
    installmentNumber: "À partir de la mensualité n°",
};

// The labels of the form do not say, out of it, which field they name.
const INSTALLMENT_INCREASE_ERROR_LABELS: Record<InstallmentIncreaseField, string> = {
    amount: "montant",
    installmentNumber: "mensualité n°",
};

// The fields in error of the increase, in the order of the screen.
export const listInstallmentIncreaseErrorFields = (errors: InstallmentIncreaseErrors): ErrorField[] =>
    (["amount", "installmentNumber"] as const)
        .filter((field) => errors[field] !== undefined)
        .map((field) => ({ name: installmentIncreaseFieldName(field), label: `Hausse de la mensualité : ${INSTALLMENT_INCREASE_ERROR_LABELS[field]}` }));

// The fields in error of the one-off payments, in the order of the screen. The payments are given in the order of the list.
export const listOneOffPaymentErrorFields = (payments: { id: number; errors: OneOffPaymentErrors }[]): ErrorField[] =>
    payments.flatMap(({ id, errors }, index) =>
        (["amount", "installmentNumber", "earlyRepaymentFee"] as const)
            .filter((field) => errors[field] !== undefined)
            .map((field) => ({ name: oneOffPaymentFieldName(id, field), label: `Versement ${index + 1} : ${ONE_OFF_PAYMENT_ERROR_LABELS[field]}` }))
    );
