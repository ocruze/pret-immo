import { describe, expect, it } from "vitest";

import { listErrorFields } from "./errorFields";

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
            "Frais de dossier",
        ]);
    });

    it("lists the principal first, with its label, before the income", () => {
        expect(listErrorFields({ principal: "a", monthlyIncome: "b" }, "flat")).toEqual([
            { name: "principal", label: "Capital à emprunter" },
            { name: "monthlyIncome", label: "Revenu mensuel" },
        ]);
    });
});
