import { describe, expect, it } from "vitest";

import { describePurchaseErrors, listErrorFields, listInstallmentIncreaseErrorFields, listOneOffPaymentErrorFields } from "./errorFields";

describe("listErrorFields", () => {
    it("lists nothing without error", () => {
        expect(listErrorFields({}, "flat")).toEqual([]);
    });

    it("lists the fields in the order of the screen, whatever the order of the errors", () => {
        const errors = {
            applicationFee: "a",
            guaranteeFee: "b",
            insurance: "c",
            interestRate: "d",
            monthlyIncome: "e",
            currentLoanInstallments: "f",
        };
        expect(listErrorFields(errors, "flat").map((field) => field.name)).toEqual([
            "monthlyIncome",
            "currentLoanInstallments",
            "interestRate",
            "insuranceMonthly",
            "guaranteeFee",
            "applicationFee",
        ]);
    });

    it("names the budget field of the mode “mon budget”", () => {
        expect(listErrorFields({ monthlyBudget: "a" }, "flat")).toEqual([{ name: "monthlyBudget", label: "Budget mensuel" }]);
    });

    it("gives the premium or the rate, as the visible field of the insurance", () => {
        expect(listErrorFields({ insurance: "a" }, "flat")).toEqual([{ name: "insuranceMonthly", label: "Prime d’assurance" }]);
        expect(listErrorFields({ insurance: "a" }, "rate")).toEqual([{ name: "insuranceRateAnnual", label: "Taux d’assurance" }]);
    });

    it("gives the labels that the form shows", () => {
        const errors = { monthlyIncome: "a", currentLoanInstallments: "b", interestRate: "c", guaranteeFee: "d", applicationFee: "e" };
        expect(listErrorFields(errors, "flat").map((field) => field.label)).toEqual([
            "Revenu mensuel",
            "Crédits en cours",
            "Taux d’intérêt",
            "Frais de garantie",
            "Frais de dossier et de courtage",
        ]);
    });

    it("lists the fields of the purchase form in the order of the screen, then the fields of the card with their reason", () => {
        const errors = {
            otherContribution: "apport",
            otherRate: "libre",
            otherDuration: "durée",
            rate25: "25",
            rate15: "15",
            applicationFee: "frais",
            monthlyIncome: "revenu",
            availableContribution: "dispo",
            purchaseFees: "achat",
            price: "prix",
        };
        expect(listErrorFields(errors, "flat")).toEqual([
            { name: "price", label: "Prix du bien" },
            { name: "purchaseFees", label: "Frais d’achat" },
            { name: "availableContribution", label: "Apport disponible" },
            { name: "monthlyIncome", label: "Revenu mensuel" },
            { name: "applicationFee", label: "Frais de dossier et de courtage" },
            { name: "rate15", label: "Taux sur 15 ans", reason: "15" },
            { name: "rate25", label: "Taux sur 25 ans", reason: "25" },
            { name: "otherDuration", label: "Autre durée", reason: "durée" },
            { name: "otherRate", label: "Taux sur l’autre durée", reason: "libre" },
            { name: "otherContribution", label: "Autre apport", reason: "apport" },
        ]);
    });

    it("lists the principal first, with its label, before the income", () => {
        expect(listErrorFields({ principal: "a", monthlyIncome: "b" }, "flat")).toEqual([
            { name: "principal", label: "Capital à emprunter" },
            { name: "monthlyIncome", label: "Revenu mensuel" },
        ]);
    });
});

describe("describePurchaseErrors", () => {
    const describeErrors = (errors: Parameters<typeof listErrorFields>[0]) => describePurchaseErrors(listErrorFields(errors, "flat"));

    it("says that nothing is calculated for a field of the form", () => {
        expect(describeErrors({ price: "a" })).toEqual({ title: "Résultat non calculé", intro: "Corrigez ce champ pour voir la carte :" });
        expect(describeErrors({ price: "a", rate20: "b" })).toEqual({ title: "Résultat non calculé", intro: "Corrigez ces champs pour voir la carte :" });
    });

    it("names the durations of the rates in error", () => {
        expect(describeErrors({ rate20: "a" })).toEqual({ title: "Résultat non calculé pour 20 ans", intro: "Corrigez ce taux :" });
        expect(describeErrors({ rate20: "a", rate25: "b" })).toEqual({ title: "Résultat non calculé pour 20 et 25 ans", intro: "Corrigez ces taux :" });
        expect(describeErrors({ rate15: "a", rate20: "b", rate25: "c" }).title).toBe("Résultat non calculé pour 15, 20 et 25 ans");
    });

    it("names the free column and the free row", () => {
        expect(describeErrors({ otherDuration: "a", otherContribution: "b" })).toEqual({
            title: "Résultat non calculé pour la colonne « Autre durée » et pour la ligne « Autre apport »",
            intro: "Corrigez ces champs :",
        });
        expect(describeErrors({ otherRate: "a" })).toEqual({ title: "Résultat non calculé pour la colonne « Autre durée »", intro: "Corrigez ce champ :" });
    });

    it("names the rates, the free column and the free row together", () => {
        expect(describeErrors({ rate20: "a", otherRate: "b", otherContribution: "c" }).title).toBe(
            "Résultat non calculé pour 20 ans, pour la colonne « Autre durée » et pour la ligne « Autre apport »"
        );
    });
});

describe("listOneOffPaymentErrorFields", () => {
    it("names each field with the rank of its payment, and identifies it with the payment, not the rank", () => {
        // The payment 1 was removed: the ranks are 1 and 2, the payments are 2 and 5.
        const fields = listOneOffPaymentErrorFields([
            { id: 2, errors: { installmentNumber: "a" } },
            { id: 5, errors: { earlyRepaymentFee: "c", amount: "b" } },
        ]);

        expect(fields).toEqual([
            { name: "one-off-payment-2-installmentNumber", label: "Versement 1 : mensualité n°" },
            { name: "one-off-payment-5-amount", label: "Versement 2 : montant" },
            { name: "one-off-payment-5-earlyRepaymentFee", label: "Versement 2 : indemnités de remboursement anticipé" },
        ]);
    });

    it("lists nothing without error", () => {
        expect(listOneOffPaymentErrorFields([{ id: 1, errors: {} }])).toEqual([]);
    });
});

describe("listInstallmentIncreaseErrorFields", () => {
    it("names the fields of the increase, in the order of the screen", () => {
        expect(listInstallmentIncreaseErrorFields({ installmentNumber: "b", amount: "a" })).toEqual([
            { name: "installment-increase-amount", label: "Hausse de la mensualité : montant" },
            { name: "installment-increase-installmentNumber", label: "Hausse de la mensualité : mensualité n°" },
        ]);
    });

    it("lists nothing without error", () => {
        expect(listInstallmentIncreaseErrorFields({})).toEqual([]);
    });
});
