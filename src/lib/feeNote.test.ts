import { describe, expect, it } from "vitest";

import { describeFees, describeMissingRates } from "./feeNote";

const base = { applicationFee: 0, guaranteeFee: 0, isGuaranteeFinanced: false };

describe("describeFees", () => {
    it("says nothing without fees", () => {
        expect(describeFees(base)).toBeNull();
        expect(describeFees({ ...base, isGuaranteeFinanced: true })).toBeNull();
    });

    it("says that the application fee is not in the amounts", () => {
        expect(describeFees({ ...base, applicationFee: 500 })).toBe("Sans les frais de dossier et de courtage.");
    });

    it("says that a guarantee fee paid in cash is not in the amounts", () => {
        expect(describeFees({ ...base, guaranteeFee: 2000 })).toBe("Sans les frais de garantie, payés comptant.");
    });

    it("says that a guarantee fee paid with the loan is in the capital", () => {
        expect(describeFees({ ...base, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(
            "Les frais de garantie, payés avec le prêt, sont dans le capital."
        );
    });

    it("says both when the application fee and a guarantee fee paid in cash are not in the amounts", () => {
        expect(describeFees({ ...base, applicationFee: 500, guaranteeFee: 2000 })).toBe("Sans les frais de dossier, de courtage ni de garantie.");
    });

    it("gives the sentence of the mockup for an application fee and a guarantee fee paid with the loan", () => {
        expect(describeFees({ ...base, applicationFee: 500, guaranteeFee: 2000, isGuaranteeFinanced: true })).toBe(
            "Sans les frais de dossier et de courtage. Les frais de garantie, payés avec le prêt, sont dans le capital."
        );
    });
});

describe("describeMissingRates", () => {
    // 2 600 € of income, 900 € of loans, 25 years: capacity of 1 934 €.
    const loan = { principal: 1934, principalName: "la capacité d’emprunt", applicationFee: 0, guaranteeFee: 0 };

    it("explains that the rates cannot be calculated when the sum of the fees reaches the principal, named as the screen does", () => {
        const explanation = "Les frais atteignent ou dépassent la capacité d’emprunt : le TAEG et le taux effectif hors assurance ne sont pas calculables.";
        expect(describeMissingRates({ ...loan, guaranteeFee: 2000 })).toBe(explanation);
        expect(describeMissingRates({ ...loan, applicationFee: 1934 })).toBe(explanation);
        expect(describeMissingRates({ ...loan, applicationFee: 1000, guaranteeFee: 934 })).toBe(explanation);
    });

    it("says nothing without fees, or when the fees stay under the principal", () => {
        expect(describeMissingRates(loan)).toBeNull();
        expect(describeMissingRates({ ...loan, applicationFee: 1933 })).toBeNull();
    });
});
