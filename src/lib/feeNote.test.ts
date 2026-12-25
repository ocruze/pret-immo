import { describe, expect, it } from "vitest";

import { describeMissingRates } from "./feeNote";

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
